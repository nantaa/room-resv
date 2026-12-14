import type {
  ActivityType,
  AttendeeTag,
  Building,
  Reservation,
  ReservationHistory,
  Room,
  RoomCategory,
  SlotRequest,
  User,
} from '../types/domain';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    throw new Error(text || `HTTP ${res.status}`);
  }
  if (!res.ok) {
    throw new Error(
      typeof data.error === 'string'
        ? data.error
        : 'Terjadi kesalahan pada server.'
    );
  }
  return data as T;
}

export const api = {
  getUsers: () => requestJson<{ users: User[] }>('/api/auth'),
  loginOrRegister: (payload: { name: string; role?: string; pin?: string }) =>
    requestJson<{ user: User; isNew: boolean }>('/api/auth', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteUser: (actor_id: string, target_user_id: string) =>
    requestJson<{ ok: boolean }>('/api/auth', {
      method: 'DELETE',
      body: JSON.stringify({ actor_id, target_user_id }),
    }),

  getRooms: () =>
    requestJson<{ buildings: Building[]; rooms: Room[] }>('/api/rooms'),
  createRoom: (payload: {
    actor_id: string;
    building_id: string;
    floor: number;
    name: string;
    category: RoomCategory;
    capacity_ideal: number;
    capacity_max: number;
    facilities: string[];
  }) =>
    requestJson<{ room: Room }>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateRoom: (payload: {
    actor_id: string;
    id: string;
    name?: string;
    floor?: number;
    category?: RoomCategory;
    capacity_ideal?: number;
    capacity_max?: number;
    facilities?: string[];
    is_active?: boolean;
  }) =>
    requestJson<{ room: Room }>('/api/rooms', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getReservations: () =>
    requestJson<{
      reservations: Reservation[];
      history: ReservationHistory[];
    }>('/api/reservations'),
  createReservation: (payload: {
    room_id: string;
    user_id: string;
    attendee_tag: AttendeeTag;
    activity_type: ActivityType;
    title: string;
    dates: string[];
    start_hhmm: string;
    end_hhmm: string;
    pin?: string;
  }) =>
    requestJson<{ created: Reservation[] }>('/api/reservations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  editReservation: (payload: {
    id: string;
    user_id: string;
    pin?: string;
    title: string;
    attendee_tag: AttendeeTag;
    activity_type: ActivityType;
    date: string;
    start_hhmm: string;
    end_hhmm: string;
  }) =>
    requestJson<{ reservation: Reservation }>('/api/reservations', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'EDIT', ...payload }),
    }),
  cancelReservation: (payload: { id: string; user_id: string; pin?: string }) =>
    requestJson<{ reservation: Reservation }>('/api/reservations', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'CANCEL', ...payload }),
    }),
  cancelGroup: (payload: { group_id: string; user_id: string; pin?: string }) =>
    requestJson<{ ok: boolean }>('/api/reservations', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'CANCEL_GROUP', ...payload }),
    }),

  getSlotRequests: () =>
    requestJson<{ requests: SlotRequest[] }>('/api/requests'),
  createSlotRequest: (payload: {
    reservation_id: string;
    requester_id: string;
    proposed_booking: {
      title: string;
      activity_type: ActivityType;
      attendee_tag: AttendeeTag;
      date: string;
      start_hhmm: string;
      end_hhmm: string;
      pin?: string;
    };
  }) =>
    requestJson<{ request: SlotRequest }>('/api/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  markRequestsRead: (ids: string[]) =>
    requestJson<{ ok: boolean }>('/api/requests', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'MARK_READ', ids }),
    }),
  respondSlotRequest: (payload: {
    id: string;
    user_id: string;
    response: 'KEPT' | 'CANCELLED';
  }) =>
    requestJson<{ request: SlotRequest }>('/api/requests', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'RESPOND', ...payload }),
    }),
};

