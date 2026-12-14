export type StandardRole =
  | 'PIC'
  | 'Marketing'
  | 'Finance'
  | 'Multimedia'
  | 'Management'
  | 'Admin'
  | 'DNP'
  | 'BSI'
  | 'Superadmin';

export type UserRole = StandardRole | (string & {});

export type AttendeeTag =
  | 'PIC'
  | 'Marketing'
  | 'Finance'
  | 'Multimedia'
  | 'Management'
  | 'Admin'
  | 'DNP'
  | 'BSI'
  | 'Guest'
  | (string & {});

export type RoomCategory = 'MEETING' | 'CLASSROOM';
export type ActivityType = 'MEETING' | 'TRAINING';
export type ReservationStatus = 'ACTIVE' | 'CANCELLED';
export type ComputedReservationStatus = 'Active' | 'Completed' | 'Cancelled';
export type SlotRequestResponse = 'PENDING' | 'KEPT' | 'CANCELLED';
export type HistoryAction = 'CREATED' | 'EDITED' | 'CANCELLED' | 'REQUESTED' | 'RESPONDED';

export interface User {
  id: string;
  name: string; // case-sensitive unique
  role: UserRole;
  created_at: string;
}

export interface Building {
  id: string;
  code: 'A-45' | 'H-20/21';
  name: string;
}

export interface Room {
  id: string;
  building_id: string;
  floor: number;
  name: string;
  category: RoomCategory;
  capacity_ideal: number;
  capacity_max: number;
  facilities: string[];
  is_active: boolean;
}

export interface Reservation {
  id: string;
  group_id: string | null;
  room_id: string;
  booker_id: string;
  booker_name: string;
  booker_role: UserRole;
  attendee_tag: AttendeeTag;
  assigned_by_admin_id: string | null;
  activity_type: ActivityType;
  title: string;
  start_time: string;
  end_time: string;
  is_outside_hours: boolean;
  has_pin: boolean;
  edit_pin_hash?: string | null;
  status: ReservationStatus;
  cancelled_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProposedBooking {
  title: string;
  activity_type: ActivityType;
  attendee_tag: AttendeeTag;
  date: string;
  start_hhmm: string;
  end_hhmm: string;
  edit_pin_hash?: string | null;
}

export interface SlotRequest {
  id: string;
  reservation_id: string;
  requester_id: string;
  requester_name: string;
  requester_role: UserRole;
  recipient_id: string;
  recipient_name: string;
  room_name: string;
  date_label: string;
  time_label: string;
  proposed_booking?: ProposedBooking;
  response: SlotRequestResponse;
  created_at: string;
  read_at: string | null;
  responded_at: string | null;
}

export interface ReservationHistory {
  id: string;
  reservation_id: string;
  action: HistoryAction;
  changed_by: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  changed_at: string;
}

