import { useMemo, useState } from 'react';
import { Download, History } from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  formatWibDate,
  formatWibTime,
  getComputedStatus,
} from '../lib/reservationRules';
import type {
  Building,
  Reservation,
  ReservationHistory,
  Room,
} from '../types/domain';

interface ReservationLogViewProps {
  buildings: Building[];
  rooms: Room[];
  reservations: Reservation[];
  history: ReservationHistory[];
}

export function ReservationLogView({
  buildings,
  rooms,
  reservations,
  history,
}: ReservationLogViewProps) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [buildingFilter, setBuildingFilter] = useState('ALL');
  const [roomFilter, setRoomFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('');
  const [personFilter, setPersonFilter] = useState('');
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  const roomMap = useMemo(
    () => new Map(rooms.map((r) => [r.id, r])),
    [rooms]
  );
  const buildingMap = useMemo(
    () => new Map(buildings.map((b) => [b.id, b])),
    [buildings]
  );

  const rows = useMemo(() => {
    return reservations
      .map((res) => {
        const room = roomMap.get(res.room_id);
        const bld = room ? buildingMap.get(room.building_id) : undefined;
        const dateStr = formatWibDate(res.start_time);
        return {
          res,
          dateStr,
          timeRange: `${formatWibTime(res.start_time)}–${formatWibTime(
            res.end_time
          )}`,
          buildingCode: bld?.code ?? '-',
          floorLabel: room ? `Lt. ${room.floor}` : '-',
          roomName: room?.name ?? res.room_id,
          computedStatus: getComputedStatus(res),
        };
      })
      .filter((row) => {
        if (dateFrom && row.dateStr < dateFrom) return false;
        if (dateTo && row.dateStr > dateTo) return false;
        if (buildingFilter !== 'ALL' && row.buildingCode !== buildingFilter)
          return false;
        if (roomFilter !== 'ALL' && row.res.room_id !== roomFilter) return false;
        if (
          roleFilter &&
          !row.res.booker_role.toLowerCase().includes(roleFilter.toLowerCase())
        )
          return false;
        if (
          personFilter &&
          !row.res.booker_name.toLowerCase().includes(personFilter.toLowerCase())
        )
          return false;
        return true;
      })
      .sort((a, b) => b.res.created_at.localeCompare(a.res.created_at));
  }, [
    reservations,
    roomMap,
    buildingMap,
    dateFrom,
    dateTo,
    buildingFilter,
    roomFilter,
    roleFilter,
    personFilter,
  ]);

  function buildExportRows() {
    return rows.map((r) => ({
      Tanggal: r.dateStr,
      'Rentang Jam': r.timeRange,
      Gedung: r.buildingCode,
      Lantai: r.floorLabel,
      Ruangan: r.roomName,
      Kegiatan: r.res.activity_type === 'TRAINING' ? 'Training' : 'Meeting',
      Pemesan: r.res.booker_name,
      Peran: r.res.booker_role,
      'Tag Peserta': r.res.attendee_tag,
      Keperluan: r.res.title,
      Status: r.computedStatus,
      'Di Luar Jam Kerja': r.res.is_outside_hours ? 'Ya' : 'Tidak',
      Dibuat: r.res.created_at,
    }));
  }

  function exportFile(type: 'csv' | 'xlsx') {
    const ws = XLSX.utils.json_to_sheet(buildExportRows());
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Log Reservasi');
    XLSX.writeFile(wb, `log-reservasi-delta.${type}`);
  }

  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Log Reservasi Ruangan
          </h2>
          <p className="text-xs text-slate-500">
            Total {rows.length} catatan ditampilkan
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => exportFile('csv')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => exportFile('xlsx')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white"
          >
            <Download className="w-3.5 h-3.5" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl"
          title="Dari tanggal"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl"
          title="Sampai tanggal"
        />
        <select
          value={buildingFilter}
          onChange={(e) => setBuildingFilter(e.target.value)}
          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="ALL">Semua Gedung</option>
          {buildings.map((b) => (
            <option key={b.id} value={b.code}>
              {b.code}
            </option>
          ))}
        </select>
        <select
          value={roomFilter}
          onChange={(e) => setRoomFilter(e.target.value)}
          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="ALL">Semua Ruangan</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          placeholder="Filter peran..."
          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl"
        />
        <input
          type="text"
          value={personFilter}
          onChange={(e) => setPersonFilter(e.target.value)}
          placeholder="Filter nama pemesan..."
          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl"
        />
      </div>

      {/* Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="min-w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
            <tr>
              <th className="px-3 py-2">Tanggal</th>
              <th className="px-3 py-2">Jam</th>
              <th className="px-3 py-2">Gedung / Lt</th>
              <th className="px-3 py-2">Ruangan</th>
              <th className="px-3 py-2">Kegiatan</th>
              <th className="px-3 py-2">Pemesan</th>
              <th className="px-3 py-2">Tag</th>
              <th className="px-3 py-2">Keperluan</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Luar Jam</th>
              <th className="px-3 py-2">Riwayat</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={11} className="px-4 py-8 text-center text-slate-400">
                  Belum ada data reservasi.
                </td>
              </tr>
            ) : (
              rows.map((r) => {
                const itemHistory = history.filter(
                  (h) => h.reservation_id === r.res.id
                );
                const isOpen = expandedHistoryId === r.res.id;
                return (
                  <tr key={r.res.id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-3 py-2 whitespace-nowrap">{r.dateStr}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{r.timeRange}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {r.buildingCode} • {r.floorLabel}
                    </td>
                    <td className="px-3 py-2 font-semibold text-slate-900">
                      {r.roomName}
                    </td>
                    <td className="px-3 py-2">{r.res.activity_type}</td>
                    <td className="px-3 py-2">
                      {r.res.booker_name}{' '}
                      <span className="text-slate-400">({r.res.booker_role})</span>
                    </td>
                    <td className="px-3 py-2">{r.res.attendee_tag}</td>
                    <td className="px-3 py-2">{r.res.title}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          r.computedStatus === 'Active'
                            ? 'bg-indigo-100 text-indigo-800'
                            : r.computedStatus === 'Completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {r.computedStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      {r.res.is_outside_hours ? 'Ya' : 'Tidak'}
                    </td>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHistoryId(isOpen ? null : r.res.id)
                        }
                        className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                      >
                        <History className="w-3.5 h-3.5" />
                        {itemHistory.length}
                      </button>
                      {isOpen && (
                        <div className="mt-2 space-y-1 text-[10px] text-slate-600 bg-slate-100 p-2 rounded-lg min-w-[200px]">
                          {itemHistory.map((h) => (
                            <div key={h.id}>
                              <strong>{h.action}</strong> oleh {h.changed_by}
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

