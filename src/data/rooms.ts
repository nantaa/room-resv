import type { Building, Room, RoomCategory } from '../types/domain';

export const CATEGORY_LABELS: Record<RoomCategory, string> = {
  MEETING: 'Ruang Rapat',
  CLASSROOM: 'Ruang Kelas',
};

export const STANDARD_ROLES = [
  'PIC',
  'Marketing',
  'Finance',
  'Multimedia',
  'Management',
  'Admin',
  'DNP',
  'BSI',
] as const;

export const ATTENDEE_TAGS = [
  'PIC',
  'Marketing',
  'Finance',
  'Multimedia',
  'Management',
  'Admin',
  'DNP',
  'BSI',
  'Guest',
] as const;

export const INITIAL_BUILDINGS: Building[] = [
  { id: 'bld-a45', code: 'A-45', name: 'Gedung A-45' },
  { id: 'bld-h20', code: 'H-20/21', name: 'Gedung H-20 / H-21' },
];

export const INITIAL_ROOMS: Room[] = [
  {
    id: 'room-a45-1',
    building_id: 'bld-a45',
    floor: 1,
    name: 'Ruang Rapat LSP/HIPKI',
    category: 'MEETING',
    capacity_ideal: 8,
    capacity_max: 10,
    facilities: ['TV', 'AC'],
    is_active: true,
  },
  {
    id: 'room-a45-3',
    building_id: 'bld-a45',
    floor: 3,
    name: 'Ruang Kelas A-45 (Lt. 3)',
    category: 'CLASSROOM',
    capacity_ideal: 15,
    capacity_max: 20,
    facilities: ['Projector', 'Mic-Speaker', 'AC'],
    is_active: true,
  },
  {
    id: 'room-h20-1',
    building_id: 'bld-h20',
    floor: 1,
    name: 'Ruang Rapat Aquarium',
    category: 'MEETING',
    capacity_ideal: 7,
    capacity_max: 10,
    facilities: ['TV', 'AC'],
    is_active: true,
  },
  {
    id: 'room-h20-2',
    building_id: 'bld-h20',
    floor: 2,
    name: 'Ruang Rapat BSI',
    category: 'MEETING',
    capacity_ideal: 5,
    capacity_max: 10,
    facilities: ['TV', 'AC'],
    is_active: true,
  },
  {
    id: 'room-h20-3a',
    building_id: 'bld-h20',
    floor: 3,
    name: 'Ruang Kelas H-20/21 A (Lt. 3)',
    category: 'CLASSROOM',
    capacity_ideal: 15,
    capacity_max: 20,
    facilities: ['Projector', 'Mic-Speaker', 'AC'],
    is_active: true,
  },
  {
    id: 'room-h20-3b',
    building_id: 'bld-h20',
    floor: 3,
    name: 'Ruang Kelas H-20/21 B (Lt. 3)',
    category: 'CLASSROOM',
    capacity_ideal: 15,
    capacity_max: 20,
    facilities: ['Projector', 'Mic-Speaker', 'AC'],
    is_active: true,
  },
];

