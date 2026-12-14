import { expect, test } from '@playwright/test';
import { INITIAL_BUILDINGS, INITIAL_ROOMS } from '../../src/data/rooms';

test('alur lengkap: login tanpa pengguna bawaan, pesan Ruang Rapat BSI, dan lihat Log Reservasi', async ({
  page,
}) => {
  const users: Array<{ id: string; name: string; role: string; created_at: string }> = [];
  const reservations: Array<Record<string, unknown>> = [];

  await page.route('**/api/auth', async (route) => {
    const req = route.request();
    if (req.method() === 'GET') {
      await route.fulfill({ json: { users } });
      return;
    }
    const body = req.postDataJSON() as { name: string; role: string };
    const u = {
      id: `usr-${users.length + 1}`,
      name: body.name,
      role: body.role,
      created_at: new Date().toISOString(),
    };
    users.push(u);
    await route.fulfill({ json: { user: u, isNew: true } });
  });

  await page.route('**/api/rooms', async (route) => {
    await route.fulfill({
      json: { buildings: INITIAL_BUILDINGS, rooms: INITIAL_ROOMS },
    });
  });

  await page.route('**/api/reservations', async (route) => {
    const req = route.request();
    if (req.method() === 'GET') {
      await route.fulfill({ json: { reservations, history: [] } });
      return;
    }
    const body = req.postDataJSON() as {
      room_id: string;
      user_id: string;
      attendee_tag: string;
      activity_type: string;
      title: string;
      dates: string[];
      start_hhmm: string;
      end_hhmm: string;
    };
    const item = {
      id: `res-${reservations.length + 1}`,
      group_id: null,
      room_id: body.room_id,
      booker_id: body.user_id,
      booker_name: users[0]?.name ?? 'Tester',
      booker_role: users[0]?.role ?? 'BSI',
      attendee_tag: body.attendee_tag,
      assigned_by_admin_id: null,
      activity_type: body.activity_type,
      title: body.title,
      start_time: `${body.dates[0]}T${body.start_hhmm}:00+07:00`,
      end_time: `${body.dates[0]}T${body.end_hhmm}:00+07:00`,
      is_outside_hours: false,
      has_pin: false,
      status: 'ACTIVE',
      cancelled_by: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    reservations.push(item);
    await route.fulfill({ status: 201, json: { created: [item] } });
  });

  await page.route('**/api/requests', async (route) => {
    await route.fulfill({ json: { requests: [] } });
  });

  await page.goto('/');

  // Login tanpa pengguna bawaan, pilih BSI
  await page.getByPlaceholder(/ketik nama lengkap/i).fill('Dewi Lestari');
  await page.getByRole('button', { name: 'BSI' }).click();
  await page.getByRole('button', { name: /masuk & lanjutkan/i }).click();

  // Pastikan ruangan baru tampil
  await expect(page.getByText('Ruang Rapat BSI').first()).toBeVisible();
  await expect(page.getByText('Ruang Rapat Aquarium').first()).toBeVisible();
  await expect(page.getByText('Ruang Rapat LSP/HIPKI').first()).toBeVisible();

  // Pesan ruangan
  await page.getByRole('button', { name: /pesan ruangan/i }).click();
  await page.getByPlaceholder(/contoh: rapat evaluasi/i).fill('Rapat Kickoff BSI');
  await page.getByRole('button', { name: /konfirmasi reservasi/i }).click();

  // Cek di Log Reservasi
  await page.getByRole('button', { name: /log reservasi/i }).first().click();
  await expect(page.getByText('Rapat Kickoff BSI')).toBeVisible();
});

