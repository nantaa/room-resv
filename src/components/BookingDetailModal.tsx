import { useState, type FormEvent } from 'react';
import { Clock, Edit3, Lock, MessageSquarePlus, Trash2, X } from 'lucide-react';
import { ATTENDEE_TAGS } from '../data/rooms';
import {
  canAssignAttendeeTag,
  formatWibDate,
  formatWibTime,
  isAdminOrSuperadmin,
} from '../lib/reservationRules';
import type {
  ActivityType,
  AttendeeTag,
  Reservation,
  Room,
  User,
} from '../types/domain';

interface BookingDetailModalProps {
  reservation: Reservation;
  room?: Room;
  currentUser: User;
  onClose: () => void;
  onEdit: (reservation: Reservation) => void;
  onCancel: (id: string, pin?: string) => Promise<void>;
  onCancelGroup: (groupId: string, pin?: string) => Promise<void>;
  onRequestSlot: (
    reservationId: string,
    proposed: {
      title: string;
      activity_type: ActivityType;
      attendee_tag: AttendeeTag;
      date: string;
      start_hhmm: string;
      end_hhmm: string;
      pin?: string;
    }
  ) => Promise<void>;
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

  const [requestMode, setRequestMode] = useState(false);
  const [reqTitle, setReqTitle] = useState('');
  const [reqActivity, setReqActivity] = useState<ActivityType>('MEETING');
  const defaultTag = ATTENDEE_TAGS.includes(
    currentUser.role as (typeof ATTENDEE_TAGS)[number]
  )
    ? currentUser.role
    : 'PIC';
  const [reqTagChoice, setReqTagChoice] = useState<string>(defaultTag);
  const [reqCustomTag, setReqCustomTag] = useState('');
  const [reqDate, setReqDate] = useState(formatWibDate(reservation.start_time));
  const [reqStart, setReqStart] = useState(formatWibTime(reservation.start_time));
  const [reqEnd, setReqEnd] = useState(formatWibTime(reservation.end_time));
  const [reqPin, setReqPin] = useState('');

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

  async function handleRequestSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const tag = reqTagChoice === 'OTHER' ? reqCustomTag.trim() : reqTagChoice;
    if (!reqTitle.trim()) {
      setError('Judul / keperluan jadwal Anda wajib diisi.');
      return;
    }
    if (!tag) {
      setError('Tag peserta wajib diisi.');
      return;
    }
    if (reqStart >= reqEnd) {
      setError('Jam selesai harus lebih besar dari jam mulai.');
      return;
    }
    if (reqPin && !/^\d{4}$/.test(reqPin)) {
      setError('PIN opsional harus 4 digit angka.');
      return;
    }

    setLoading(true);
    try {
      await onRequestSlot(reservation.id, {
        title: reqTitle.trim(),
        activity_type: reqActivity,
        attendee_tag: tag,
        date: reqDate,
        start_hhmm: reqStart,
        end_hhmm: reqEnd,
        pin: reqPin || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim permintaan.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4 my-8">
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

        {requestMode ? (
          <form
            onSubmit={handleRequestSubmit}
            className="space-y-3 border-t border-slate-200 pt-3"
          >
            <div className="text-xs font-bold text-slate-800">
              Isi Jadwal Pengambilalihan Anda
            </div>
            <p className="text-[11px] text-slate-500">
              Jika {reservation.booker_name} menyetujui, slot ini otomatis
              menjadi milik Anda sesuai jadwal berikut.
            </p>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Judul / Keperluan
              </label>
              <input
                type="text"
                value={reqTitle}
                onChange={(e) => setReqTitle(e.target.value)}
                placeholder="Contoh: Rapat Klien Urgent"
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={reqDate}
                  onChange={(e) => setReqDate(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Mulai
                </label>
                <input
                  type="time"
                  value={reqStart}
                  onChange={(e) => setReqStart(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Selesai
                </label>
                <input
                  type="time"
                  value={reqEnd}
                  onChange={(e) => setReqEnd(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Kegiatan
                </label>
                <select
                  value={reqActivity}
                  onChange={(e) =>
                    setReqActivity(e.target.value as ActivityType)
                  }
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
                >
                  <option value="MEETING">Meeting</option>
                  <option value="TRAINING">Training</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Tag Peserta
                </label>
                <select
                  value={reqTagChoice}
                  onChange={(e) => setReqTagChoice(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
                >
                  {ATTENDEE_TAGS.map((tag) => {
                    const allowed = canAssignAttendeeTag(currentUser.role, tag);
                    return (
                      <option key={tag} value={tag} disabled={!allowed}>
                        {tag} {!allowed ? '(Admin)' : ''}
                      </option>
                    );
                  })}
                  <option value="OTHER">Lainnya</option>
                </select>
              </div>
            </div>

            {reqTagChoice === 'OTHER' && (
              <input
                type="text"
                value={reqCustomTag}
                onChange={(e) => setReqCustomTag(e.target.value)}
                placeholder="Tulis tag peserta..."
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl"
              />
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                PIN Edit/Batal 4 Digit (Opsional)
              </label>
              <input
                type="password"
                maxLength={4}
                value={reqPin}
                onChange={(e) => setReqPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Contoh: 1234"
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl"
              />
            </div>

            {error && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRequestMode(false)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold"
              >
                Kembali
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
              >
                {loading ? 'Mengirim...' : 'Kirim Permintaan Ambil Alih'}
              </button>
            </div>
          </form>
        ) : (
          <>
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
                  onClick={() => setRequestMode(true)}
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
          </>
        )}
      </div>
    </div>
  );
}
