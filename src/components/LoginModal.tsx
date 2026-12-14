import { useState, type FormEvent } from 'react';
import { Lock, UserCheck } from 'lucide-react';
import { STANDARD_ROLES } from '../data/rooms';
import type { User } from '../types/domain';

interface LoginModalProps {
  existingUsers: User[];
  onLogin: (payload: {
    name: string;
    role?: string;
    pin?: string;
  }) => Promise<void>;
  onClose?: () => void;
}

export function LoginModal({ existingUsers, onLogin, onClose }: LoginModalProps) {
  const [name, setName] = useState('');
  const [roleChoice, setRoleChoice] = useState<string>('PIC');
  const [customRole, setCustomRole] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const trimmedName = name.trim();
  const matchedUser = existingUsers.find((u) => u.name === trimmedName);
  const suggestions = trimmedName
    ? existingUsers
        .filter((u) => u.name.toLowerCase().includes(trimmedName.toLowerCase()))
        .slice(0, 5)
    : [];

  const effectiveRole = matchedUser
    ? matchedUser.role
    : roleChoice === 'OTHER'
    ? customRole.trim()
    : roleChoice;

  const needsSuperadminPin = effectiveRole === 'Superadmin';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!trimmedName) {
      setError('Nama lengkap wajib diisi.');
      return;
    }
    if (!matchedUser && roleChoice === 'OTHER' && !customRole.trim()) {
      setError('Silakan tulis nama peran Anda.');
      return;
    }
    if (needsSuperadminPin && !pin.trim()) {
      setError('PIN Superadmin wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      await onLogin({
        name: trimmedName,
        role: matchedUser ? undefined : effectiveRole,
        pin: needsSuperadminPin ? pin.trim() : undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Masuk Sistem Reservasi
              </h2>
              <p className="text-xs text-slate-500">
                Gunakan nama lengkap (peka huruf besar/kecil)
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-xs text-slate-400 hover:text-slate-600 px-2 py-1"
            >
              Tutup
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Lengkap
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ketik nama lengkap Anda..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              autoFocus
            />
            {suggestions.length > 0 && !matchedUser && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {suggestions.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setName(u.name)}
                    className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-slate-200"
                  >
                    {u.name} • {u.role}
                  </button>
                ))}
              </div>
            )}
            {matchedUser && (
              <p className="mt-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                Pengguna terdaftar ditemukan: <strong>{matchedUser.name}</strong> (
                {matchedUser.role})
              </p>
            )}
          </div>

          {!matchedUser && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Pilih Peran (Role)
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {STANDARD_ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleChoice(r)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                      roleChoice === r
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {r}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setRoleChoice('OTHER')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    roleChoice === 'OTHER'
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Lainnya
                </button>
                <button
                  type="button"
                  onClick={() => setRoleChoice('Superadmin')}
                  className={`col-span-3 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition flex items-center justify-center gap-1.5 ${
                    roleChoice === 'Superadmin'
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  Superadmin
                </button>
              </div>

              {roleChoice === 'OTHER' && (
                <input
                  type="text"
                  value={customRole}
                  onChange={(e) => setCustomRole(e.target.value)}
                  placeholder="Tulis peran Anda sendiri..."
                  className="mt-2 w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              )}
            </div>
          )}

          {needsSuperadminPin && (
            <div>
              <label className="block text-xs font-semibold text-amber-800 mb-1">
                PIN Superadmin (Khusus IT)
              </label>
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Masukkan PIN Superadmin..."
                className="w-full px-3 py-2 text-sm border border-amber-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          )}

          {error && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold py-2.5 rounded-xl shadow-sm transition"
          >
            {submitting ? 'Memproses...' : 'Masuk & Lanjutkan'}
          </button>
        </form>
      </div>
    </div>
  );
}

