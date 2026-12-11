import { useNavigate } from 'react-router-dom';
import { ExternalLink, LogOut, ShieldCheck } from 'lucide-react';
import { useLogout } from '../api/hooks';
import { AdminLayout } from '../components/AdminLayout';
import { useAuthStore } from '../stores/authStore';

export function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout.mutateAsync();
    navigate('/login');
  };

  return (
    <AdminLayout
      title="Pengaturan Akun"
      subtitle="Informasi akun Google terhubung, cakupan Satuan Kerja BPS, dan kontrol sesi aktif."
    >
      <div className="max-w-2xl space-y-5">
        <div className="bg-white border border-[#d4dad6] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-6 h-6 text-[#0066a1]" />
            <div>
              <h2 className="text-sm font-semibold">Profil &amp; Hak Akses LAPRO</h2>
              <p className="text-xs text-[#424a45]">
                Peran dan isolasi Satker dikontrol sepenuhnya oleh server PostgreSQL.
              </p>
            </div>
          </div>

          <dl className="divide-y divide-[#d4dad6] text-xs border-t border-[#d4dad6]">
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#424a45]">Nama Lengkap</dt>
              <dd className="font-medium">{user?.name}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#424a45]">Email Google</dt>
              <dd className="font-mono-tabular">{user?.googleEmail}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#424a45]">Peran</dt>
              <dd className="font-mono-tabular font-semibold text-[#0066a1]">{user?.role}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#424a45]">Satuan Kerja (Satker Scope)</dt>
              <dd className="font-medium">
                {user?.satkerCode} — {user?.satkerName}
              </dd>
            </div>
          </dl>

          <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#d4dad6]">
            <a
              href="/landing.html"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0066a1] hover:underline"
            >
              <span>Buka Halaman Informasi LAPRO</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              type="button"
              onClick={handleLogout}
              disabled={logout.isPending}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#b91c1c] hover:bg-[#991b1b] text-white text-xs font-medium"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{logout.isPending ? 'Mencabut sesi...' : 'Keluar & Cabut Sesi'}</span>
            </button>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
