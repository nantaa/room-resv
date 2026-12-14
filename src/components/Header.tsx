import {
  Building2,
  CalendarDays,
  ClipboardList,
  LogOut,
  MessageSquare,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import type { User } from '../types/domain';

export type MainTab = 'timeline' | 'log' | 'superadmin';

interface HeaderProps {
  currentUser: User | null;
  activeTab: MainTab;
  onTabChange: (tab: MainTab) => void;
  onNewBooking: () => void;
  onToggleMessageLog: () => void;
  unreadCount: number;
  onSwitchUser: () => void;
}

export function Header({
  currentUser,
  activeTab,
  onTabChange,
  onNewBooking,
  onToggleMessageLog,
  unreadCount,
  onSwitchUser,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-6">
        <div className="flex items-center justify-between h-16 gap-2 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-700 text-white flex items-center justify-center shadow-sm shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  Delta Indonesia Group
                </h1>
                <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  Opsi A
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                Sistem Reservasi Ruangan &amp; Ruang Kelas • WIB
              </p>
            </div>
          </div>

          <nav
            className="hidden md:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80"
            aria-label="Navigasi Utama"
          >
            <button
              type="button"
              onClick={() => onTabChange('timeline')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'timeline'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              Linimasa Ruangan
            </button>
            <button
              type="button"
              onClick={() => onTabChange('log')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'log'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              Log Reservasi
            </button>
            {currentUser?.role === 'Superadmin' && (
              <button
                type="button"
                onClick={() => onTabChange('superadmin')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                  activeTab === 'superadmin'
                    ? 'bg-white text-amber-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldAlert className="w-4 h-4" />
                Superadmin IT
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onNewBooking}
              className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-xs font-semibold px-3 py-2 rounded-xl shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Pesan Ruangan</span>
            </button>

            <button
              type="button"
              onClick={onToggleMessageLog}
              className="relative inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold px-3 py-2 rounded-xl transition"
              title="Log Pesan & Permintaan Slot"
            >
              <MessageSquare className="w-4 h-4 text-slate-600" />
              <span className="hidden xl:inline">Log Pesan</span>
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow">
                  {unreadCount}
                </span>
              )}
            </button>

            {currentUser && (
              <button
                type="button"
                onClick={onSwitchUser}
                className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200/80 text-slate-800 border border-slate-200 text-xs font-semibold px-3 py-1.5 rounded-xl transition"
                title="Ganti Pengguna"
              >
                <div className="text-left leading-tight">
                  <div className="max-w-[110px] truncate">{currentUser.name}</div>
                  <div className="text-[10px] font-medium text-indigo-600">
                    {currentUser.role}
                  </div>
                </div>
                <LogOut className="w-3.5 h-3.5 text-slate-500" />
              </button>
            )}
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="flex md:hidden items-center gap-1 pb-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => onTabChange('timeline')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
              activeTab === 'timeline'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            Linimasa Ruangan
          </button>
          <button
            type="button"
            onClick={() => onTabChange('log')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
              activeTab === 'log'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            Log Reservasi
          </button>
          {currentUser?.role === 'Superadmin' && (
            <button
              type="button"
              onClick={() => onTabChange('superadmin')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                activeTab === 'superadmin'
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              Superadmin IT
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

