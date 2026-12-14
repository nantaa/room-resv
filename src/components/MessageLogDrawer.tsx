import { Check, MessageSquare, X } from 'lucide-react';
import type { SlotRequest, User } from '../types/domain';

interface MessageLogDrawerProps {
  open: boolean;
  onClose: () => void;
  requests: SlotRequest[];
  currentUser: User;
  onRespond: (id: string, response: 'KEPT' | 'CANCELLED') => Promise<void>;
}

export function MessageLogDrawer({
  open,
  onClose,
  requests,
  currentUser,
  onRespond,
}: MessageLogDrawerProps) {
  if (!open) return null;

  return (
    <aside className="fixed inset-y-0 right-0 z-40 w-full max-w-md bg-white border-l border-slate-200 shadow-2xl flex flex-col">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">
            Log Pesan &amp; Permintaan Slot
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {requests.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-10">
            Belum ada permintaan slot.
          </p>
        ) : (
          requests.map((r) => {
            const isRecipient = r.recipient_id === currentUser.id;
            return (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 p-3 space-y-2 bg-slate-50/60"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900">
                    {r.requester_name} ({r.requester_role}) → {r.recipient_name}
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      r.response === 'PENDING'
                        ? 'bg-amber-100 text-amber-800'
                        : r.response === 'CANCELLED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {r.response === 'PENDING'
                      ? 'Menunggu'
                      : r.response === 'CANCELLED'
                      ? 'Disetujui & Diambil Alih'
                      : 'Ditolak'}
                  </span>
                </div>

                <div className="text-[11px] text-slate-600">
                  <div>{r.room_name}</div>
                  <div>
                    {r.date_label} • {r.time_label}
                  </div>
                  {r.proposed_booking && (
                    <div className="mt-1 text-slate-700">
                      Jadwal pemohon: <strong>{r.proposed_booking.title}</strong> (
                      {r.proposed_booking.activity_type})
                    </div>
                  )}
                </div>

                {r.response === 'PENDING' && isRecipient && (
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onRespond(r.id, 'KEPT')}
                      className="flex-1 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-[11px] font-semibold"
                    >
                      Tolak (Pertahankan)
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespond(r.id, 'CANCELLED')}
                      className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Setujui &amp; Serahkan
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
