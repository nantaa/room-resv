so # Project Specification: Visual Room & Training Reservation System
**Organization:** Delta Indonesia Group
**Version:** 1.1 (MVP / Core Booking, Slot Requests & Reservation Log)
**Status:** Draft, pending UI and tech stack selection
**Interface language:** Bahasa Indonesia (this document is in English)

---

## 1. Overview & Objectives
A visual web application to manage meeting room and classroom reservations across **Delta Indonesia Group**.

### Core Goals
- **Visual Clarity:** Show which rooms are free or booked, by building and floor, at a glance.
- **Accountability:** Record who booked each room, their role, and when the room is used.
- **Zero Friction:** Keep booking fast. Use name-only login. Add no email or SSO.

---

## 2. Room Inventory (Master Data)
Two buildings, six rooms. Capacity shows **ideal – maximum** people.

| Building | Floor | Room Name | Category | Capacity (ideal–max) | Facilities |
| :--- | :--- | :--- | :--- | :--- | :--- |
| A-45 | Lt. 1 | Meeting Room A-45 (Lt. 1) | Meeting Room | 8–10 | TV, AC |
| A-45 | Lt. 3 | Classroom A-45 (Lt. 3) | Classroom | 15–20 | Projector, Mic-Speaker, AC |
| H-20/H-21 | Lt. 1 | Meeting Room H-20/21 (Lt. 1) | Meeting Room | 7–10 | TV, AC |
| H-20/H-21 | Lt. 2 | Meeting Room H-20/21 (Lt. 2) | Meeting Room | 5–10 | TV, AC |
| H-20/H-21 | Lt. 3 | Classroom H-20/21 A (Lt. 3) | Classroom | 15–20 | Projector, Mic-Speaker, AC |
| H-20/H-21 | Lt. 3 | Classroom H-20/21 B (Lt. 3) | Classroom | 15–20 | Projector, Mic-Speaker, AC |

> **Design note:** Show facility icons, the floor badge, and both capacity numbers on every room card.
> **Naming rule:** Use "Lt." in every name. Use "Classroom" for training rooms.

---

## 3. Roles & Attendee Tags

### 3.1 User roles
PIC, Marketing, Finance, Multimedia, Management, Admin.
Each user has one role. The role replaces the old "Department" field.

### 3.2 Attendee tags (on each booking)
A booking carries one attendee tag: PIC, Marketing, Finance, Multimedia, Management, Admin, or **Guest**.
The tag shows who the room is for.

### 3.3 Admin permissions
- Assign a meeting room to **Management** or **Guest** attendees. Other roles cannot use these two tags.
- Cancel or edit any booking.
- Manage rooms and the user list.

---

## 4. Working Hours
- Open **Monday to Friday, 08:00–17:00 (WIB)**.
- A booking outside these hours is allowed. The system adds the tag **"Di Luar Jam Kerja"** (Outside Working Hours).
- A booking must start and end on the same day. The system blocks overnight bookings.

---

## 5. Visual Interface
Both options are interactive. Users can switch between them.

### Option A: Building/Floor Header + Resource Timeline
- **Top:** Cards for Building A-45 and Building H-20/21, grouped by floor. Each card shows a status badge (`Available`, `In Use`, `Upcoming`), facility icons, and a "Next Available" timer.
- **Quick filters:** `All`, `Meeting Rooms`, `Classrooms`.
- **Main:** Horizontal timeline. Rows are the 6 rooms. Columns are hours (Day mode) or days (Week mode).
- **Booked blocks:** Colored pills with `Booker Name • Role`. Use one color for Meeting and one for Training. Show a distinct mark for "Di Luar Jam Kerja".
- **Click an empty slot:** Open the booking form.
- **Click a booked block:** Show details and the "Request this slot" button (see Section 7).

### Option B: Floor-Plan Schematic + Slide-Over Drawer
- **Canvas:** Layout cards for A-45 Lt. 1 and 3, and H-20/21 Lt. 1, 2 and 3. Room tiles are color-coded and show equipment icons.
- **Click a room:** Open a right-hand drawer with the daily and weekly schedule, the current user, and a "Book This Room" form.

### Removed
- Option C (card feed) is removed.

---

## 6. Login & Booking Flow

### 6.1 Name-only login
1. The user types a full name.
2. The system shows matching names from past users as suggestions.
3. The system accepts only an **exact, case-sensitive** match. "Budi" and "budi" are two different names.
4. A new name needs a role. The system creates the user once.
5. The browser remembers the name (`localStorage`). A "Switch User" button stays visible in the header.
6. A booking may carry an optional 4-digit PIN. The PIN protects edit and cancel actions.

### 6.2 Booking flow
1. **Select a slot** on the timeline, or click "Book Room" on a room card.
2. **Fill in the details:**
   - Room (pre-filled)
   - Date, start time, end time
   - Activity type: `Meeting` or `Training`
   - Attendee tag (Management and Guest: Admin only)
   - Title or purpose
   - Booker name and role (pre-filled)
   - Optional PIN
3. **Confirm.** The system checks for overlap. If the slot is free, it publishes the booking and writes the Reservation Log.

### 6.3 Multi-day bookings
- The system splits a multi-day booking into **one booking per day**.
- All parts share one `group_id`.
- Each day uses the same start and end time.
- Cancelling one day does not cancel the others. The user can also cancel the whole group.

### 6.4 Repeating bookings
- None. Users book every meeting by hand.

### 6.5 Overlap rule
- The database blocks overlapping `ACTIVE` bookings for the same room.
- Two users who click the same slot at the same time get one success and one error message.

---

## 7. Slot Requests & Message Log

### 7.1 Request flow
1. User B sees a booked slot and clicks **"Request this slot"**.
2. The system sends a request to the first booker (User A).
3. User A sees a **pop-up at login** that lists all unread requests.
4. Each request shows: requester name, role, room, date, and time.
5. Each request has two buttons: **"Keep my booking"** and **"Cancel my booking"**.
6. The answer goes to User B's message log.
7. If User A cancels, the slot becomes free. The system does **not** book it for User B. User B books it by hand.

### 7.2 Message log
- Show a message log on the **right side** of the screen.
- List all requests and answers, newest first.
- The system marks a request as read when the pop-up closes.

### 7.3 No expiry
- A request stays open until the first booker answers.

---

## 8. Reservation Log
A dedicated "Reservation Log" view.

- **Columns:** Date, Time Range, Building, Floor, Room, Activity Type, Booked By, Role, Attendee Tag, Purpose, Status, Outside Hours (yes/no), Created Timestamp.
- **Status values:** `Active`, `Completed`, `Cancelled`. The system **calculates "Completed"** from the end time. It does not store this value.
- **Filters:** Date range, building, room, role, person name.
- **Export:** CSV and Excel.

### Change history
Every create, edit, cancel, and request writes one history row: who, what, old value, new value, and when.

---

## 9. Data Model

```text
users
├── id (PK)
├── name (string, unique, case-sensitive)
├── role ("PIC" | "MARKETING" | "FINANCE" | "MULTIMEDIA" | "MANAGEMENT" | "ADMIN")
└── created_at

buildings
├── id (PK)
├── code ("A-45", "H-20/21")
└── name ("Gedung A-45", "Gedung H-20 / H-21")

rooms
├── id (PK)
├── building_id (FK -> buildings.id)
├── floor (1, 2, 3)
├── name ("Meeting Room A-45 (Lt. 1)", etc.)
├── category ("MEETING" | "CLASSROOM")
├── capacity_ideal (int)
├── capacity_max (int)
├── facilities (array: ["TV", "AC"] etc.)
└── is_active (boolean)

reservations
├── id (PK)
├── group_id (nullable; links the days of one multi-day booking)
├── room_id (FK -> rooms.id)
├── booker_id (FK -> users.id)
├── booker_name (string)
├── booker_role (string)
├── attendee_tag ("PIC" | "MARKETING" | "FINANCE" | "MULTIMEDIA" | "MANAGEMENT" | "ADMIN" | "GUEST")
├── assigned_by_admin_id (FK -> users.id, nullable; required for MANAGEMENT and GUEST tags)
├── activity_type ("MEETING" | "TRAINING")
├── title (string, required)
├── start_time (datetime, indexed)
├── end_time (datetime, indexed; same day as start_time)
├── is_outside_hours (boolean)
├── edit_pin_hash (string, nullable)
├── status ("ACTIVE" | "CANCELLED")
├── cancelled_by (string, nullable)
├── created_at
└── updated_at
    (DB constraint: no overlapping ACTIVE rows for the same room_id)

slot_requests
├── id (PK)
├── reservation_id (FK -> reservations.id)
├── requester_id (FK -> users.id)
├── recipient_id (FK -> users.id)
├── response ("PENDING" | "KEPT" | "CANCELLED")
├── created_at
├── read_at (nullable)
└── responded_at (nullable)

reservation_history
├── id (PK)
├── reservation_id (FK -> reservations.id)
├── action ("CREATED" | "EDITED" | "CANCELLED" | "REQUESTED" | "RESPONDED")
├── changed_by (string)
├── old_values (JSON, nullable)
├── new_values (JSON, nullable)
└── changed_at
```

---

## 10. Known Risks
1. **No real identity check.** Anyone can type another person's name. The log shows who was *entered*, not who actually booked.
2. **Admin has no protection.** Anyone can create a user with the Admin role.
3. **Case-sensitive names.** "Budi" and "budi" become two users. Requests then reach the wrong person.
4. **Late requests.** A first booker who never logs in never sees a request.

## 11. Open Decisions
1. Protect the Admin role with a PIN, or accept the risk in v1?
2. Create new users freely at login, or load a fixed staff list?
3. Add a phone layout for Option A and B, or support desktop only in v1?
