import { useState } from 'react';
import { Clock, Edit3, Lock, MessageSquarePlus, Trash2, X } from 'lucide-react';
import { formatWibDate, formatWibTime, isAdminOrSuperadmin } from '../lib/reservationRules';
import type { Reservation, Room, User } from '../types/domain';

interface BookingDetailModalProps {
  reservation: Reservation;
  room?: Room;
  currentUser: User;
  onClose: () => void;
  onEdit: (reservation: Reservation) => void;
  onCancel: (id: string, pin?: string) => Promise<void>;
  onCancelGroup: (groupId: string, pin?: string) => Promise<void>;
  onRequestSlot: (reservationId: string) => Promise<void>;
}

export function BookingDetailModal({
  reservation,
  room,
  currentUser,
  onClose,
  onEdit,
  onCancel,
  onCancelGroup,
  onRequestSlot,
}: BookingDetailModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isPrivileged = isAdminOrSuperadmin(currentUser.role);
  const isOwner = reservation.booker_id === currentUser.id;
  const canManage = isOwner || isPrivileged;

  async function handleCancel(wholeGroup: boolean) {
    setError(null);
    setLoading(true);
    try {
      if (wholeGroup && reservation.group_id) {
        await onCancelGroup(reservation.group_id, pin || undefined);
      } else {
        await onCancel(reservation.id, pin || undefined);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membatalkan.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRequest() {
    setError(null);
    setLoading(true);
    try {
      await onRequestSlot(reservation.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim permintaan.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mb-1 ${
                reservation.activity_type === 'TRAINING'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-indigo-100 text-indigo-800'
              }`}
            >
              {reservation.activity_type === 'TRAINING' ? 'Training' : 'Meeting'}
            </span>
            <h2 className="text-base font-bold text-slate-900">
              {reservation.title}
            </h2>
            <p className="text-xs text-slate-500">
              {room?.name ?? reservation.room_id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-slate-50 rounded-xl p-3 space-y-1.5 text-xs text-slate-700 border border-slate-200">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-500" />
            <span>
              <strong>{formatWibDate(reservation.start_time)}</strong> •{' '}
              {formatWibTime(reservation.start_time)}–
              {formatWibTime(reservation.end_time)} WIB
            </span>
          </div>
          <div>
            Pemesan: <strong>{reservation.booker_name}</strong> (
            {reservation.booker_role})
          </div>
          <div>
            Tag Peserta: <strong>{reservation.attendee_tag}</strong>
          </div>
          {reservation.is_outside_hours && (
            <div className="text-amber-700 font-semibold">
              Ditandai: Di Luar Jam Kerja
            </div>
          )}
          {reservation.has_pin && (
            <div className="inline-flex items-center gap-1 text-slate-500">
              <Lock className="w-3.5 h-3.5" /> Diproteksi PIN 4 digit
            </div>
          )}
        </div>

        {canManage && reservation.has_pin && !isPrivileged && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Masukkan PIN untuk Batalkan
            </label>
            <input
              type="password"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder="4 digit PIN"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>
        )}

        {error && (
          <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          {!isOwner && (
            <button
              type="button"
              disabled={loading}
              onClick={handleRequest}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
            >
              <MessageSquarePlus className="w-4 h-4" />
              Minta Slot Ini
            </button>
          )}

          {canManage && (
            <>
              <button
                type="button"
                onClick={() => onEdit(reservation)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Ubah
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleCancel(false)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Batalkan
              </button>
              {reservation.group_id && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleCancel(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-800 hover:bg-rose-900 text-white text-xs font-semibold"
                >
                  Batalkan Semua Hari
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

