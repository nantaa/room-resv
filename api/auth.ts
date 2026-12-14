import { randomUUID } from 'node:crypto';
import type { User } from '../src/types/domain';
import {
  ConflictError,
  getUsers,
  jsonResponse,
  updateCollectionWithLock,
} from './_store.js';

export async function handleAuthRequest(req: Request): Promise<Response> {
  try {
  if (req.method === 'GET') {
    const users = await getUsers();
    return jsonResponse({ users });
  }

  if (req.method === 'POST') {
    const body = (await req.json()) as {
      name?: string;
      role?: string;
      pin?: string;
    };
    const name = body.name?.trim();
    const role = body.role?.trim();

    if (!name) {
      return jsonResponse({ error: 'Nama lengkap wajib diisi.' }, 400);
    }

    const existingUsers = await getUsers();
    const matched = existingUsers.find((u) => u.name === name);

    if (matched) {
      if (matched.role === 'Superadmin') {
        const expectedPin = process.env.SUPERADMIN_PIN;
        if (!expectedPin) {
          return jsonResponse(
            { error: 'SUPERADMIN_PIN belum dikonfigurasi di server.' },
            503
          );
        }
        if (body.pin !== expectedPin) {
          return jsonResponse({ error: 'PIN Superadmin salah.' }, 403);
        }
      }
      return jsonResponse({ user: matched, isNew: false });
    }

    if (!role) {
      return jsonResponse(
        { error: 'Pengguna baru wajib memilih atau menulis peran.' },
        400
      );
    }

    if (role === 'Superadmin') {
      const expectedPin = process.env.SUPERADMIN_PIN;
      if (!expectedPin) {
        return jsonResponse(
          { error: 'SUPERADMIN_PIN belum dikonfigurasi di server.' },
          503
        );
      }
      if (body.pin !== expectedPin) {
        return jsonResponse({ error: 'PIN Superadmin salah.' }, 403);
      }
    }

    try {
      const created = await updateCollectionWithLock<User[], User>(
        'data/users',
        [],
        (users) => {
          const again = users.find((u) => u.name === name);
          if (again) {
            return { next: users, result: again };
          }
          const newUser: User = {
            id: `usr-${randomUUID().slice(0, 8)}`,
            name,
            role,
            created_at: new Date().toISOString(),
          };
          return { next: [...users, newUser], result: newUser };
        }
      );
      return jsonResponse({ user: created, isNew: true });
    } catch (err) {
      if (err instanceof ConflictError) {
        return jsonResponse({ error: err.message }, err.statusCode);
      }
      throw err;
    }
  }

  if (req.method === 'DELETE') {
    const body = (await req.json()) as {
      target_user_id?: string;
      actor_id?: string;
    };
    const users = await getUsers();
    const actor = users.find((u) => u.id === body.actor_id);
    if (!actor || actor.role !== 'Superadmin') {
      return jsonResponse(
        { error: 'Hanya Superadmin yang dapat menghapus pengguna.' },
        403
      );
    }
    if (!body.target_user_id) {
      return jsonResponse({ error: 'target_user_id wajib diisi.' }, 400);
    }

    await updateCollectionWithLock<User[], void>('data/users', [], (list) => ({
      next: list.filter((u) => u.id !== body.target_user_id),
      result: undefined,
    }));
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: 'Method tidak didukung.' }, 405);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Internal server error' },
      500
    );
  }
}

export const GET = handleAuthRequest;
export const POST = handleAuthRequest;
export const DELETE = handleAuthRequest;

