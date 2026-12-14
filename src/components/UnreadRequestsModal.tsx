import { BellRing } from 'lucide-react';
import type { SlotRequest } from '../types/domain';

interface UnreadRequestsModalProps {
  requests: SlotRequest[];
  onRespond: (id: string, response: 'KEPT' | 'CANCELLED') => Promise<void>;
  onClose: () => void;
}

export function UnreadRequestsModal({
  requests,
  onRespond,
  onClose,
}: UnreadRequestsModalProps) {
  if (requests.length === 0) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Permintaan Ambil Alih Slot ({requests.length})
            </h2>
            <p className="text-xs text-slate-500">
              Jika disetujui, jadwal Anda dibatalkan dan langsung diambil alih pemohon.
            </p>
          </div>
        </div>

        <div className="space-y-2.5 max-h-[55vh] overflow-y-auto">
          {requests.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-slate-200 p-3 space-y-2 bg-slate-50"
            >
              <div className="text-xs font-bold text-slate-900">
                {r.requester_name} ({r.requester_role})
              </div>
              <div className="text-xs text-slate-600">
                {r.room_name} • {r.date_label} • {r.time_label}
              </div>
              {r.proposed_booking && (
                <div className="text-[11px] bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700">
                  Rencana pengambilalihan: <strong>{r.proposed_booking.title}</strong> (
                  {r.proposed_booking.activity_type} • Tag:{' '}
                  {r.proposed_booking.attendee_tag})
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onRespond(r.id, 'KEPT')}
                  className="flex-1 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold"
                >
                  Tolak (Pertahankan)
                </button>
                <button
                  type="button"
                  onClick={() => onRespond(r.id, 'CANCELLED')}
                  className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  Setujui &amp; Serahkan Slot
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            Tutup &amp; Tandai Terbaca
          </button>
        </div>
      </div>
    </div>
  );
}
