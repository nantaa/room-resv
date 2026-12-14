import { Building2, Clock, Monitor, Mic, Projector, Tv, Users, Wind } from 'lucide-react';
import { CATEGORY_LABELS } from '../data/rooms';
import { formatWibDate, formatWibTime } from '../lib/reservationRules';
import type { Building, Reservation, Room } from '../types/domain';

interface BuildingCardsProps {
  buildings: Building[];
  rooms: Room[];
  reservations: Reservation[];
  selectedDate: string;
  onQuickBook: (room: Room) => void;
}

function FacilityIcon({ name }: { name: string }) {
  const lower = name.toLowerCase();
  if (lower.includes('tv')) return <Tv className="w-3.5 h-3.5" />;
  if (lower.includes('projector')) return <Projector className="w-3.5 h-3.5" />;
  if (lower.includes('mic')) return <Mic className="w-3.5 h-3.5" />;
  if (lower.includes('ac')) return <Wind className="w-3.5 h-3.5" />;
  return <Monitor className="w-3.5 h-3.5" />;
}

function getRoomLiveStatus(
  roomId: string,
  reservations: Reservation[],
  selectedDate: string
): {
  label: 'Tersedia' | 'Sedang Dipakai' | 'Mendatang';
  badgeClass: string;
  timerText: string;
} {
  const now = Date.now();
  const activeForRoom = reservations
    .filter((r) => r.room_id === roomId && r.status === 'ACTIVE')
    .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());

  const current = activeForRoom.find(
    (r) => new Date(r.start_time).getTime() <= now && new Date(r.end_time).getTime() > now
  );
  if (current) {
    const minsLeft = Math.max(
      1,
      Math.round((new Date(current.end_time).getTime() - now) / 60000)
    );
    return {
      label: 'Sedang Dipakai',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      timerText: `Tersedia lagi dalam ${minsLeft} mnt (${formatWibTime(current.end_time)})`,
    };
  }

  const upcomingToday = activeForRoom.find(
    (r) =>
      formatWibDate(r.start_time) === selectedDate &&
      new Date(r.start_time).getTime() > now
  );
  if (upcomingToday) {
    return {
      label: 'Mendatang',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
      timerText: `Berikutnya pukul ${formatWibTime(upcomingToday.start_time)} WIB`,
    };
  }

  return {
    label: 'Tersedia',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    timerText: 'Kosong sepanjang hari',
  };
}

export function BuildingCards({
  buildings,
  rooms,
  reservations,
  selectedDate,
  onQuickBook,
}: BuildingCardsProps) {
  const activeRooms = rooms.filter((r) => r.is_active);

  return (
    <section className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {buildings.map((bld) => {
        const bRooms = activeRooms.filter((r) => r.building_id === bld.id);
        const floors = Array.from(new Set(bRooms.map((r) => r.floor))).sort(
          (a, b) => a - b
        );

        return (
          <div
            key={bld.id}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">{bld.name}</h2>
                  <p className="text-[11px] text-slate-500">
                    {bRooms.length} ruangan aktif
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                Kode: {bld.code}
              </span>
            </div>

            <div className="space-y-3">
              {floors.map((floor) => {
                const floorRooms = bRooms.filter((r) => r.floor === floor);
                return (
                  <div key={floor} className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Lantai {floor} (Lt. {floor})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {floorRooms.map((room) => {
                        const status = getRoomLiveStatus(
                          room.id,
                          reservations,
                          selectedDate
                        );
                        return (
                          <div
                            key={room.id}
                            className="rounded-xl border border-slate-200 p-3 hover:border-indigo-300 transition bg-slate-50/40 flex flex-col justify-between gap-2"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="text-xs font-bold text-slate-900 leading-snug">
                                  {room.name}
                                </h3>
                                <span
                                  className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${status.badgeClass}`}
                                >
                                  {status.label}
                                </span>
                              </div>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                                <span
                                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
                                    room.category === 'CLASSROOM'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-indigo-50 text-indigo-700'
                                  }`}
                                >
                                  {CATEGORY_LABELS[room.category]}
                                </span>
                                <span className="inline-flex items-center gap-1 text-slate-500">
                                  <Users className="w-3 h-3" />
                                  {room.capacity_ideal}–{room.capacity_max}
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                              {room.facilities.map((f) => (
                                <span
                                  key={f}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-slate-200"
                                >
                                  <FacilityIcon name={f} />
                                  {f}
                                </span>
                              ))}
                            </div>

                            <div className="flex items-center justify-between pt-1 border-t border-slate-200/70">
                              <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 truncate">
                                <Clock className="w-3 h-3 shrink-0" />
                                {status.timerText}
                              </span>
                              <button
                                type="button"
                                onClick={() => onQuickBook(room)}
                                className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 shrink-0 ml-2"
                              >
                                + Pesan
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
}

