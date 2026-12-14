import { createHash, randomUUID } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { INITIAL_BUILDINGS, INITIAL_ROOMS } from '../../src/data/rooms';
import type {
  Building,
  Reservation,
  ReservationHistory,
  Room,
  SlotRequest,
  User,
} from '../../src/types/domain';

export interface RoomsState {
  buildings: Building[];
  rooms: Room[];
}

interface MemoryEntry {
  value: unknown;
  etag: string;
}

const memoryStore = new Map<string, MemoryEntry>();

export function resetMemoryStoreForTests(): void {
  memoryStore.clear();
}

function isNetlifyBlobsAvailable(): boolean {
  if (
    (globalThis as { netlifyBlobsContext?: unknown }).netlifyBlobsContext ||
    process.env.NETLIFY_BLOBS_CONTEXT ||
    (process.env.SITE_ID && process.env.NETLIFY_AUTH_TOKEN)
  ) {
    return true;
  }
  return !process.env.VITEST;
}

async function readWithEtag<T>(key: string, defaultValue: T): Promise<{ data: T; etag: string | null }> {
  if (isNetlifyBlobsAvailable()) {
    const store = getStore('delta-room-resv');
    const res = await store.getWithMetadata(key, { type: 'json' });
    if (!res) {
      return { data: structuredClone(defaultValue), etag: null };
    }
    return { data: res.data as T, etag: res.etag ?? null };
  }

  const entry = memoryStore.get(key);
  if (!entry) {
    return { data: structuredClone(defaultValue), etag: null };
  }
  return { data: structuredClone(entry.value) as T, etag: entry.etag };
}

async function writeWithEtag<T>(
  key: string,
  value: T,
  expectedEtag: string | null
): Promise<{ modified: boolean }> {
  if (isNetlifyBlobsAvailable()) {
    const store = getStore('delta-room-resv');
    const res = await store.setJSON(
      key,
      value,
      expectedEtag ? { onlyIfMatch: expectedEtag } : { onlyIfNew: true }
    );
    return { modified: res.modified };
  }

  const current = memoryStore.get(key);
  if (expectedEtag === null) {
    if (current) return { modified: false };
  } else if (!current || current.etag !== expectedEtag) {
    return { modified: false };
  }

  memoryStore.set(key, {
    value: structuredClone(value),
    etag: randomUUID(),
  });
  return { modified: true };
}

export async function readCollection<T>(key: string, defaultValue: T): Promise<T> {
  const { data } = await readWithEtag(key, defaultValue);
  return data;
}

export class ConflictError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 409) {
    super(message);
    this.statusCode = statusCode;
  }
}

export async function updateCollectionWithLock<T, R>(
  key: string,
  defaultValue: T,
  updater: (current: T) => { next: T; result: R }
): Promise<R> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data, etag } = await readWithEtag(key, defaultValue);
    const { next, result } = updater(data);
    const { modified } = await writeWithEtag(key, next, etag);
    if (modified) {
      return result;
    }
  }
  throw new ConflictError('Terjadi bentrok penulisan bersamaan, silakan coba lagi.', 409);
}

export function getDefaultRoomsState(): RoomsState {
  return {
    buildings: structuredClone(INITIAL_BUILDINGS),
    rooms: structuredClone(INITIAL_ROOMS),
  };
}

export function hashPin(pin: string): string {
  return createHash('sha256').update(pin).digest('hex');
}

export function sanitizeReservation(r: Reservation): Reservation {
  const { edit_pin_hash: _omit, ...rest } = r;
  return {
    ...rest,
    has_pin: Boolean(r.edit_pin_hash || r.has_pin),
  };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function getUsers(): Promise<User[]> {
  return readCollection<User[]>('data/users', []);
}

export async function getReservations(): Promise<Reservation[]> {
  return readCollection<Reservation[]>('data/reservations', []);
}

export async function getSlotRequests(): Promise<SlotRequest[]> {
  return readCollection<SlotRequest[]>('data/slot_requests', []);
}

export async function getHistory(): Promise<ReservationHistory[]> {
  return readCollection<ReservationHistory[]>('data/history', []);
}

