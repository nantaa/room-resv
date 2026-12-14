import { randomUUID } from 'node:crypto';
import {
  canAssignAttendeeTag,
  formatWibDate,
  formatWibTime,
  hasOverlap,
  isAdminOrSuperadmin,
  isOutsideWorkingHours,
  toWibIso,
} from '../../src/lib/reservationRules';
import type {
  ActivityType,
  AttendeeTag,
  ProposedBooking,
  Reservation,
  ReservationHistory,
  SlotRequest,
} from '../../src/types/domain';
import {
  ConflictError,
  getDefaultRoomsState,
  getReservations,
  getSlotRequests,
  getUsers,
  hashPin,
  jsonResponse,
  readCollection,
  type RoomsState,
  updateCollectionWithLock,
} from './_store';

export async function handleSlotRequests(req: Request): Promise<Response> {
  if (req.method === 'GET') {
    const requests = await getSlotRequests();
    return jsonResponse({ requests });
  }

  if (req.method === 'POST') {
    const body = (await req.json()) as {
      reservation_id?: string;
      requester_id?: string;
      proposed_booking?: {
        title?: string;
        activity_type?: ActivityType;
        attendee_tag?: AttendeeTag;
        date?: string;
        start_hhmm?: string;
        end_hhmm?: string;
        pin?: string;
      };
    };

    if (!body.reservation_id || !body.requester_id) {
      return jsonResponse(
        { error: 'reservation_id dan requester_id wajib diisi.' },
        400
      );
    }

    const [users, reservations, roomsState] = await Promise.all([
      getUsers(),
      getReservations(),
      readCollection<RoomsState>('master/rooms', getDefaultRoomsState()),
    ]);

    const requester = users.find((u) => u.id === body.requester_id);
    const reservation = reservations.find((r) => r.id === body.reservation_id);
    if (!requester || !reservation || reservation.status !== 'ACTIVE') {
      return jsonResponse(
        { error: 'Reservasi aktif atau pemohon tidak ditemukan.' },
        404
      );
    }

    let proposed: ProposedBooking | undefined;
    if (body.proposed_booking) {
      const pb = body.proposed_booking;
      if (
        !pb.title?.trim() ||
        !pb.activity_type ||
        !pb.attendee_tag ||
        !pb.date ||
        !pb.start_hhmm ||
        !pb.end_hhmm
      ) {
        return jsonResponse(
          { error: 'Isi jadwal pengambilalihan dengan lengkap.' },
          400
        );
      }
      if (pb.start_hhmm >= pb.end_hhmm) {
        return jsonResponse(
          { error: 'Jam selesai harus lebih besar dari jam mulai.' },
          400
        );
      }
      if (!canAssignAttendeeTag(requester.role, pb.attendee_tag)) {
        return jsonResponse(
          {
            error:
              'Hanya Admin atau Superadmin yang dapat memilih tag Management atau Guest.',
          },
          403
        );
      }
      if (pb.pin && !/^\d{4}$/.test(pb.pin)) {
        return jsonResponse(
          { error: 'PIN opsional harus 4 digit angka.' },
          400
        );
      }
      proposed = {
        title: pb.title.trim(),
        activity_type: pb.activity_type,
        attendee_tag: pb.attendee_tag,
        date: pb.date,
        start_hhmm: pb.start_hhmm,
        end_hhmm: pb.end_hhmm,
        edit_pin_hash: pb.pin ? hashPin(pb.pin) : null,
      };
    }

    const room = roomsState.rooms.find((r) => r.id === reservation.room_id);
    const nowIso = new Date().toISOString();

    const created = await updateCollectionWithLock<SlotRequest[], SlotRequest>(
      'data/slot_requests',
      [],
      (list) => {
        const reqItem: SlotRequest = {
          id: `req-${randomUUID().slice(0, 8)}`,
          reservation_id: reservation.id,
          requester_id: requester.id,
          requester_name: requester.name,
          requester_role: requester.role,
          recipient_id: reservation.booker_id,
          recipient_name: reservation.booker_name,
          room_name: room?.name ?? reservation.room_id,
          date_label: proposed ? proposed.date : formatWibDate(reservation.start_time),
          time_label: proposed
            ? `${proposed.start_hhmm}–${proposed.end_hhmm} WIB`
            : `${formatWibTime(reservation.start_time)}–${formatWibTime(
                reservation.end_time
              )} WIB`,
          proposed_booking: proposed
            ? {
                ...proposed,
                edit_pin_hash: proposed.edit_pin_hash ? '[SET]' : null,
              }
            : undefined,
          response: 'PENDING',
          created_at: nowIso,
          read_at: null,
          responded_at: null,
        };
        // Store actual pin hash internally in a separate field? Keep hash in proposed_booking on server
        if (proposed && reqItem.proposed_booking) {
          reqItem.proposed_booking.edit_pin_hash = proposed.edit_pin_hash;
        }
        return { next: [reqItem, ...list], result: reqItem };
      }
    );

    await updateCollectionWithLock<ReservationHistory[], void>(
      'data/history',
      [],
      (hist) => ({
        next: [
          {
            id: `hist-${randomUUID().slice(0, 8)}`,
            reservation_id: reservation.id,
            action: 'REQUESTED',
            changed_by: requester.name,
            old_values: null,
            new_values: {
              requested_from: reservation.booker_name,
              proposed_title: proposed?.title ?? null,
            },
            changed_at: nowIso,
          },
          ...hist,
        ],
        result: undefined,
      })
    );

    return jsonResponse({ request: created }, 201);
  }

  if (req.method === 'PATCH') {
    const body = (await req.json()) as {
      id?: string;
      ids?: string[];
      user_id?: string;
      action?: 'MARK_READ' | 'RESPOND';
      response?: 'KEPT' | 'CANCELLED';
    };

    const nowIso = new Date().toISOString();

    if (body.action === 'MARK_READ' && body.ids?.length) {
      await updateCollectionWithLock<SlotRequest[], void>(
        'data/slot_requests',
        [],
        (list) => ({
          next: list.map((item) =>
            body.ids!.includes(item.id) && !item.read_at
              ? { ...item, read_at: nowIso }
              : item
          ),
          result: undefined,
        })
      );
      return jsonResponse({ ok: true });
    }

    if (!body.id || !body.user_id || !body.response) {
      return jsonResponse({ error: 'id, user_id, dan response wajib diisi.' }, 400);
    }

    const users = await getUsers();
    const actor = users.find((u) => u.id === body.user_id);
    if (!actor) {
      return jsonResponse({ error: 'Pengguna tidak ditemukan.' }, 404);
    }

    try {
      const updatedReq = await updateCollectionWithLock<SlotRequest[], SlotRequest>(
        'data/slot_requests',
        [],
        (list) => {
          const idx = list.findIndex((r) => r.id === body.id);
          if (idx === -1) {
            throw new ConflictError('Permintaan slot tidak ditemukan.', 404);
          }
          const current = list[idx];
          if (
            current.recipient_id !== actor.id &&
            actor.role !== 'Admin' &&
            actor.role !== 'Superadmin'
          ) {
            throw new ConflictError(
              'Anda tidak berhak menjawab permintaan slot ini.',
              403
            );
          }
          const nextItem: SlotRequest = {
            ...current,
            response: body.response!,
            read_at: current.read_at ?? nowIso,
            responded_at: nowIso,
          };
          const next = [...list];
          next[idx] = nextItem;
          return { next, result: nextItem };
        }
      );

      let takenOverRes: Reservation | null = null;

      if (body.response === 'CANCELLED') {
        takenOverRes = await updateCollectionWithLock<
          Reservation[],
          Reservation | null
        >('data/reservations', [], (resList) => {
          const target = resList.find((r) => r.id === updatedReq.reservation_id);
          const nextList = resList.map((r) =>
            r.id === updatedReq.reservation_id && r.status === 'ACTIVE'
              ? {
                  ...r,
                  status: 'CANCELLED' as const,
                  cancelled_by: actor.name,
                  updated_at: nowIso,
                }
              : r
          );

          const pb = updatedReq.proposed_booking;
          if (!pb || !target) {
            return { next: nextList, result: null };
          }

          const startIso = toWibIso(pb.date, pb.start_hhmm);
          const endIso = toWibIso(pb.date, pb.end_hhmm);
          if (hasOverlap(nextList, target.room_id, startIso, endIso)) {
            throw new ConflictError(
              'Slot pengganti bentrok dengan jadwal aktif lainnya.',
              409
            );
          }

          const newBooking: Reservation = {
            id: `res-${randomUUID().slice(0, 8)}`,
            group_id: null,
            room_id: target.room_id,
            booker_id: updatedReq.requester_id,
            booker_name: updatedReq.requester_name,
            booker_role: updatedReq.requester_role,
            attendee_tag: pb.attendee_tag,
            assigned_by_admin_id: isAdminOrSuperadmin(updatedReq.requester_role)
              ? updatedReq.requester_id
              : null,
            activity_type: pb.activity_type,
            title: pb.title,
            start_time: startIso,
            end_time: endIso,
            is_outside_hours: isOutsideWorkingHours(
              pb.date,
              pb.start_hhmm,
              pb.end_hhmm
            ),
            has_pin: Boolean(pb.edit_pin_hash),
            edit_pin_hash: pb.edit_pin_hash ?? null,
            status: 'ACTIVE',
            cancelled_by: null,
            created_at: nowIso,
            updated_at: nowIso,
          };

          return { next: [...nextList, newBooking], result: newBooking };
        });
      }

      const historyEntries: ReservationHistory[] = [
        {
          id: `hist-${randomUUID().slice(0, 8)}`,
          reservation_id: updatedReq.reservation_id,
          action: 'RESPONDED',
          changed_by: actor.name,
          old_values: { response: 'PENDING' },
          new_values: {
            response: body.response,
            taken_over_by: takenOverRes?.booker_name ?? null,
          },
          changed_at: nowIso,
        },
      ];

      if (takenOverRes) {
        historyEntries.push({
          id: `hist-${randomUUID().slice(0, 8)}`,
          reservation_id: takenOverRes.id,
          action: 'CREATED',
          changed_by: takenOverRes.booker_name,
          old_values: null,
          new_values: {
            room_id: takenOverRes.room_id,
            title: takenOverRes.title,
            start_time: takenOverRes.start_time,
            end_time: takenOverRes.end_time,
            takeover_from: updatedReq.recipient_name,
          },
          changed_at: nowIso,
        });
      }

      await updateCollectionWithLock<ReservationHistory[], void>(
        'data/history',
        [],
        (hist) => ({
          next: [...historyEntries, ...hist],
          result: undefined,
        })
      );

      return jsonResponse({ request: updatedReq, takeover_reservation: takenOverRes });
    } catch (err) {
      if (err instanceof ConflictError) {
        return jsonResponse({ error: err.message }, err.statusCode);
      }
      throw err;
    }
  }

  return jsonResponse({ error: 'Method tidak didukung.' }, 405);
}

export default handleSlotRequests;
