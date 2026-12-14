# Delta Indonesia Group Room Reservation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and verify a production-ready, Netlify-deployable room & training reservation web app (Option A) with Netlify Blobs persistence, zero pre-generated users, custom roles (`DNP`, `BSI`, custom `Lainnya`, PIN-protected `Superadmin`), and full Bahasa Indonesia UI.

**Architecture:** React + TypeScript + Vite + Tailwind CSS frontend communicating with Netlify Functions (`/api/*`) backed by Netlify Blobs with ETag optimistic concurrency locking. Domain logic (time/overlap validation, multi-day splitting, outside-hours detection, computed statuses) lives in shared pure TypeScript modules tested with Vitest before UI and E2E Playwright tests.

**Tech Stack:** Vite, React 18, TypeScript, Tailwind CSS, Lucide React, SheetJS (`xlsx`), `@netlify/blobs`, `@netlify/functions`, Vitest, Testing Library, Playwright.

## Global Constraints
- Platform: Netlify (`netlify.toml`, `netlify/functions/*`, `@netlify/blobs`).
- UI Language: Bahasa Indonesia; Option A only (Building/Floor Header + Resource Timeline), responsive desktop & mobile.
- Room names: `Ruang Rapat LSP/HIPKI`, `Ruang Kelas A-45 (Lt. 3)`, `Ruang Rapat Aquarium`, `Ruang Rapat BSI`, `Ruang Kelas H-20/21 A (Lt. 3)`, `Ruang Kelas H-20/21 B (Lt. 3)`. Category `CLASSROOM` displayed as `Ruang Kelas`.
- No pre-generated/default users or bookings.
- Roles: `PIC`, `Marketing`, `Finance`, `Multimedia`, `Management`, `Admin`, `DNP`, `BSI`, custom `Lainnya`, and PIN-protected `Superadmin` (`SUPERADMIN_PIN` env var).
- TDD order: Write failing test -> verify fail -> implement -> verify pass -> commit.

---

### Task 1: Project Scaffolding, Netlify Config & Shared Types
**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `tailwind.config.js`, `postcss.config.js`, `netlify.toml`, `index.html`, `.env.example`, `.gitignore`
- Create: `src/types/domain.ts`, `src/data/rooms.ts`
- Test: `tests/unit/rooms.test.ts`

- [ ] **Step 1:** Initialize Vite + React + TypeScript project with Tailwind CSS, `lucide-react`, `xlsx`, `@netlify/blobs`, `@netlify/functions`, `vitest`, `@testing-library/react`, `@playwright/test`.
- [ ] **Step 2:** Write failing unit test `tests/unit/rooms.test.ts` asserting the 2 buildings and 6 exact renamed rooms (`Ruang Rapat LSP/HIPKI`, `Ruang Rapat Aquarium`, `Ruang Rapat BSI`, `Ruang Kelas A-45 (Lt. 3)`, `Ruang Kelas H-20/21 A (Lt. 3)`, `Ruang Kelas H-20/21 B (Lt. 3)`).
- [ ] **Step 3:** Run `npx vitest run tests/unit/rooms.test.ts` (verify FAIL).
- [ ] **Step 4:** Implement `src/types/domain.ts`, `src/data/rooms.ts`, and `netlify.toml`.
- [ ] **Step 5:** Run `npx vitest run tests/unit/rooms.test.ts` (verify PASS).

### Task 2: Domain Rules (Working Hours, Overlap, Multi-Day Split, Roles & Permissions)
**Files:**
- Create: `src/lib/reservationRules.ts`
- Test: `tests/unit/reservationRules.test.ts`

- [ ] **Step 1:** Write failing unit tests covering:
  - `isOutsideWorkingHours` (Mon–Fri 08:00–17:00 WIB = false; weekends or <08:00 or >17:00 = true).
  - `hasOverlap` (detects overlapping `ACTIVE` bookings on same room; ignores `CANCELLED` or adjacent boundary times).
  - `expandMultiDayDates` (generates 1 item per day with shared `group_id`).
  - `canAssignAttendeeTag` (`Management` / `Guest` allowed only for `Admin` or `Superadmin`; `DNP`, `BSI`, custom `Lainnya` allowed for all).
  - `getComputedStatus` (`CANCELLED` -> `Cancelled`; `ACTIVE` with `end_time <= now` -> `Completed`; else `Active`).
- [ ] **Step 2:** Run `npx vitest run tests/unit/reservationRules.test.ts` (verify FAIL).
- [ ] **Step 3:** Implement `src/lib/reservationRules.ts`.
- [ ] **Step 4:** Run `npx vitest run tests/unit/reservationRules.test.ts` (verify PASS).

### Task 3: Netlify Blobs Store & API Functions
**Files:**
- Create: `netlify/functions/_store.ts` (Netlify Blobs wrapper + in-memory fallback for unit tests, ETag `onlyIfMatch` optimistic locking)
- Create: `netlify/functions/auth.ts` (case-sensitive user lookup/create, `Superadmin` PIN verification against `SUPERADMIN_PIN`)
- Create: `netlify/functions/rooms.ts` (GET rooms, Superadmin PATCH/POST rooms)
- Create: `netlify/functions/reservations.ts` (GET list + history, POST create single/multi-day with overlap lock, PATCH edit/cancel with PIN/Admin/Superadmin check, DELETE group cancel)
- Create: `netlify/functions/requests.ts` (GET slot requests, POST create request, PATCH mark read / respond Pertahankan or Batalkan)
- Test: `tests/unit/api.test.ts`

- [ ] **Step 1:** Write failing tests in `tests/unit/api.test.ts` for:
  - Empty initial users & reservations.
  - Case-sensitive user creation (`DNP`, `BSI`, custom role, and `Superadmin` PIN rejection/acceptance).
  - Concurrent/overlapping booking rejection (409 Conflict).
  - Booking edit/cancel PIN enforcement and Admin/Superadmin override.
  - Slot request flow (`PENDING` -> `CANCELLED` frees slot; `KEPT` keeps slot).
- [ ] **Step 2:** Run `npx vitest run tests/unit/api.test.ts` (verify FAIL).
- [ ] **Step 3:** Implement `_store.ts`, `auth.ts`, `rooms.ts`, `reservations.ts`, `requests.ts`.
- [ ] **Step 4:** Run `npx vitest run tests/unit/api.test.ts` (verify PASS).

### Task 4: Frontend API Client, Auth Modal & Header (Option A Shell)
**Files:**
- Create: `src/lib/api.ts`
- Create: `src/components/Header.tsx`
- Create: `src/components/LoginModal.tsx` (name input with case-sensitive autocomplete from existing users, no pre-generated defaults, role selector including `DNP`, `BSI`, `Lainnya` custom input, and `Superadmin` PIN input)
- Test: `tests/unit/LoginModal.test.tsx`

- [ ] **Step 1:** Write failing component tests for `LoginModal` (verifying empty initial suggestions, custom `Lainnya` role input, `DNP`/`BSI` options, and `Superadmin` PIN field).
- [ ] **Step 2:** Run `npx vitest run tests/unit/LoginModal.test.tsx` (verify FAIL).
- [ ] **Step 3:** Implement `api.ts`, `Header.tsx`, and `LoginModal.tsx`.
- [ ] **Step 4:** Run `npx vitest run tests/unit/LoginModal.test.tsx` (verify PASS).

### Task 5: Option A UI — Building/Floor Header + Resource Timeline (Responsive)
**Files:**
- Create: `src/components/BuildingCards.tsx` (Gedung A-45 & H-20/21 grouped by floor, status badge, facility icons, capacity, "Tersedia lagi dalam..." timer)
- Create: `src/components/ResourceTimeline.tsx` (Day/Week toggle, `Semua` / `Ruang Rapat` / `Ruang Kelas` filters, horizontal timeline on desktop + responsive stacked mobile cards, click empty slot / booked block)
- Create: `src/components/BookingModal.tsx` (create/edit/cancel, multi-day toggle, `Di Luar Jam Kerja` indicator, attendee tag with Admin/Superadmin guard for `Management`/`Guest` + `DNP`/`BSI`/custom, optional 4-digit PIN)
- Create: `src/components/BookingDetailModal.tsx` (view details, Edit/Cancel, or "Minta Slot Ini")
- Test: `tests/unit/ResourceTimeline.test.tsx`

- [ ] **Step 1:** Write failing tests for `ResourceTimeline` & `BuildingCards` (filter counts for `Ruang Rapat (3)` and `Ruang Kelas (3)`, renamed room labels, `Di Luar Jam Kerja` badge).
- [ ] **Step 2:** Run `npx vitest run tests/unit/ResourceTimeline.test.tsx` (verify FAIL).
- [ ] **Step 3:** Implement `BuildingCards.tsx`, `ResourceTimeline.tsx`, `BookingModal.tsx`, `BookingDetailModal.tsx`.
- [ ] **Step 4:** Run `npx vitest run tests/unit/ResourceTimeline.test.tsx` (verify PASS).

### Task 6: Slot Requests, Message Log, Reservation Log & Superadmin Panel
**Files:**
- Create: `src/components/MessageLogDrawer.tsx` (right-side message log, newest first)
- Create: `src/components/UnreadRequestsModal.tsx` (pop-up on login with "Pertahankan Jadwal" / "Batalkan Jadwal")
- Create: `src/components/ReservationLogView.tsx` (filters, computed `Completed`, change history, CSV & `.xlsx` export)
- Create: `src/components/SuperadminPanel.tsx` (room management + user management)
- Create: `src/App.tsx`, `src/main.tsx`
- Test: `tests/e2e/app.spec.ts` (Playwright E2E against `vite` + mock/local API or `netlify dev`)

- [ ] **Step 1:** Write Playwright E2E test `tests/e2e/app.spec.ts` covering: login with new user + custom role, creating a booking in `Ruang Rapat BSI`, overlap rejection, requesting a slot as second user, login popup response, and Reservation Log CSV/XLSX export.
- [ ] **Step 2:** Implement `MessageLogDrawer.tsx`, `UnreadRequestsModal.tsx`, `ReservationLogView.tsx`, `SuperadminPanel.tsx`, `App.tsx`, `main.tsx`.
- [ ] **Step 3:** Run full unit test suite (`npx vitest run`), production build (`npm run build`), and Playwright E2E (`npx playwright test`).

### Task 7: Verification & Netlify Readiness Check
- [ ] **Step 1:** Run `npx tsc --noEmit`, `npm run build`, `npx vitest run`, and `npx playwright test`.
- [ ] **Step 2:** Verify `netlify.toml` redirects (`/api/*` -> `/.netlify/functions/:splat` and SPA fallback) and `.env.example` (`SUPERADMIN_PIN=`).

