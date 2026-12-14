import { useState, type FormEvent } from 'react';
import { Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { CATEGORY_LABELS } from '../data/rooms';
import type { Building, Room, RoomCategory, User } from '../types/domain';

interface SuperadminPanelProps {
  buildings: Building[];
  rooms: Room[];
  users: User[];
  currentUser: User;
  onToggleRoomActive: (room: Room) => Promise<void>;
  onCreateRoom: (payload: {
    building_id: string;
    floor: number;
    name: string;
    category: RoomCategory;
    capacity_ideal: number;
    capacity_max: number;
    facilities: string[];
  }) => Promise<void>;
  onDeleteUser: (userId: string) => Promise<void>;
}

export function SuperadminPanel({
  buildings,
  rooms,
  users,
  currentUser,
  onToggleRoomActive,
  onCreateRoom,
  onDeleteUser,
}: SuperadminPanelProps) {
  const [name, setName] = useState('');
  const [buildingId, setBuildingId] = useState(buildings[0]?.id ?? 'bld-a45');
  const [floor, setFloor] = useState(1);
  const [category, setCategory] = useState<RoomCategory>('MEETING');
  const [capIdeal, setCapIdeal] = useState(6);
  const [capMax, setCapMax] = useState(10);
  const [facilities, setFacilities] = useState('TV, AC');

  async function handleAddRoom(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await onCreateRoom({
      building_id: buildingId,
      floor,
      name: name.trim(),
      category,
      capacity_ideal: capIdeal,
      capacity_max: capMax,
      facilities: facilities
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setName('');
  }

  return (
    <section className="space-y-4">
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0" />
        <div className="text-xs text-amber-900">
          <strong>Panel Superadmin IT:</strong> Kelola daftar ruangan dan daftar
          pengguna terdaftar.
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Kelola Ruangan</h3>
          <div className="space-y-2">
            {rooms.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-900">{r.name}</div>
                  <div className="text-[11px] text-slate-500">
                    Lt. {r.floor} • {CATEGORY_LABELS[r.category]} • Kap.{' '}
                    {r.capacity_ideal}–{r.capacity_max}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleRoomActive(r)}
                  className={`px-2.5 py-1 rounded-lg font-semibold ${
                    r.is_active
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {r.is_active ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddRoom} className="pt-3 border-t border-slate-200 space-y-2">
            <div className="text-xs font-bold text-slate-700">Tambah Ruangan Baru</div>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama ruangan..."
              className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={buildingId}
                onChange={(e) => setBuildingId(e.target.value)}
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
              >
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={floor}
                onChange={(e) => setFloor(Number(e.target.value))}
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-xl"
                placeholder="Lantai"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as RoomCategory)}
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
              >
                <option value="MEETING">Ruang Rapat</option>
                <option value="CLASSROOM">Ruang Kelas</option>
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                min={1}
                value={capIdeal}
                onChange={(e) => setCapIdeal(Number(e.target.value))}
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-xl"
                placeholder="Ideal"
              />
              <input
                type="number"
                min={1}
                value={capMax}
                onChange={(e) => setCapMax(Number(e.target.value))}
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-xl"
                placeholder="Maks"
              />
              <input
                type="text"
                value={facilities}
                onChange={(e) => setFacilities(e.target.value)}
                className="px-2 py-1.5 text-xs border border-slate-300 rounded-xl"
                placeholder="TV, AC"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Ruangan
            </button>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            Pengguna Terdaftar ({users.length})
          </h3>
          <div className="space-y-2 max-h-[420px] overflow-y-auto">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 text-xs"
              >
                <div>
                  <span className="font-bold text-slate-900">{u.name}</span>{' '}
                  <span className="text-indigo-600 font-semibold">({u.role})</span>
                </div>
                {u.id !== currentUser.id && (
                  <button
                    type="button"
                    onClick={() => onDeleteUser(u.id)}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                    title="Hapus pengguna"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

