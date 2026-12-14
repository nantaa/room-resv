import { beforeEach, describe, expect, it } from 'vitest';
import { resetMemoryStoreForTests } from '../../netlify/functions/_store';
import { handleAuthRequest } from '../../netlify/functions/auth';
import { handleReservationsRequest } from '../../netlify/functions/reservations';
import { handleSlotRequests } from '../../netlify/functions/requests';
import { handleRoomsRequest } from '../../netlify/functions/rooms';

function makeRequest(url: string, method = 'GET', body?: unknown): Request {
  return new Request(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe('Netlify Functions API', () => {
  beforeEach(() => {
    resetMemoryStoreForTests();
    process.env.SUPERADMIN_PIN = '998877';
  });

  it('memulai dengan daftar pengguna dan reservasi kosong, serta 6 ruangan awal', async () => {
    const usersRes = await handleAuthRequest(makeRequest('http://localhost/api/auth'));
    const usersData = await usersRes.json();
    expect(usersData.users).toEqual([]);

    const resvRes = await handleReservationsRequest(makeRequest('http://localhost/api/reservations'));
    const resvData = await resvRes.json();
    expect(resvData.reservations).toEqual([]);

    const roomsRes = await handleRoomsRequest(makeRequest('http://localhost/api/rooms'));
    const roomsData = await roomsRes.json();
    expect(roomsData.rooms).toHaveLength(6);
  });

  it('mendaftarkan pengguna baru case-sensitive dengan peran DNP, BSI, atau custom, serta memvalidasi PIN Superadmin', async () => {
    const res1 = await handleAuthRequest(
      makeRequest('http://localhost/api/auth', 'POST', { name: 'Rina', role: 'DNP' })
    );
    expect(res1.status).toBe(200);
    const d1 = await res1.json();
    expect(d1.user.name).toBe('Rina');
    expect(d1.user.role).toBe('DNP');

    // Case-sensitive berbeda: rina != Rina
    const res2 = await handleAuthRequest(
      makeRequest('http://localhost/api/auth', 'POST', { name: 'rina', role: 'Vendor Eksternal' })
    );
    expect(res2.status).toBe(200);
    const d2 = await res2.json();
    expect(d2.user.id).not.toBe(d1.user.id);
    expect(d2.user.role).toBe('Vendor Eksternal');

    // Superadmin tanpa PIN ditolak
    const badSuper = await handleAuthRequest(
      makeRequest('http://localhost/api/auth', 'POST', { name: 'IT Ops', role: 'Superadmin', pin: '000000' })
    );
    expect(badSuper.status).toBe(403);

    // Superadmin dengan PIN benar diterima
    const okSuper = await handleAuthRequest(
      makeRequest('http://localhost/api/auth', 'POST', { name: 'IT Ops', role: 'Superadmin', pin: '998877' })
    );
    expect(okSuper.status).toBe(200);
  });

  it('menolak bentrok jadwal pada ruangan yang sama (409) dan mendukung PIN edit/batal', async () => {
    const uRes = await handleAuthRequest(
      makeRequest('http://localhost/api/auth', 'POST', { name: 'Budi', role: 'BSI' })
    );
    const { user } = await uRes.json();

    const createRes = await handleReservationsRequest(
      makeRequest('http://localhost/api/reservations', 'POST', {
        room_id: 'room-h20-2',
        user_id: user.id,
        attendee_tag: 'BSI',
        activity_type: 'MEETING',
        title: 'Rapat Koordinasi BSI',
        dates: ['2026-12-15'],
        start_hhmm: '09:00',
        end_hhmm: '11:00',
        pin: '1234',
      })
    );
    expect(createRes.status).toBe(201);
    const { created } = await createRes.json();
    expect(created).toHaveLength(1);
    expect(created[0].has_pin).toBe(true);

    // Bentrok jam 10:00 - 12:00 di ruangan yang sama
    const conflictRes = await handleReservationsRequest(
      makeRequest('http://localhost/api/reservations', 'POST', {
        room_id: 'room-h20-2',
        user_id: user.id,
        attendee_tag: 'BSI',
        activity_type: 'MEETING',
        title: 'Bentrok',
        dates: ['2026-12-15'],
        start_hhmm: '10:00',
        end_hhmm: '12:00',
      })
    );
    expect(conflictRes.status).toBe(409);

    // Batal dengan PIN salah ditolak
    const wrongPin = await handleReservationsRequest(
      makeRequest('http://localhost/api/reservations', 'PATCH', {
        action: 'CANCEL',
        id: created[0].id,
        user_id: user.id,
        pin: '9999',
      })
    );
    expect(wrongPin.status).toBe(403);

    // Batal dengan PIN benar berhasil
    const okCancel = await handleReservationsRequest(
      makeRequest('http://localhost/api/reservations', 'PATCH', {
        action: 'CANCEL',
        id: created[0].id,
        user_id: user.id,
        pin: '1234',
      })
    );
    expect(okCancel.status).toBe(200);
  });

  it('memproses alur Minta Slot Ini -> isi jadwal -> disetujui pemesan pertama -> otomatis mengambil alih slot', async () => {
    const u1 = await (await handleAuthRequest(makeRequest('http://localhost/api/auth', 'POST', { name: 'Andi', role: 'PIC' }))).json();
    const u2 = await (await handleAuthRequest(makeRequest('http://localhost/api/auth', 'POST', { name: 'Sinta', role: 'Marketing' }))).json();

    const created = await (
      await handleReservationsRequest(
        makeRequest('http://localhost/api/reservations', 'POST', {
          room_id: 'room-a45-1',
          user_id: u1.user.id,
          attendee_tag: 'PIC',
          activity_type: 'MEETING',
          title: 'Diskusi Proyek',
          dates: ['2026-12-16'],
          start_hhmm: '13:00',
          end_hhmm: '15:00',
        })
      )
    ).json();

    const reqRes = await handleSlotRequests(
      makeRequest('http://localhost/api/requests', 'POST', {
        reservation_id: created.created[0].id,
        requester_id: u2.user.id,
        proposed_booking: {
          title: 'Presentasi Klien Urgent',
          activity_type: 'MEETING',
          attendee_tag: 'Marketing',
          date: '2026-12-16',
          start_hhmm: '13:00',
          end_hhmm: '15:00',
        },
      })
    );
    expect(reqRes.status).toBe(201);
    const { request } = await reqRes.json();

    const respondRes = await handleSlotRequests(
      makeRequest('http://localhost/api/requests', 'PATCH', {
        id: request.id,
        user_id: u1.user.id,
        response: 'CANCELLED',
      })
    );
    expect(respondRes.status).toBe(200);

    const afterResv = await (await handleReservationsRequest(makeRequest('http://localhost/api/reservations'))).json();
    expect(afterResv.reservations).toHaveLength(2);
    expect(afterResv.reservations[0].status).toBe('CANCELLED');
    expect(afterResv.reservations[1].status).toBe('ACTIVE');
    expect(afterResv.reservations[1].booker_name).toBe('Sinta');
    expect(afterResv.reservations[1].title).toBe('Presentasi Klien Urgent');
  });
});

