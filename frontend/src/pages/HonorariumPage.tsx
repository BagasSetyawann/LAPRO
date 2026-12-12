import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Link2,
  RefreshCw,
  Search,
  Settings,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { extractErrorMessage } from '../api/client';
import {
  useAdminHonorarium,
  useCreateUser,
  useSyncHonorariumUsers,
  useUpdateUser,
  useUsers,
} from '../api/hooks';
import { AdminLayout } from '../components/AdminLayout';

function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

type StatusFilter = 'all' | 'exceeding' | 'unlinked';

export function HonorariumPage() {
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedNama, setSelectedNama] = useState<string>('');
  const [linkUserId, setLinkUserId] = useState<string>('');
  const [linkNotice, setLinkNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [syncNotice, setSyncNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const { data, isLoading, isFetching, error } = useAdminHonorarium(
    selectedMonth || undefined,
    refreshTick,
  );
  const { data: workers } = useUsers({ role: 'field_worker' });
  const updateUser = useUpdateUser();
  const createUser = useCreateUser();
  const syncUsers = useSyncHonorariumUsers();

  useEffect(() => {
    if (data?.month && !selectedMonth) {
      setSelectedMonth(data.month);
    }
  }, [data?.month, selectedMonth]);

  const filteredItems = useMemo(() => {
    const items = data?.items ?? [];
    return items.filter((item) => {
      if (statusFilter === 'exceeding' && item.status !== 'MELEBIHI') return false;
      if (statusFilter === 'unlinked' && item.linkedUser !== null) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hitName = item.nama.toLowerCase().includes(q);
        const hitEmail = item.linkedUser?.googleEmail.toLowerCase().includes(q) ?? false;
        const hitMitra = item.linkedUser?.mitraId?.toLowerCase().includes(q) ?? false;
        if (!hitName && !hitEmail && !hitMitra) return false;
      }
      return true;
    });
  }, [data?.items, searchQuery, statusFilter]);

  useEffect(() => {
    if (filteredItems.length === 0) {
      if (selectedNama) setSelectedNama('');
      return;
    }
    if (!filteredItems.some((i) => i.nama === selectedNama)) {
      setSelectedNama(filteredItems[0].nama);
    }
  }, [filteredItems, selectedNama]);

  const selectedPetugas = useMemo(
    () => filteredItems.find((i) => i.nama === selectedNama) ?? null,
    [filteredItems, selectedNama],
  );

  useEffect(() => {
    setLinkUserId('');
    setLinkNotice(null);
  }, [selectedNama]);

  const handleLinkAccount = async () => {
    if (!selectedPetugas || !linkUserId) return;
    setLinkNotice(null);
    try {
      await updateUser.mutateAsync({
        id: linkUserId,
        payload: { honorSheetName: selectedPetugas.nama },
      });
      setLinkNotice({
        type: 'ok',
        text: `Nama "${selectedPetugas.nama}" berhasil ditautkan ke akun petugas.`,
      });
      setLinkUserId('');
    } catch (err) {
      setLinkNotice({ type: 'err', text: extractErrorMessage(err) });
    }
  };

  const handleRegisterFromSheetEmail = async () => {
    if (!selectedPetugas?.email) return;
    setLinkNotice(null);
    try {
      await createUser.mutateAsync({
        googleEmail: selectedPetugas.email,
        name: selectedPetugas.nama,
        honorSheetName: selectedPetugas.nama,
        role: 'field_worker',
        isActive: true,
      });
      setLinkNotice({
        type: 'ok',
        text: `Akun ${selectedPetugas.email} berhasil didaftarkan untuk ${selectedPetugas.nama}.`,
      });
    } catch (err) {
      setLinkNotice({ type: 'err', text: extractErrorMessage(err) });
    }
  };

  const handleSyncAllEmails = async () => {
    setSyncNotice(null);
    try {
      const res = await syncUsers.mutateAsync({
        month: selectedMonth || data?.month,
      });
      setSyncNotice({
        type: 'ok',
        text: `Sinkronisasi ${res.month}: ${res.createdCount} akun petugas baru dibuat, ${res.linkedCount} akun ditautkan, ${res.alreadySyncedCount} sudah sinkron.`,
      });
    } catch (err) {
      setSyncNotice({ type: 'err', text: extractErrorMessage(err) });
    }
  };

  const monthlyLimit = data?.monthlyLimit ?? 3108000;
  const summary = data?.summary;

  return (
    <AdminLayout
      title="Honorarium Mitra"
      subtitle="Rekap bulanan honorarium mitra produksi dari Google Spreadsheet dengan isolasi privasi per akun."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedMonth || data?.month || ''}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-lg border border-[#d4dad6] bg-white px-3 py-2 text-xs font-medium"
          >
            {(data?.availableMonths ?? []).map((m) => (
              <option key={m.key} value={m.key}>
                {m.key}
                {m.isFuture ? ' (Mendatang — Tersembunyi di Mobile)' : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#d4dad6] bg-white hover:bg-[#eceee9] text-xs font-medium"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span>{isFetching ? 'Memuat...' : 'Refresh Sheet'}</span>
          </button>
          {(summary?.emailColumnCount ?? 0) > 0 && (
            <button
              type="button"
              onClick={handleSyncAllEmails}
              disabled={syncUsers.isPending}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#0066a1] bg-white hover:bg-[#e8f3fa] text-[#0066a1] text-xs font-medium"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>
                {syncUsers.isPending
                  ? 'Menyinkronkan...'
                  : 'Sinkronkan Akun Email Sheet'}
              </span>
            </button>
          )}
          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0066a1] hover:bg-[#005282] text-white text-xs font-medium"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Atur Sheet &amp; Batas</span>
          </Link>
        </div>
      }
    >
      <div className="space-y-5">
        {syncNotice && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs ${
              syncNotice.type === 'ok'
                ? 'border-[#22c55e]/40 bg-[#dcfce7] text-[#14532d]'
                : 'border-[#ef4444]/40 bg-[#fee2e2] text-[#7f1d1d]'
            }`}
          >
            {syncNotice.text}
          </div>
        )}
        {data?.isFutureMonth && (
          <div className="rounded-xl border border-[#f59e0b] bg-[#fef3c7] px-4 py-3 text-xs text-[#92400e] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Bulan <strong>{data.month}</strong> adalah bulan mendatang. Pratinjau ini hanya terbuka untuk
              Admin Kabupaten; petugas pada aplikasi Mobile tidak dapat membuka bulan mendatang.
            </span>
          </div>
        )}

        {(data?.sheetError || error) && (
          <div className="rounded-xl border border-[#ef4444]/40 bg-[#fee2e2] px-4 py-3 text-xs text-[#7f1d1d]">
            {data?.sheetError || extractErrorMessage(error)}
          </div>
        )}

        {/* Ringkasan Bulanan */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white border border-[#d4dad6] rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-[#424a45]">
              <span>Total Anggaran Bulan Ini</span>
              <Wallet className="w-4 h-4 text-[#0066a1]" />
            </div>
            <div className="mt-2 text-xl font-bold font-mono-tabular text-[#0066a1]">
              {formatIDR(summary?.totalBudget ?? 0)}
            </div>
            <div className="mt-1 text-[11px] text-[#424a45]">
              Rata-rata mitra aktif: {formatIDR(summary?.averageHonor ?? 0)}
            </div>
          </div>

          <div className="bg-white border border-[#d4dad6] rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-[#424a45]">
              <span>Mitra Aktif Berhonor</span>
              <Users className="w-4 h-4 text-[#0066a1]" />
            </div>
            <div className="mt-2 text-xl font-bold font-mono-tabular">
              {summary?.activeMitra ?? 0}
              <span className="text-xs font-normal text-[#424a45]">
                {' '}
                / {summary?.totalMitra ?? 0} di sheet
              </span>
            </div>
            <div className="mt-1 text-[11px] text-[#424a45]">Bulan {data?.month || '-'}</div>
          </div>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) => (prev === 'exceeding' ? 'all' : 'exceeding'))
            }
            className={`text-left bg-white border rounded-xl p-4 transition-colors ${
              statusFilter === 'exceeding'
                ? 'border-[#b91c1c] ring-2 ring-[#b91c1c]/15'
                : 'border-[#d4dad6] hover:bg-[#f6f7f5]'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-[#424a45]">
              <span>Status Batas ({formatIDR(monthlyLimit)})</span>
              <AlertTriangle
                className={`w-4 h-4 ${(summary?.exceedingCount ?? 0) > 0 ? 'text-[#b91c1c]' : 'text-[#15803d]'}`}
              />
            </div>
            <div className="mt-2 text-xl font-bold font-mono-tabular">
              <span className={(summary?.exceedingCount ?? 0) > 0 ? 'text-[#b91c1c]' : 'text-[#15803d]'}>
                {summary?.exceedingCount ?? 0} Melebihi
              </span>
            </div>
            <div className="mt-1 text-[11px] text-[#424a45]">
              {summary?.safeCount ?? 0} mitra aman · klik untuk filter
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) => (prev === 'unlinked' ? 'all' : 'unlinked'))
            }
            className={`text-left bg-white border rounded-xl p-4 transition-colors ${
              statusFilter === 'unlinked'
                ? 'border-[#0066a1] ring-2 ring-[#0066a1]/15'
                : 'border-[#d4dad6] hover:bg-[#f6f7f5]'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-[#424a45]">
              <span>Akun Google Tertaut</span>
              <Link2 className="w-4 h-4 text-[#0066a1]" />
            </div>
            <div className="mt-2 text-xl font-bold font-mono-tabular">
              {summary?.linkedAccountCount ?? 0}
              <span className="text-xs font-normal text-[#424a45]">
                {' '}
                / {summary?.totalMitra ?? 0}
              </span>
            </div>
            <div className="mt-1 text-[11px] text-[#424a45]">
              Klik untuk filter mitra belum tertaut
            </div>
          </button>
        </div>

        {/* Split Panel Daftar Mitra & Rincian */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Sidebar Daftar Mitra */}
          <div className="lg:col-span-4 bg-white border border-[#d4dad6] rounded-xl overflow-hidden">
            <div className="p-3 border-b border-[#d4dad6] space-y-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#424a45] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  placeholder="Cari nama mitra atau email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-lg border border-[#d4dad6] pl-8 pr-3 py-2 text-xs"
                />
              </div>
              <div className="flex gap-1 text-[11px]">
                {(
                  [
                    ['all', 'Semua'],
                    ['exceeding', 'Melebihi'],
                    ['unlinked', 'Belum Tertaut'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`flex-1 py-1.5 rounded-md font-medium border ${
                      statusFilter === key
                        ? 'bg-[#0066a1] text-white border-[#0066a1]'
                        : 'bg-[#f6f7f5] text-[#424a45] border-[#d4dad6]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[540px] overflow-y-auto divide-y divide-[#d4dad6]">
              {isLoading ? (
                <div className="p-6 text-center text-xs text-[#424a45]">Memuat data sheet...</div>
              ) : filteredItems.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#424a45]">
                  Tidak ada mitra yang cocok dengan filter.
                </div>
              ) : (
                filteredItems.map((petugas) => {
                  const active = selectedPetugas?.nama === petugas.nama;
                  return (
                    <button
                      key={petugas.nama}
                      type="button"
                      onClick={() => setSelectedNama(petugas.nama)}
                      className={`w-full text-left px-4 py-3 transition-colors ${
                        active ? 'bg-[#e8f3fa]' : 'hover:bg-[#f6f7f5]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate text-[#141a17]">
                            {petugas.nama}
                          </div>
                          <div className="text-[11px] text-[#424a45] mt-0.5">
                            {petugas.totalKegiatan} kegiatan ·{' '}
                            <span className="font-mono-tabular font-medium text-[#141a17]">
                              {formatIDR(petugas.totalHonor)}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            petugas.status === 'MELEBIHI'
                              ? 'bg-[#fee2e2] text-[#b91c1c]'
                              : 'bg-[#dcfce7] text-[#15803d]'
                          }`}
                        >
                          {petugas.status}
                        </span>
                      </div>
                      <div className="mt-1.5 text-[10px]">
                        {petugas.linkedUser ? (
                          <span className="text-[#15803d] font-mono-tabular">
                            ✓ {petugas.linkedUser.googleEmail}
                          </span>
                        ) : petugas.email ? (
                          <span className="text-[#0066a1] font-mono-tabular">
                            • Email Sheet: {petugas.email} (belum terdaftar)
                          </span>
                        ) : (
                          <span className="text-[#b45309]">• Belum tertaut akun Google</span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Detail Mitra Terpilih */}
          <div className="lg:col-span-8 space-y-4">
            {selectedPetugas ? (
              <>
                <div className="bg-white border border-[#d4dad6] rounded-xl p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-[#141a17]">{selectedPetugas.nama}</h2>
                      <p className="text-xs text-[#424a45]">
                        Rincian kegiatan dan honorarium bulan <strong>{data?.month}</strong>
                      </p>
                      {selectedPetugas.email && (
                        <p className="text-[11px] text-[#0066a1] font-mono-tabular mt-0.5">
                          Email di Sheet: {selectedPetugas.email}
                        </p>
                      )}
                    </div>
                    {selectedPetugas.linkedUser ? (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#dcfce7] text-[#14532d] text-xs font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Terhubung: {selectedPetugas.linkedUser.googleEmail}</span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {selectedPetugas.email && (
                          <button
                            type="button"
                            disabled={createUser.isPending}
                            onClick={handleRegisterFromSheetEmail}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#15803d] hover:bg-[#166534] disabled:opacity-50 text-white text-xs font-medium"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Daftarkan Akun dari Email Sheet</span>
                          </button>
                        )}
                        <select
                          value={linkUserId}
                          onChange={(e) => setLinkUserId(e.target.value)}
                          className="rounded-lg border border-[#d4dad6] bg-white px-2.5 py-1.5 text-xs"
                        >
                          <option value="">Pilih akun petugas LAPRO...</option>
                          {(workers ?? []).map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name} ({w.googleEmail})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!linkUserId || updateUser.isPending}
                          onClick={handleLinkAccount}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0066a1] hover:bg-[#005282] disabled:opacity-50 text-white text-xs font-medium"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          <span>Hubungkan Akun</span>
                        </button>
                      </div>
                    )}
                  </div>
                  {linkNotice && (
                    <div
                      className={`text-xs px-3 py-2 rounded-lg border ${
                        linkNotice.type === 'ok'
                          ? 'bg-[#dcfce7] border-[#22c55e]/40 text-[#14532d]'
                          : 'bg-[#fee2e2] border-[#ef4444]/40 text-[#7f1d1d]'
                      }`}
                    >
                      {linkNotice.text}
                    </div>
                  )}
                </div>

                {/* 3 Kartu Ringkasan Opsi A */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white border border-[#d4dad6] rounded-xl p-4">
                    <div className="text-xs text-[#424a45]">Total Honorarium</div>
                    <div className="mt-2 text-lg font-bold font-mono-tabular text-[#0066a1]">
                      {formatIDR(selectedPetugas.totalHonor)}
                    </div>
                  </div>
                  <div className="bg-white border border-[#d4dad6] rounded-xl p-4">
                    <div className="text-xs text-[#424a45]">Total Kegiatan</div>
                    <div className="mt-2 text-lg font-bold font-mono-tabular">
                      {selectedPetugas.totalKegiatan}
                    </div>
                  </div>
                  <div
                    className={`bg-white border border-[#d4dad6] border-l-4 rounded-xl p-4 ${
                      selectedPetugas.status === 'AMAN'
                        ? 'border-l-[#15803d]'
                        : 'border-l-[#b91c1c]'
                    }`}
                  >
                    <div className="text-xs text-[#424a45]">
                      Batas Honor ({formatIDR(monthlyLimit)})
                    </div>
                    <div className="mt-2">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                          selectedPetugas.status === 'AMAN'
                            ? 'bg-[#dcfce7] text-[#14532d]'
                            : 'bg-[#fee2e2] text-[#7f1d1d]'
                        }`}
                      >
                        {selectedPetugas.status === 'MELEBIHI'
                          ? `Kelebihan ${formatIDR(selectedPetugas.excessAmount)}`
                          : selectedPetugas.remainingQuota === 0
                            ? 'PAS (Rp 0)'
                            : `Sisa kuota ${formatIDR(selectedPetugas.remainingQuota)}`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Tabel Rincian Kegiatan */}
                <div className="bg-white border border-[#d4dad6] rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#d4dad6] flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Rincian Kegiatan</h3>
                    <span className="text-[11px] text-[#424a45]">
                      {selectedPetugas.activities.length} item aktif
                    </span>
                  </div>
                  {selectedPetugas.activities.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#424a45]">
                      Tidak ada aktivitas bervolume pada bulan ini.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#f6f7f5] border-b border-[#d4dad6] text-[#424a45]">
                            <th className="py-2.5 px-4 font-medium">Nama Kegiatan</th>
                            <th className="py-2.5 px-4 font-medium text-right">Volume</th>
                            <th className="py-2.5 px-4 font-medium text-right">Honor / Kegiatan</th>
                            <th className="py-2.5 px-4 font-medium text-right">Subtotal Honor</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#d4dad6]">
                          {selectedPetugas.activities.map((act, idx) => (
                            <tr key={`${act.name}-${idx}`} className="hover:bg-[#f6f7f5]/60">
                              <td className="py-2.5 px-4 font-medium">{act.name}</td>
                              <td className="py-2.5 px-4 text-right font-mono-tabular">
                                {act.volume}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono-tabular text-[#424a45]">
                                {formatIDR(act.honorPerActivity)}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold text-[#0066a1]">
                                {formatIDR(act.nominal)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="bg-white border border-[#d4dad6] rounded-xl p-10 text-center text-xs text-[#424a45]">
                Pilih mitra di sebelah kiri untuk melihat rincian honorarium bulanan.
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
