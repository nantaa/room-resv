import { describe, expect, it } from 'vitest';
import {
  isOutsideWorkingHours,
  hasOverlap,
  expandMultiDayDates,
  canAssignAttendeeTag,
  getComputedStatus,
  isAdminOrSuperadmin,
} from '../../src/lib/reservationRules';
import type { Reservation } from '../../src/types/domain';

const baseReservation = (overrides: Partial<Reservation> = {}): Reservation => ({
  id: 'res-1',
  group_id: null,
  room_id: 'room-a45-1',
  booker_id: 'usr-1',
  booker_name: 'Aryo',
  booker_role: 'PIC',
  attendee_tag: 'PIC',
  assigned_by_admin_id: null,
  activity_type: 'MEETING',
  title: 'Sync Mingguan',
  start_time: '2026-12-14T09:00:00+07:00',
  end_time: '2026-12-14T11:00:00+07:00',
  is_outside_hours: false,
  has_pin: false,
  status: 'ACTIVE',
  cancelled_by: null,
  created_at: '2026-12-14T08:00:00+07:00',
  updated_at: '2026-12-14T08:00:00+07:00',
  ...overrides,
});

describe('Aturan Domain Reservasi', () => {
  it('mendeteksi jam kerja Senin-Jumat 08:00-17:00 WIB dan di luar jam kerja', () => {
    // 2026-12-14 adalah Senin
    expect(isOutsideWorkingHours('2026-12-14', '08:00', '17:00')).toBe(false);
    expect(isOutsideWorkingHours('2026-12-14', '07:30', '09:00')).toBe(true);
    expect(isOutsideWorkingHours('2026-12-14', '16:00', '18:00')).toBe(true);
    // 2026-12-19 adalah Sabtu
    expect(isOutsideWorkingHours('2026-12-19', '09:00', '12:00')).toBe(true);
  });

  it('mendeteksi bentrok jadwal hanya pada ruangan yang sama dan status ACTIVE', () => {
    const existing = [
      baseReservation({ id: 'r1', room_id: 'room-a45-1', start_time: '2026-12-14T09:00:00+07:00', end_time: '2026-12-14T11:00:00+07:00' }),
      baseReservation({ id: 'r2', room_id: 'room-a45-1', start_time: '2026-12-14T13:00:00+07:00', end_time: '2026-12-14T15:00:00+07:00', status: 'CANCELLED' }),
    ];

    expect(hasOverlap(existing, 'room-a45-1', '2026-12-14T10:00:00+07:00', '2026-12-14T12:00:00+07:00')).toBe(true);
    // Batas persis (11:00-12:00) tidak bentrok
    expect(hasOverlap(existing, 'room-a45-1', '2026-12-14T11:00:00+07:00', '2026-12-14T12:00:00+07:00')).toBe(false);
    // Slot yang sudah dibatalkan tidak bentrok
    expect(hasOverlap(existing, 'room-a45-1', '2026-12-14T13:30:00+07:00', '2026-12-14T14:30:00+07:00')).toBe(false);
    // Ruangan berbeda tidak bentrok
    expect(hasOverlap(existing, 'room-h20-2', '2026-12-14T09:30:00+07:00', '2026-12-14T10:30:00+07:00')).toBe(false);
    // Mengabaikan id sendiri saat edit
    expect(hasOverlap(existing, 'room-a45-1', '2026-12-14T09:00:00+07:00', '2026-12-14T11:00:00+07:00', 'r1')).toBe(false);
  });

  it('memecah reservasi multi-hari menjadi daftar tanggal harian', () => {
    expect(expandMultiDayDates('2026-12-14', '2026-12-16')).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
    ]);
    expect(expandMultiDayDates('2026-12-14', '2026-12-14')).toEqual(['2026-12-14']);
  });

  it('membatasi tag peserta Management dan Guest hanya untuk Admin atau Superadmin', () => {
    expect(isAdminOrSuperadmin('Admin')).toBe(true);
    expect(isAdminOrSuperadmin('Superadmin')).toBe(true);
    expect(isAdminOrSuperadmin('DNP')).toBe(false);
    expect(isAdminOrSuperadmin('BSI')).toBe(false);

    expect(canAssignAttendeeTag('PIC', 'Management')).toBe(false);
    expect(canAssignAttendeeTag('DNP', 'Guest')).toBe(false);
    expect(canAssignAttendeeTag('BSI', 'BSI')).toBe(true);
    expect(canAssignAttendeeTag('Admin', 'Management')).toBe(true);
    expect(canAssignAttendeeTag('Superadmin', 'Guest')).toBe(true);
  });

  it('menghitung status Completed secara dinamis dari end_time', () => {
    const now = new Date('2026-12-14T12:00:00+07:00');
    expect(getComputedStatus(baseReservation({ end_time: '2026-12-14T11:00:00+07:00' }), now)).toBe('Completed');
    expect(getComputedStatus(baseReservation({ end_time: '2026-12-14T14:00:00+07:00' }), now)).toBe('Active');
    expect(getComputedStatus(baseReservation({ status: 'CANCELLED', end_time: '2026-12-14T11:00:00+07:00' }), now)).toBe('Cancelled');
  });
});

