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
    <div className="min-h-screen flex bg-[#f6f7f5] text-[#141a17]">
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-[#141a17]/40 z-30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#ffffff] border-r border-[#d4dad6] flex flex-col transition-transform duration-150 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-[#d4dad6] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-[#0066a1] text-white flex items-center justify-center font-bold text-sm">
              L
            </div>
            <div>
              <div className="font-semibold text-sm leading-tight tracking-tight">LAPRO BPS</div>
              <div className="text-[11px] font-mono-tabular text-[#424a45]">Satker {user?.satkerCode || '7208'}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded hover:bg-[#eceee9]"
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
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#0066a1] text-white'
                      : 'text-[#141a17] hover:bg-[#eceee9]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          <div className="pt-4 mt-4 border-t border-[#d4dad6]">
            <a
              href="/landing.html"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#424a45] hover:bg-[#eceee9] hover:text-[#141a17]"
            >
              <span>Halaman Info Publik</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </nav>

        <div className="p-4 border-t border-[#d4dad6] bg-[#eceee9]/50">
          <div className="text-xs font-medium text-[#141a17] truncate">{user?.name}</div>
          <div className="text-[11px] text-[#424a45] truncate">{user?.googleEmail}</div>
          <div className="text-[11px] text-[#0066a1] font-medium mt-0.5 truncate">
            {user?.satkerName}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={logout.isPending}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-[#d4dad6] bg-white hover:bg-[#f6f7f5] text-xs font-medium text-[#141a17]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{logout.isPending ? 'Keluar...' : 'Keluar Sesi'}</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#d4dad6] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#d4dad6] bg-white"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg font-semibold text-[#141a17] truncate">{title}</h1>
              {subtitle && <p className="text-xs text-[#424a45] truncate">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1380px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
