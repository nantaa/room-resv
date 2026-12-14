import { randomUUID } from 'node:crypto';
import { formatWibDate, formatWibTime } from '../../src/lib/reservationRules';
import type {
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
          date_label: formatWibDate(reservation.start_time),
          time_label: `${formatWibTime(reservation.start_time)}–${formatWibTime(
            reservation.end_time
          )} WIB`,
          response: 'PENDING',
          created_at: nowIso,
          read_at: null,
          responded_at: null,
        };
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
            new_values: { requested_from: reservation.booker_name },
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

      if (body.response === 'CANCELLED') {
        await updateCollectionWithLock<Reservation[], void>(
          'data/reservations',
          [],
          (resList) => ({
            next: resList.map((r) =>
              r.id === updatedReq.reservation_id && r.status === 'ACTIVE'
                ? {
                    ...r,
                    status: 'CANCELLED',
                    cancelled_by: actor.name,
                    updated_at: nowIso,
                  }
                : r
            ),
            result: undefined,
          })
        );
      }

      await updateCollectionWithLock<ReservationHistory[], void>(
        'data/history',
        [],
        (hist) => ({
          next: [
            {
              id: `hist-${randomUUID().slice(0, 8)}`,
              reservation_id: updatedReq.reservation_id,
              action: 'RESPONDED',
              changed_by: actor.name,
              old_values: { response: 'PENDING' },
              new_values: { response: body.response },
              changed_at: nowIso,
            },
            ...hist,
          ],
          result: undefined,
        })
      );

      return jsonResponse({ request: updatedReq });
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

