import { randomUUID } from 'node:crypto';
import {
  canAssignAttendeeTag,
  hasOverlap,
  isAdminOrSuperadmin,
  isOutsideWorkingHours,
  toWibIso,
} from '../src/lib/reservationRules.js';
import type {
  ActivityType,
  AttendeeTag,
  Reservation,
  ReservationHistory,
} from '../src/types/domain';
import {
  ConflictError,
  getHistory,
  getReservations,
  getUsers,
  hashPin,
  jsonResponse,
  sanitizeReservation,
  updateCollectionWithLock,
} from './_store.js';

async function appendHistory(entries: ReservationHistory[]): Promise<void> {
  if (entries.length === 0) return;
  await updateCollectionWithLock<ReservationHistory[], void>(
    'data/history',
    [],
    (list) => ({ next: [...entries, ...list], result: undefined })
  );
}

export async function handleReservationsRequest(req: Request): Promise<Response> {
  try {
  if (req.method === 'GET') {
    const [reservations, history] = await Promise.all([
      getReservations(),
      getHistory(),
    ]);
    return jsonResponse({
      reservations: reservations.map(sanitizeReservation),
      history,
    });
  }

  if (req.method === 'POST') {
    const body = (await req.json()) as {
      room_id?: string;
      user_id?: string;
      attendee_tag?: AttendeeTag;
      activity_type?: ActivityType;
      title?: string;
      dates?: string[];
      start_hhmm?: string;
      end_hhmm?: string;
      pin?: string;
    };

    if (
      !body.room_id ||
      !body.user_id ||
      !body.attendee_tag ||
      !body.activity_type ||
      !body.title?.trim() ||
      !body.dates?.length ||
      !body.start_hhmm ||
      !body.end_hhmm
    ) {
      return jsonResponse({ error: 'Semua kolom wajib diisi.' }, 400);
    }

    if (body.start_hhmm >= body.end_hhmm) {
      return jsonResponse(
        { error: 'Jam selesai harus lebih besar dari jam mulai (hari yang sama).' },
        400
      );
    }

    const users = await getUsers();
    const user = users.find((u) => u.id === body.user_id);
    if (!user) {
      return jsonResponse({ error: 'Pengguna tidak ditemukan.' }, 404);
    }

    if (!canAssignAttendeeTag(user.role, body.attendee_tag)) {
      return jsonResponse(
        {
          error:
            'Hanya Admin atau Superadmin yang dapat memilih tag Management atau Guest.',
        },
        403
      );
    }

    const pinHash =
      body.pin && /^\d{4}$/.test(body.pin) ? hashPin(body.pin) : null;
    if (body.pin && !pinHash) {
      return jsonResponse({ error: 'PIN edit/batal harus 4 digit angka.' }, 400);
    }

    const groupId =
      body.dates.length > 1 ? `grp-${randomUUID().slice(0, 8)}` : null;
    const nowIso = new Date().toISOString();

    try {
      const created = await updateCollectionWithLock<Reservation[], Reservation[]>(
        'data/reservations',
        [],
        (existing) => {
          const newItems: Reservation[] = [];
          for (const d of body.dates!) {
            const startIso = toWibIso(d, body.start_hhmm!);
            const endIso = toWibIso(d, body.end_hhmm!);
            if (hasOverlap([...existing, ...newItems], body.room_id!, startIso, endIso)) {
              throw new ConflictError(
                `Slot bentrok pada tanggal ${d} (${body.start_hhmm}–${body.end_hhmm}).`,
                409
              );
            }
            newItems.push({
              id: `res-${randomUUID().slice(0, 8)}`,
              group_id: groupId,
              room_id: body.room_id!,
              booker_id: user.id,
              booker_name: user.name,
              booker_role: user.role,
              attendee_tag: body.attendee_tag!,
              assigned_by_admin_id: isAdminOrSuperadmin(user.role) ? user.id : null,
              activity_type: body.activity_type!,
              title: body.title!.trim(),
              start_time: startIso,
              end_time: endIso,
              is_outside_hours: isOutsideWorkingHours(
                d,
                body.start_hhmm!,
                body.end_hhmm!
              ),
              has_pin: Boolean(pinHash),
              edit_pin_hash: pinHash,
              status: 'ACTIVE',
              cancelled_by: null,
              created_at: nowIso,
              updated_at: nowIso,
            });
          }
          return { next: [...existing, ...newItems], result: newItems };
        }
      );

      await appendHistory(
        created.map((c) => ({
          id: `hist-${randomUUID().slice(0, 8)}`,
          reservation_id: c.id,
          action: 'CREATED',
          changed_by: user.name,
          old_values: null,
          new_values: {
            room_id: c.room_id,
            title: c.title,
            start_time: c.start_time,
            end_time: c.end_time,
            attendee_tag: c.attendee_tag,
          },
          changed_at: nowIso,
        }))
      );

      return jsonResponse(
        { created: created.map(sanitizeReservation) },
        201
      );
    } catch (err) {
      if (err instanceof ConflictError) {
        return jsonResponse({ error: err.message }, err.statusCode);
      }
      throw err;
    }
  }

  if (req.method === 'PATCH') {
    const body = (await req.json()) as {
      action?: 'EDIT' | 'CANCEL' | 'CANCEL_GROUP';
      id?: string;
      group_id?: string;
      user_id?: string;
      pin?: string;
      title?: string;
      attendee_tag?: AttendeeTag;
      activity_type?: ActivityType;
      date?: string;
      start_hhmm?: string;
      end_hhmm?: string;
    };

    const users = await getUsers();
    const actor = users.find((u) => u.id === body.user_id);
    if (!actor) {
      return jsonResponse({ error: 'Pengguna tidak ditemukan.' }, 404);
    }
    const actorIsPrivileged = isAdminOrSuperadmin(actor.role);
    const nowIso = new Date().toISOString();

    if (body.action === 'CANCEL_GROUP') {
      if (!body.group_id) {
        return jsonResponse({ error: 'group_id wajib diisi.' }, 400);
      }
      try {
        const cancelledIds = await updateCollectionWithLock<Reservation[], string[]>(
          'data/reservations',
          [],
          (list) => {
            const targets = list.filter(
              (r) => r.group_id === body.group_id && r.status === 'ACTIVE'
            );
            if (targets.length === 0) {
              throw new ConflictError('Reservasi grup tidak ditemukan.', 404);
            }
            for (const t of targets) {
              if (!actorIsPrivileged && t.edit_pin_hash) {
                if (!body.pin || hashPin(body.pin) !== t.edit_pin_hash) {
                  throw new ConflictError('PIN salah untuk membatalkan jadwal.', 403);
                }
              }
            }
            const next = list.map((r) =>
              r.group_id === body.group_id && r.status === 'ACTIVE'
                ? {
                    ...r,
                    status: 'CANCELLED' as const,
                    cancelled_by: actor.name,
                    updated_at: nowIso,
                  }
                : r
            );
            return { next, result: targets.map((t) => t.id) };
          }
        );

        await appendHistory(
          cancelledIds.map((rid) => ({
            id: `hist-${randomUUID().slice(0, 8)}`,
            reservation_id: rid,
            action: 'CANCELLED',
            changed_by: actor.name,
            old_values: { status: 'ACTIVE' },
            new_values: { status: 'CANCELLED', group_cancelled: true },
            changed_at: nowIso,
          }))
        );
        return jsonResponse({ ok: true, cancelledIds });
      } catch (err) {
        if (err instanceof ConflictError) {
          return jsonResponse({ error: err.message }, err.statusCode);
        }
        throw err;
      }
    }

    if (!body.id || !body.action) {
      return jsonResponse({ error: 'id dan action wajib diisi.' }, 400);
    }

    try {
      const { updated, historyEntry } = await updateCollectionWithLock<
        Reservation[],
        { updated: Reservation; historyEntry: ReservationHistory }
      >('data/reservations', [], (list) => {
        const idx = list.findIndex((r) => r.id === body.id);
        if (idx === -1) {
          throw new ConflictError('Reservasi tidak ditemukan.', 404);
        }
        const current = list[idx];
        if (!actorIsPrivileged && current.edit_pin_hash) {
          if (!body.pin || hashPin(body.pin) !== current.edit_pin_hash) {
            throw new ConflictError('PIN salah untuk mengubah reservasi.', 403);
          }
        }

        if (body.action === 'CANCEL') {
          const nextItem: Reservation = {
            ...current,
            status: 'CANCELLED',
            cancelled_by: actor.name,
            updated_at: nowIso,
          };
          const next = [...list];
          next[idx] = nextItem;
          return {
            next,
            result: {
              updated: nextItem,
              historyEntry: {
                id: `hist-${randomUUID().slice(0, 8)}`,
                reservation_id: current.id,
                action: 'CANCELLED',
                changed_by: actor.name,
                old_values: { status: current.status },
                new_values: { status: 'CANCELLED' },
                changed_at: nowIso,
              },
            },
          };
        }

        const nextTag = body.attendee_tag ?? current.attendee_tag;
        if (!canAssignAttendeeTag(actor.role, nextTag)) {
          throw new ConflictError(
            'Hanya Admin atau Superadmin yang dapat memilih tag Management atau Guest.',
            403
          );
        }

        const nextStart =
          body.date && body.start_hhmm
            ? toWibIso(body.date, body.start_hhmm)
            : current.start_time;
        const nextEnd =
          body.date && body.end_hhmm
            ? toWibIso(body.date, body.end_hhmm)
            : current.end_time;

        if (nextStart >= nextEnd) {
          throw new ConflictError(
            'Jam selesai harus lebih besar dari jam mulai.',
            400
          );
        }

        if (hasOverlap(list, current.room_id, nextStart, nextEnd, current.id)) {
          throw new ConflictError('Slot bentrok dengan jadwal lain.', 409);
        }

        const nextItem: Reservation = {
          ...current,
          title: body.title?.trim() || current.title,
          attendee_tag: nextTag,
          activity_type: body.activity_type ?? current.activity_type,
          start_time: nextStart,
          end_time: nextEnd,
          is_outside_hours:
            body.date && body.start_hhmm && body.end_hhmm
              ? isOutsideWorkingHours(body.date, body.start_hhmm, body.end_hhmm)
              : current.is_outside_hours,
          updated_at: nowIso,
        };
        const next = [...list];
        next[idx] = nextItem;
        return {
          next,
          result: {
            updated: nextItem,
            historyEntry: {
              id: `hist-${randomUUID().slice(0, 8)}`,
              reservation_id: current.id,
              action: 'EDITED',
              changed_by: actor.name,
              old_values: {
                title: current.title,
                start_time: current.start_time,
                end_time: current.end_time,
                attendee_tag: current.attendee_tag,
              },
              new_values: {
                title: nextItem.title,
                start_time: nextItem.start_time,
                end_time: nextItem.end_time,
                attendee_tag: nextItem.attendee_tag,
              },
              changed_at: nowIso,
            },
          },
        };
      });

      await appendHistory([historyEntry]);
      return jsonResponse({ reservation: sanitizeReservation(updated) });
    } catch (err) {
      if (err instanceof ConflictError) {
        return jsonResponse({ error: err.message }, err.statusCode);
      }
      throw err;
    }
  }

  return jsonResponse({ error: 'Method tidak didukung.' }, 405);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      500
    );
  }
}

export const GET = handleReservationsRequest;
export const POST = handleReservationsRequest;
export const PATCH = handleReservationsRequest;

