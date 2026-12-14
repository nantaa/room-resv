import { useState, type FormEvent } from 'react';
import { AlertTriangle, CalendarRange, X } from 'lucide-react';
import { ATTENDEE_TAGS } from '../data/rooms';
import {
  canAssignAttendeeTag,
  expandMultiDayDates,
  formatWibDate,
  formatWibTime,
  isOutsideWorkingHours,
} from '../lib/reservationRules';
import type {
  ActivityType,
  AttendeeTag,
  Reservation,
  Room,
  User,
} from '../types/domain';

interface BookingModalProps {
  currentUser: User;
  rooms: Room[];
  initialRoomId?: string;
  initialDate: string;
  initialStartHHMM?: string;
  editingReservation?: Reservation | null;
  onClose: () => void;
  onSave: (payload: {
    editingId?: string;
    room_id: string;
    attendee_tag: AttendeeTag;
    activity_type: ActivityType;
    title: string;
    dates: string[];
    start_hhmm: string;
    end_hhmm: string;
    pin?: string;
  }) => Promise<void>;
}

function addOneHour(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const nextH = Math.min(23, h + 1);
  return `${String(nextH).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function BookingModal({
  currentUser,
  rooms,
  initialRoomId,
  initialDate,
  initialStartHHMM = '09:00',
  editingReservation,
  onClose,
  onSave,
}: BookingModalProps) {
  const activeRooms = rooms.filter((r) => r.is_active);
  const isEditing = Boolean(editingReservation);

  const [roomId, setRoomId] = useState(
    editingReservation?.room_id ?? initialRoomId ?? activeRooms[0]?.id ?? ''
  );
  const [startDate, setStartDate] = useState(
    editingReservation ? formatWibDate(editingReservation.start_time) : initialDate
  );
  const [isMultiDay, setIsMultiDay] = useState(false);
  const [endDate, setEndDate] = useState(initialDate);
  const [startHHMM, setStartHHMM] = useState(
    editingReservation ? formatWibTime(editingReservation.start_time) : initialStartHHMM
  );
  const [endHHMM, setEndHHMM] = useState(
    editingReservation
      ? formatWibTime(editingReservation.end_time)
      : addOneHour(initialStartHHMM)
  );
  const [activityType, setActivityType] = useState<ActivityType>(
    editingReservation?.activity_type ?? 'MEETING'
  );
  const defaultTag = ATTENDEE_TAGS.includes(currentUser.role as (typeof ATTENDEE_TAGS)[number])
    ? currentUser.role
    : 'PIC';
  const [tagChoice, setTagChoice] = useState<string>(
    editingReservation?.attendee_tag ?? defaultTag
  );
  const [customTag, setCustomTag] = useState('');
  const [title, setTitle] = useState(editingReservation?.title ?? '');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const outsideHours = isOutsideWorkingHours(startDate, startHHMM, endHHMM);
  const effectiveTag = tagChoice === 'OTHER' ? customTag.trim() : tagChoice;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Judul atau tujuan kegiatan wajib diisi.');
      return;
    }
    if (startHHMM >= endHHMM) {
      setError('Jam selesai harus lebih besar dari jam mulai.');
      return;
    }
    if (!effectiveTag) {
      setError('Tag peserta wajib diisi.');
      return;
    }
    if (pin && !/^\d{4}$/.test(pin)) {
      setError('PIN opsional harus berupa 4 digit angka.');
      return;
    }

    const dates =
      !isEditing && isMultiDay
        ? expandMultiDayDates(startDate, endDate >= startDate ? endDate : startDate)
        : [startDate];

    setSubmitting(true);
    try {
      await onSave({
        editingId: editingReservation?.id,
        room_id: roomId,
        attendee_tag: effectiveTag,
        activity_type: activityType,
        title: title.trim(),
        dates,
        start_hhmm: startHHMM,
        end_hhmm: endHHMM,
        pin: pin || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan reservasi.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg p-6 my-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isEditing ? 'Ubah Reservasi' : 'Pesan Ruangan Baru'}
            </h2>
            <p className="text-xs text-slate-500">
              Pemesan: <strong>{currentUser.name}</strong> ({currentUser.role})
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

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ruangan
            </label>
            <select
              value={roomId}
              disabled={isEditing}
              onChange={(e) => setRoomId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white disabled:bg-slate-100"
            >
              {activeRooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} (Kap. {r.capacity_ideal}–{r.capacity_max})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isMultiDay && !isEditing ? 'Tanggal Mulai' : 'Tanggal'}
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>

            {!isEditing && (
              <div className="flex flex-col justify-end">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pb-2">
                  <input
                    type="checkbox"
                    checked={isMultiDay}
                    onChange={(e) => setIsMultiDay(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  <CalendarRange className="w-4 h-4 text-indigo-600" />
                  Reservasi Multi-Hari
                </label>
              </div>
            )}
          </div>

          {!isEditing && isMultiDay && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal Selesai (dipecah per hari)
              </label>
              <input
                type="date"
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jam Mulai (WIB)
              </label>
              <input
                type="time"
                value={startHHMM}
                onChange={(e) => setStartHHMM(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jam Selesai (WIB)
              </label>
              <input
                type="time"
                value={endHHMM}
                onChange={(e) => setEndHHMM(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </div>
          </div>

          {outsideHours && (
            <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Jadwal ini di luar jam kerja (Sen–Jum 08:00–17:00 WIB) dan akan
                ditandai <strong>Di Luar Jam Kerja</strong>.
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jenis Kegiatan
              </label>
              <select
                value={activityType}
                onChange={(e) => setActivityType(e.target.value as ActivityType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
              >
                <option value="MEETING">Meeting</option>
                <option value="TRAINING">Training</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tag Peserta
              </label>
              <select
                value={tagChoice}
                onChange={(e) => setTagChoice(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
              >
                {ATTENDEE_TAGS.map((tag) => {
                  const allowed = canAssignAttendeeTag(currentUser.role, tag);
                  return (
                    <option key={tag} value={tag} disabled={!allowed}>
                      {tag} {!allowed ? '(Khusus Admin)' : ''}
                    </option>
                  );
                })}
                <option value="OTHER">Lainnya (Tulis Sendiri)</option>
              </select>
            </div>
          </div>

          {tagChoice === 'OTHER' && (
            <input
              type="text"
              value={customTag}
              onChange={(e) => setCustomTag(e.target.value)}
              placeholder="Tulis tag peserta..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Judul / Keperluan
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Rapat Evaluasi Q4"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isEditing
                ? 'PIN Reservasi (isi jika jadwal diproteksi PIN)'
                : 'PIN Edit/Batal 4 Digit (Opsional)'}
            </label>
            <input
              type="password"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder="Contoh: 1234"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
            />
          </div>

          {error && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-xl"
            >
              {submitting
                ? 'Menyimpan...'
                : isEditing
                ? 'Simpan Perubahan'
                : 'Konfirmasi Reservasi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

