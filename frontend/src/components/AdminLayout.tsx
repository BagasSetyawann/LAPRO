import { ReactNode, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Camera,
  CheckSquare,
  ClipboardList,
  ExternalLink,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Settings,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useLogout } from '../api/hooks';
import { useAuthStore } from '../stores/authStore';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/activities', label: 'Manajemen Kegiatan', icon: ClipboardList },
  { to: '/users', label: 'Manajemen Petugas', icon: Users },
  { to: '/honorarium', label: 'Honorarium Mitra', icon: Wallet },
  { to: '/photos', label: 'Dokumentasi', icon: Camera },
  { to: '/reviews', label: 'Pemeriksaan', icon: CheckSquare },
  { to: '/map', label: 'Peta Dokumentasi', icon: MapPin },
  { to: '/reports', label: 'Laporan', icon: FileBarChart2 },
  { to: '/settings', label: 'Pengaturan Akun', icon: Settings },
];

export function AdminLayout({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout.mutateAsync();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-[#f4f8fb] text-[#0f2435]">
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-[#082235]/50 backdrop-blur-xs z-30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-gradient-to-b from-[#083B5C] via-[#0B4F7A] to-[#08334F] text-white border-r border-[#083B5C] flex flex-col transition-transform duration-150 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-1 lapro-tri-bar shrink-0" />
        <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-white p-0.5 shadow-sm flex items-center justify-center shrink-0">
              <img
                src="/lapro-logo.png"
                alt="Logo LAPRO"
                className="w-9 h-9 object-contain"
              />
            </div>
            <div>
              <div className="font-semibold text-sm leading-tight tracking-tight text-white">
                LAPRO BPS
              </div>
              <div className="text-[11px] font-mono-tabular text-[#b8d8ee]">
                Satker {user?.satkerCode || '7208'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded text-white/80 hover:bg-white/10"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Menu utama admin">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors border-l-2 ${
                    isActive
                      ? 'bg-white/15 text-white border-[#f4a938] shadow-sm'
                      : 'border-transparent text-[#d6e8f5] hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          <div className="pt-4 mt-4 border-t border-white/10">
            <a
              href="/landing.html"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#b8d8ee] hover:bg-white/10 hover:text-white"
            >
              <span>Halaman Info Publik</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </nav>

        <div className="p-4 border-t border-white/10 bg-[#062a42]/70">
          <div className="text-xs font-medium text-white truncate">{user?.name}</div>
          <div className="text-[11px] text-[#b8d8ee] truncate">{user?.googleEmail}</div>
          <div className="text-[11px] text-[#f4a938] font-medium mt-0.5 truncate">
            {user?.satkerName}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={logout.isPending}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 text-xs font-medium text-white"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{logout.isPending ? 'Keluar...' : 'Keluar Sesi'}</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <div className="h-1 lapro-tri-bar sticky top-0 z-30" />
        <header className="h-16 bg-white/95 backdrop-blur border-b border-[#d6e2ec] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-1 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#d6e2ec] bg-white"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg font-semibold text-[#0f2435] truncate">{title}</h1>
              {subtitle && <p className="text-xs text-[#4a6274] truncate">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1380px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
