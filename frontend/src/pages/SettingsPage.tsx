import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, LogOut, Save, ShieldCheck, Wallet } from 'lucide-react';
import { extractErrorMessage } from '../api/client';
import {
  useHonorariumConfig,
  useLogout,
  useUpdateHonorariumConfig,
} from '../api/hooks';
import { AdminLayout } from '../components/AdminLayout';
import { honorariumConfigFormSchema } from '../schemas/forms';
import { useAuthStore } from '../stores/authStore';

export function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const navigate = useNavigate();

  const { data: honorConfig, isLoading: loadingConfig } = useHonorariumConfig();
  const updateHonorConfig = useUpdateHonorariumConfig();

  const [sheetUrl, setSheetUrl] = useState('');
  const [monthlyLimit, setMonthlyLimit] = useState('3108000');
  const [activeYear, setActiveYear] = useState('2026');
  const [configMsg, setConfigMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (honorConfig) {
      setSheetUrl(honorConfig.publishedSheetBaseUrl);
      setMonthlyLimit(String(honorConfig.monthlyLimit));
      setActiveYear(String(honorConfig.activeYear));
    }
  }, [honorConfig]);

  const handleSaveHonorConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfigMsg(null);
    const parsed = honorariumConfigFormSchema.safeParse({
      publishedSheetBaseUrl: sheetUrl,
      monthlyLimit,
      activeYear,
    });
    if (!parsed.success) {
      setConfigMsg({
        type: 'err',
        text: parsed.error.issues[0]?.message || 'Periksa kembali konfigurasi honorarium',
      });
      return;
    }

    try {
      await updateHonorConfig.mutateAsync(parsed.data);
      setConfigMsg({
        type: 'ok',
        text: 'Konfigurasi Google Spreadsheet & batas honor bulanan berhasil disimpan.',
      });
    } catch (err) {
      setConfigMsg({ type: 'err', text: extractErrorMessage(err) });
    }
  };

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

        <div className="bg-white border border-[#d4dad6] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-3">
            <Wallet className="w-6 h-6 text-[#0066a1]" />
            <div>
              <h2 className="text-sm font-semibold">
                Pengaturan Honorarium &amp; Google Spreadsheet
              </h2>
              <p className="text-xs text-[#424a45]">
                Atur sumber link Publish to Web Google Sheet, tahun aktif, serta batas maksimal
                honorarium bulanan mitra.
              </p>
            </div>
          </div>

          {loadingConfig ? (
            <div className="text-xs text-[#424a45]">Memuat konfigurasi honorarium...</div>
          ) : (
            <form onSubmit={handleSaveHonorConfig} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium mb-1">
                  Link Publish to Web Google Spreadsheet (Base URL)
                </label>
                <input
                  type="url"
                  value={sheetUrl}
                  onChange={(e) => setSheetUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/e/..."
                  className="w-full rounded-lg border border-[#d4dad6] px-3 py-2 font-mono-tabular"
                />
                <p className="mt-1 text-[11px] text-[#424a45]">
                  Bisa berupa link dasar <code>/d/e/...</code> maupun link lengkap <code>/pubhtml</code>.
                  Tab bulan dibaca otomatis.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium mb-1">
                    Batas Honor Bulanan (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={monthlyLimit}
                    onChange={(e) => setMonthlyLimit(e.target.value)}
                    className="w-full rounded-lg border border-[#d4dad6] px-3 py-2 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Tahun Aktif Sheet</label>
                  <input
                    type="number"
                    min={2020}
                    max={2100}
                    value={activeYear}
                    onChange={(e) => setActiveYear(e.target.value)}
                    className="w-full rounded-lg border border-[#d4dad6] px-3 py-2 font-mono-tabular"
                  />
                </div>
              </div>

              {configMsg && (
                <div
                  className={`px-3 py-2 rounded-lg border text-xs ${
                    configMsg.type === 'ok'
                      ? 'bg-[#dcfce7] border-[#22c55e]/40 text-[#14532d]'
                      : 'bg-[#fee2e2] border-[#ef4444]/40 text-[#7f1d1d]'
                  }`}
                >
                  {configMsg.text}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={updateHonorConfig.isPending}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0066a1] hover:bg-[#005282] text-white text-xs font-medium"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {updateHonorConfig.isPending ? 'Menyimpan...' : 'Simpan Pengaturan Honor'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
