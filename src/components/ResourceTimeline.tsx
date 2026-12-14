import { ChevronLeft, ChevronRight, Calendar, Clock } from 'lucide-react';
import { CATEGORY_LABELS } from '../data/rooms';
import { formatWibDate, formatWibTime } from '../lib/reservationRules';
import type { Building, Reservation, Room, RoomCategory } from '../types/domain';

export type TimelineCategoryFilter = 'ALL' | RoomCategory;
export type TimelineViewMode = 'DAY' | 'WEEK';

interface ResourceTimelineProps {
  buildings: Building[];
  rooms: Room[];
  reservations: Reservation[];
  selectedDate: string;
  onDateChange: (date: string) => void;
  viewMode: TimelineViewMode;
  onViewModeChange: (mode: TimelineViewMode) => void;
  categoryFilter: TimelineCategoryFilter;
  onCategoryFilterChange: (filter: TimelineCategoryFilter) => void;
  onSelectEmptySlot: (room: Room, date: string, startHHMM: string) => void;
  onSelectReservation: (reservation: Reservation) => void;
}

const HOURS = Array.from({ length: 14 }, (_, i) => i + 7); // 07:00 .. 20:00

function shiftDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getWeekDates(anchorDate: string): string[] {
  const [y, m, d] = anchorDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Sun
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(Date.UTC(y, m - 1, d + diffToMon));
  return Array.from({ length: 7 }, (_, i) => {
    const cur = new Date(mon.getTime() + i * 86400000);
    return cur.toISOString().slice(0, 10);
  });
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function ResourceTimeline({
  buildings,
  rooms,
  reservations,
  selectedDate,
  onDateChange,
  viewMode,
  onViewModeChange,
  categoryFilter,
  onCategoryFilterChange,
  onSelectEmptySlot,
  onSelectReservation,
}: ResourceTimelineProps) {
  const activeRooms = rooms.filter((r) => r.is_active);
  const filteredRooms =
    categoryFilter === 'ALL'
      ? activeRooms
      : activeRooms.filter((r) => r.category === categoryFilter);

  const meetingCount = activeRooms.filter((r) => r.category === 'MEETING').length;
  const classroomCount = activeRooms.filter((r) => r.category === 'CLASSROOM').length;
  const activeReservations = reservations.filter((r) => r.status === 'ACTIVE');
  const weekDates = getWeekDates(selectedDate);

  const getBuildingCode = (bldId: string) =>
    buildings.find((b) => b.id === bldId)?.code ?? '';

  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onCategoryFilterChange('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              categoryFilter === 'ALL'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Semua ({activeRooms.length})
          </button>
          <button
            type="button"
            onClick={() => onCategoryFilterChange('MEETING')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              categoryFilter === 'MEETING'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Ruang Rapat ({meetingCount})
          </button>
          <button
            type="button"
            onClick={() => onCategoryFilterChange('CLASSROOM')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              categoryFilter === 'CLASSROOM'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Ruang Kelas ({classroomCount})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => onViewModeChange('DAY')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                viewMode === 'DAY'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              Harian
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('WEEK')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                viewMode === 'WEEK'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              Mingguan
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                onDateChange(shiftDate(selectedDate, viewMode === 'WEEK' ? -7 : -1))
              }
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100"
              aria-label="Sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && onDateChange(e.target.value)}
              className="px-2.5 py-1 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
            />
            <button
              type="button"
              onClick={() =>
                onDateChange(shiftDate(selectedDate, viewMode === 'WEEK' ? 7 : 1))
              }
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100"
              aria-label="Berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-indigo-500 inline-block" /> Meeting
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-emerald-500 inline-block" /> Training
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded border border-amber-400 outside-hours-bg inline-block" />{' '}
          Di Luar Jam Kerja (Sen–Jum 08:00–17:00 WIB)
        </span>
      </div>

      {/* Desktop Timeline */}
      {viewMode === 'DAY' ? (
        <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
          <div className="min-w-[980px]">
            {/* Hour Header */}
            <div className="grid grid-cols-[240px_1fr] bg-slate-50 border-b border-slate-200">
              <div className="px-3 py-2 text-xs font-bold text-slate-600 border-r border-slate-200">
                Ruangan
              </div>
              <div className="grid grid-cols-[repeat(14,minmax(0,1fr))]">
                {HOURS.map((h) => {
                  const isOutside = h < 8 || h >= 17;
                  return (
                    <div
                      key={h}
                      className={`py-2 text-center text-[11px] font-semibold border-r border-slate-200 last:border-r-0 ${
                        isOutside
                          ? 'text-amber-700 outside-hours-bg'
                          : 'text-slate-600'
                      }`}
                    >
                      {String(h).padStart(2, '0')}:00
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Room Rows */}
            {filteredRooms.map((room) => {
              const dayBookings = activeReservations.filter(
                (r) =>
                  r.room_id === room.id && formatWibDate(r.start_time) === selectedDate
              );

              return (
                <div
                  key={room.id}
                  className="grid grid-cols-[240px_1fr] border-b border-slate-200 last:border-b-0 min-h-[64px]"
                >
                  <div className="px-3 py-2 border-r border-slate-200 flex flex-col justify-center bg-white">
                    <div className="text-xs font-bold text-slate-900">
                      {room.name}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {getBuildingCode(room.building_id)} • Lt. {room.floor} •{' '}
                      {CATEGORY_LABELS[room.category]}
                    </div>
                  </div>

                  <div className="relative grid grid-cols-[repeat(14,minmax(0,1fr))]">
                    {HOURS.map((h) => {
                      const hhmm = `${String(h).padStart(2, '0')}:00`;
                      const isOutside = h < 8 || h >= 17;
                      return (
                        <button
                          key={h}
                          type="button"
                          onClick={() => onSelectEmptySlot(room, selectedDate, hhmm)}
                          className={`border-r border-slate-100 last:border-r-0 hover:bg-indigo-50/60 transition ${
                            isOutside ? 'outside-hours-bg' : ''
                          }`}
                          title={`Pesan ${room.name} mulai ${hhmm}`}
                        />
                      );
                    })}

                    {/* Booked Blocks */}
                    {dayBookings.map((b) => {
                      const startMin = Math.max(
                        7 * 60,
                        timeToMinutes(formatWibTime(b.start_time))
                      );
                      const endMin = Math.min(
                        21 * 60,
                        timeToMinutes(formatWibTime(b.end_time))
                      );
                      const totalSpan = 14 * 60;
                      const leftPct = ((startMin - 7 * 60) / totalSpan) * 100;
                      const widthPct = Math.max(
                        4,
                        ((endMin - startMin) / totalSpan) * 100
                      );

                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => onSelectReservation(b)}
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                          className={`absolute top-1.5 bottom-1.5 rounded-lg px-2 py-1 text-left text-white shadow-sm overflow-hidden transition hover:brightness-110 ${
                            b.activity_type === 'TRAINING'
                              ? 'bg-emerald-600'
                              : 'bg-indigo-600'
                          } ${b.is_outside_hours ? 'ring-2 ring-amber-400' : ''}`}
                        >
                          <div className="text-[11px] font-bold truncate">
                            {b.booker_name} • {b.booker_role}
                          </div>
                          <div className="text-[10px] opacity-90 truncate">
                            {b.title} ({formatWibTime(b.start_time)}–
                            {formatWibTime(b.end_time)})
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Desktop Week Grid */
        <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
          <div className="min-w-[980px]">
            <div className="grid grid-cols-[220px_repeat(7,1fr)] bg-slate-50 border-b border-slate-200">
              <div className="px-3 py-2 text-xs font-bold text-slate-600 border-r border-slate-200">
                Ruangan
              </div>
              {weekDates.map((d) => (
                <div
                  key={d}
                  className={`px-2 py-2 text-center text-xs font-semibold border-r border-slate-200 last:border-r-0 ${
                    d === selectedDate ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600'
                  }`}
                >
                  {d}
                </div>
              ))}
            </div>

            {filteredRooms.map((room) => (
              <div
                key={room.id}
                className="grid grid-cols-[220px_repeat(7,1fr)] border-b border-slate-200 last:border-b-0 min-h-[76px]"
              >
                <div className="px-3 py-2 border-r border-slate-200 flex flex-col justify-center">
                  <div className="text-xs font-bold text-slate-900">{room.name}</div>
                  <div className="text-[10px] text-slate-500">
                    {CATEGORY_LABELS[room.category]}
                  </div>
                </div>
                {weekDates.map((d) => {
                  const items = activeReservations
                    .filter(
                      (r) => r.room_id === room.id && formatWibDate(r.start_time) === d
                    )
                    .sort((a, b) => a.start_time.localeCompare(b.start_time));

                  return (
                    <div
                      key={d}
                      className="p-1.5 border-r border-slate-100 last:border-r-0 space-y-1"
                    >
                      {items.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => onSelectReservation(b)}
                          className={`w-full text-left px-2 py-1 rounded-md text-[10px] font-semibold text-white truncate ${
                            b.activity_type === 'TRAINING'
                              ? 'bg-emerald-600'
                              : 'bg-indigo-600'
                          }`}
                        >
                          {formatWibTime(b.start_time)} {b.booker_name}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => onSelectEmptySlot(room, d, '09:00')}
                        className="w-full text-[10px] text-slate-400 hover:text-indigo-600 py-0.5 text-center rounded hover:bg-indigo-50"
                      >
                        + Slot
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mobile Responsive View */}
      <div className="md:hidden space-y-3">
        {filteredRooms.map((room) => {
          const items = activeReservations
            .filter(
              (r) =>
                r.room_id === room.id &&
                (viewMode === 'DAY'
                  ? formatWibDate(r.start_time) === selectedDate
                  : weekDates.includes(formatWibDate(r.start_time)))
            )
            .sort((a, b) => a.start_time.localeCompare(b.start_time));

          return (
            <div
              key={room.id}
              className="rounded-xl border border-slate-200 p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-900">{room.name}</div>
                  <div className="text-[10px] text-slate-500">
                    {getBuildingCode(room.building_id)} • Lt. {room.floor} •{' '}
                    {CATEGORY_LABELS[room.category]}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectEmptySlot(room, selectedDate, '09:00')}
                  className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold"
                >
                  + Pesan
                </button>
              </div>

              {items.length === 0 ? (
                <p className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Belum ada jadwal pada{' '}
                  {viewMode === 'DAY' ? selectedDate : 'minggu ini'}.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {items.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onSelectReservation(b)}
                      className={`w-full text-left p-2 rounded-lg text-white flex items-center justify-between gap-2 ${
                        b.activity_type === 'TRAINING'
                          ? 'bg-emerald-600'
                          : 'bg-indigo-600'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">
                          {b.booker_name} • {b.booker_role}
                        </div>
                        <div className="text-[11px] opacity-90 truncate">
                          {b.title}
                        </div>
                      </div>
                      <span className="shrink-0 text-[10px] font-semibold inline-flex items-center gap-1 bg-black/15 px-2 py-0.5 rounded">
                        <Clock className="w-3 h-3" />
                        {formatWibTime(b.start_time)}–{formatWibTime(b.end_time)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

