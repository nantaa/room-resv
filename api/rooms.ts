import { randomUUID } from 'node:crypto';
import type { Room, RoomCategory } from '../src/types/domain';
import {
  getDefaultRoomsState,
  getUsers,
  jsonResponse,
  readCollection,
  type RoomsState,
  updateCollectionWithLock,
} from './_store.js';

export async function handleRoomsRequest(req: Request): Promise<Response> {
  try {
  if (req.method === 'GET') {
    const state = await readCollection<RoomsState>(
      'master/rooms',
      getDefaultRoomsState()
    );
    return jsonResponse(state);
  }

  if (req.method === 'POST' || req.method === 'PATCH') {
    const body = (await req.json()) as {
      actor_id?: string;
      id?: string;
      building_id?: string;
      floor?: number;
      name?: string;
      category?: RoomCategory;
      capacity_ideal?: number;
      capacity_max?: number;
      facilities?: string[];
      is_active?: boolean;
    };

    const users = await getUsers();
    const actor = users.find((u) => u.id === body.actor_id);
    if (!actor || actor.role !== 'Superadmin') {
      return jsonResponse(
        { error: 'Hanya Superadmin yang dapat mengelola daftar ruangan.' },
        403
      );
    }

    if (req.method === 'POST') {
      if (!body.name?.trim() || !body.building_id || !body.category) {
        return jsonResponse({ error: 'Data ruangan tidak lengkap.' }, 400);
      }
      const created = await updateCollectionWithLock<RoomsState, Room>(
        'master/rooms',
        getDefaultRoomsState(),
        (state) => {
          const room: Room = {
            id: `room-${randomUUID().slice(0, 8)}`,
            building_id: body.building_id!,
            floor: Number(body.floor ?? 1),
            name: body.name!.trim(),
            category: body.category!,
            capacity_ideal: Number(body.capacity_ideal ?? 6),
            capacity_max: Number(body.capacity_max ?? 10),
            facilities: body.facilities ?? ['AC'],
            is_active: true,
          };
          return {
            next: { ...state, rooms: [...state.rooms, room] },
            result: room,
          };
        }
      );
      return jsonResponse({ room: created }, 201);
    }

    if (!body.id) {
      return jsonResponse({ error: 'id ruangan wajib diisi.' }, 400);
    }

    const updated = await updateCollectionWithLock<RoomsState, Room | null>(
      'master/rooms',
      getDefaultRoomsState(),
      (state) => {
        const idx = state.rooms.findIndex((r) => r.id === body.id);
        if (idx === -1) return { next: state, result: null };
        const current = state.rooms[idx];
        const nextRoom: Room = {
          ...current,
          name: body.name?.trim() || current.name,
          floor: body.floor !== undefined ? Number(body.floor) : current.floor,
          category: body.category ?? current.category,
          capacity_ideal:
            body.capacity_ideal !== undefined
              ? Number(body.capacity_ideal)
              : current.capacity_ideal,
          capacity_max:
            body.capacity_max !== undefined
              ? Number(body.capacity_max)
              : current.capacity_max,
          facilities: body.facilities ?? current.facilities,
          is_active:
            body.is_active !== undefined ? body.is_active : current.is_active,
        };
        const rooms = [...state.rooms];
        rooms[idx] = nextRoom;
        return { next: { ...state, rooms }, result: nextRoom };
      }
    );

    if (!updated) {
      return jsonResponse({ error: 'Ruangan tidak ditemukan.' }, 404);
    }
    return jsonResponse({ room: updated });
  }

  return jsonResponse({ error: 'Method tidak didukung.' }, 405);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      500
    );
  }
}

export const GET = handleRoomsRequest;
export const POST = handleRoomsRequest;
export const PATCH = handleRoomsRequest;

