import { createHash, randomUUID } from 'node:crypto';
import { Redis } from '@upstash/redis';
import { INITIAL_BUILDINGS, INITIAL_ROOMS } from '../src/data/rooms.js';
import type {
  Building,
  Reservation,
  ReservationHistory,
  Room,
  SlotRequest,
  User,
} from '../src/types/domain';

export interface RoomsState {
  buildings: Building[];
  rooms: Room[];
}

interface VersionedEnvelope<T> {
  version: string | null;
  data: T;
}

const memoryStore = new Map<string, VersionedEnvelope<unknown>>();

export function resetMemoryStoreForTests(): void {
  memoryStore.clear();
}

function getRedisClient(): Redis | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

  if (url && token) {
    return new Redis({ url, token });
  }
  if (!process.env.VITEST) {
    throw new Error(
      'Upstash Redis belum dikonfigurasi. Tambahkan UPSTASH_REDIS_REST_URL dan UPSTASH_REDIS_REST_TOKEN (atau KV_REST_API_URL/TOKEN) di Vercel.'
    );
  }
  return null;
}

const CAS_LUA_SCRIPT = `
local current = redis.call("GET", KEYS[1])
if not current then
  if ARGV[1] == "__NULL__" then
    redis.call("SET", KEYS[1], ARGV[2])
    return 1
  end
  return 0
end
local decoded = cjson.decode(current)
if decoded.version == ARGV[1] then
  redis.call("SET", KEYS[1], ARGV[2])
  return 1
end
return 0
`;

async function readVersioned<T>(
  key: string,
  defaultValue: T
): Promise<VersionedEnvelope<T>> {
  const redis = getRedisClient();
  if (redis) {
    const raw = await redis.get<VersionedEnvelope<T>>(key);
    if (!raw) {
      return { version: null, data: structuredClone(defaultValue) };
    }
    return {
      version: raw.version ?? null,
      data: raw.data,
    };
  }

  const entry = memoryStore.get(key) as VersionedEnvelope<T> | undefined;
  if (!entry) {
    return { version: null, data: structuredClone(defaultValue) };
  }
  return {
    version: entry.version,
    data: structuredClone(entry.data),
  };
}

async function writeVersioned<T>(
  key: string,
  data: T,
  expectedVersion: string | null
): Promise<boolean> {
  const nextEnvelope: VersionedEnvelope<T> = {
    version: randomUUID(),
    data,
  };

  const redis = getRedisClient();
  if (redis) {
    const res = await redis.eval(
      CAS_LUA_SCRIPT,
      [key],
      [expectedVersion ?? '__NULL__', JSON.stringify(nextEnvelope)]
    );
    return Number(res) === 1;
  }

  const current = memoryStore.get(key);
  if (expectedVersion === null) {
    if (current) return false;
  } else if (!current || current.version !== expectedVersion) {
    return false;
  }

  memoryStore.set(key, {
    version: nextEnvelope.version,
    data: structuredClone(data),
  });
  return true;
}

export async function readCollection<T>(key: string, defaultValue: T): Promise<T> {
  const { data } = await readVersioned(key, defaultValue);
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
    const { data, version } = await readVersioned(key, defaultValue);
    const { next, result } = updater(data);
    const ok = await writeVersioned(key, next, version);
    if (ok) {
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

