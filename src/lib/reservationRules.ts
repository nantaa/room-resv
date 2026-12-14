import type {
  AttendeeTag,
  ComputedReservationStatus,
  Reservation,
  UserRole,
} from '../types/domain';

/** Checks if a reservation on `dateStr` (YYYY-MM-DD) from `startHHMM` to `endHHMM` falls outside Mon-Fri 08:00-17:00 WIB. */
export function isOutsideWorkingHours(
  dateStr: string,
  startHHMM: string,
  endHHMM: string
): boolean {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun, 6=Sat
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return true;
  }
  return startHHMM < '08:00' || endHHMM > '17:00';
}

/** Returns true if an ACTIVE reservation on `roomId` overlaps [startIso, endIso), ignoring `ignoreId`. */
export function hasOverlap(
  reservations: Reservation[],
  roomId: string,
  startIso: string,
  endIso: string,
  ignoreId?: string
): boolean {
  const newStart = new Date(startIso).getTime();
  const newEnd = new Date(endIso).getTime();

  return reservations.some((r) => {
    if (r.status !== 'ACTIVE' || r.room_id !== roomId) return false;
    if (ignoreId && r.id === ignoreId) return false;
    const existStart = new Date(r.start_time).getTime();
    const existEnd = new Date(r.end_time).getTime();
    return newStart < existEnd && newEnd > existStart;
  });
}

/** Expands inclusive [startDate, endDate] (YYYY-MM-DD) into a sorted array of daily YYYY-MM-DD strings. */
export function expandMultiDayDates(startDate: string, endDate: string): string[] {
  const result: string[] = [];
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const cur = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));

  while (cur.getTime() <= end.getTime()) {
    const yyyy = cur.getUTCFullYear();
    const mm = String(cur.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(cur.getUTCDate()).padStart(2, '0');
    result.push(`${yyyy}-${mm}-${dd}`);
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return result;
}

export function isAdminOrSuperadmin(role: UserRole): boolean {
  return role === 'Admin' || role === 'Superadmin';
}

export function canAssignAttendeeTag(role: UserRole, tag: AttendeeTag): boolean {
  if (tag === 'Management' || tag === 'Guest') {
    return isAdminOrSuperadmin(role);
  }
  return true;
}

export function getComputedStatus(
  reservation: Pick<Reservation, 'status' | 'end_time'>,
  now: Date = new Date()
): ComputedReservationStatus {
  if (reservation.status === 'CANCELLED') {
    return 'Cancelled';
  }
  if (new Date(reservation.end_time).getTime() <= now.getTime()) {
    return 'Completed';
  }
  return 'Active';
}

export function toWibIso(dateStr: string, hhmm: string): string {
  return `${dateStr}T${hhmm}:00+07:00`;
}

export function formatWibDate(iso: string): string {
  const d = new Date(iso);
  const wib = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  const y = wib.getUTCFullYear();
  const m = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const day = String(wib.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatWibTime(iso: string): string {
  const d = new Date(iso);
  const wib = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  const hh = String(wib.getUTCHours()).padStart(2, '0');
  const mm = String(wib.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

