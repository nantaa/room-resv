# Design Spec: Delta Indonesia Group — Sistem Reservasi Ruangan

**Date:** 2026-12-14  
**Platform:** Netlify (Vite + React + TypeScript + Tailwind CSS + Netlify Functions + Netlify Blobs)  
**Interface Language:** Bahasa Indonesia  
**Scope:** Option A (Building/Floor Header + Resource Timeline), responsive desktop & mobile

---

## 1. Architecture & Storage
- **Frontend:** React 18 + TypeScript + Vite + Tailwind CSS (`src/`).
- **Backend:** Netlify Functions (`netlify/functions/`) exposing a REST API under `/api/*`.
- **Persistence:** **Netlify Blobs** (built-in free key-value/JSON store, zero external DB accounts).
  - Store keys:
    - `master/rooms` — 2 buildings, 6 rooms (auto-seeded if missing, editable by Superadmin).
    - `data/users` — user list (starts **empty**, no pre-generated/default names).
    - `data/reservations` — all reservations (starts **empty**).
    - `data/slot_requests` — slot requests & read/response status.
    - `data/history` — immutable reservation change history.
  - **Concurrency:** Writes to `data/reservations` use Netlify Blobs `setJSON(..., { onlyIfMatch: etag })` with retry-on-conflict (up to 3 attempts) so two simultaneous bookings for the same room and time never both succeed.

---

## 2. Room Inventory (Master Data)
Two buildings, six rooms. Category `CLASSROOM` displays in the UI as **Ruang Kelas**; `MEETING` displays as **Ruang Rapat**.

| Building | Floor | Room Name | Category | Capacity (ideal–max) | Facilities |
| :--- | :--- | :--- | :--- | :--- | :--- |
| A-45 | Lt. 1 | Ruang Rapat LSP/HIPKI | Ruang Rapat | 8–10 | TV, AC |
| A-45 | Lt. 3 | Ruang Kelas A-45 (Lt. 3) | Ruang Kelas | 15–20 | Projector, Mic-Speaker, AC |
| H-20/21 | Lt. 1 | Ruang Rapat Aquarium | Ruang Rapat | 7–10 | TV, AC |
| H-20/21 | Lt. 2 | Ruang Rapat BSI | Ruang Rapat | 5–10 | TV, AC |
| H-20/21 | Lt. 3 | Ruang Kelas H-20/21 A (Lt. 3) | Ruang Kelas | 15–20 | Projector, Mic-Speaker, AC |
| H-20/21 | Lt. 3 | Ruang Kelas H-20/21 B (Lt. 3) | Ruang Kelas | 15–20 | Projector, Mic-Speaker, AC |

---

## 3. Users, Roles & Superadmin PIN
- **No pre-generated names:** `data/users` starts empty. No default/sample names or bookings are seeded.
- **Name-only login:**
  - User enters full name (exact, case-sensitive match against existing users; autocomplete suggestions from existing users).
  - If new, user picks a role (no PIN required for standard roles).
  - Browser stores current user in `localStorage`; header shows "Ganti Pengguna".
- **Roles:**
  - Standard (no PIN): `PIC`, `Marketing`, `Finance`, `Multimedia`, `Management`, `Admin`, `DNP`, `BSI`, or `Lainnya` (custom free-text role written by the user).
  - IT-managed: `Superadmin` — requires entering the PIN verified against `process.env.SUPERADMIN_PIN` on the server.
- **Permissions:**
  - **Admin:** Can assign `Management` and `Guest` attendee tags; can edit/cancel any booking.
  - **Superadmin:** All Admin permissions + manage rooms (add/edit/toggle active), manage users, and override/delete bookings.
- **Attendee tags:** `PIC`, `Marketing`, `Finance`, `Multimedia`, `Management`, `Admin`, `DNP`, `BSI`, `Guest`, or custom `Lainnya`. Only `Admin` and `Superadmin` can select `Management` or `Guest`.

---

## 4. Core Features (Option A)
1. **Building/Floor Header:** Cards for Gedung A-45 and Gedung H-20/21 grouped by floor, showing status badge (`Tersedia`, `Sedang Dipakai`, `Mendatang`), facility icons, capacity (`ideal–max`), and "Tersedia lagi dalam..." countdown.
2. **Quick Filters:** `Semua`, `Ruang Rapat`, `Ruang Kelas`.
3. **Resource Timeline (Day & Week):**
   - Desktop: Horizontal timeline with 6 rooms as rows and hours (07:00–21:00 WIB) or days as columns.
   - Mobile: Responsive stacked room cards with time-slot list/grid.
   - Working hours: Mon–Fri 08:00–17:00 WIB; bookings outside hours are marked `Di Luar Jam Kerja`. Overnight bookings are blocked.
   - Click empty slot → open booking modal pre-filled with room, date, and time.
   - Click booked block → open detail modal (view, edit/cancel with optional 4-digit PIN, or "Minta Slot Ini").
4. **Multi-day Bookings:** Splits across date range into 1 reservation per day sharing `group_id`; users can cancel a single day or the entire group.
5. **Slot Requests & Message Log:**
   - "Minta Slot Ini" sends a request to the first booker.
   - First booker sees a pop-up on login listing unread requests with "Pertahankan Jadwal" and "Batalkan Jadwal" buttons.
   - Right-side collapsible Message Log lists all requests/responses newest first.
6. **Reservation Log & Export:**
   - Dedicated view with filters (date range, building, room, role, person name).
   - Computed `Completed` status when `end_time <= now` for `ACTIVE` bookings.
   - Expandable change history per booking.
   - Export to CSV and Excel (`.xlsx` via `xlsx` library).

