import { useState } from 'react';
import { Download, Plus, RefreshCw, UserCheck, X } from 'lucide-react';
import { apiClient, extractErrorMessage } from '../api/client';
import {
  useActivities,
  useAssignWorkers,
  useCreateActivity,
  useHonorariumConfig,
  useSyncHonorariumUsers,
  useUpdateActivity,
  useUsers,
} from '../api/hooks';
import { AdminLayout } from '../components/AdminLayout';
import { ActivityStatusBadge } from '../components/StatusBadge';
import { activityFormSchema } from '../schemas/forms';
import { ActivityItem, ActivityStatus } from '../types/api';

export function ActivitiesPage() {
  const [statusFilter, setStatusFilter] = useState<ActivityStatus | ''>('');
  const [search, setSearch] = useState('');
  const { data, isLoading } = useActivities({
    status: statusFilter || undefined,
    search: search || undefined,
  });
  const { data: workers } = useUsers({ role: 'field_worker' });

  const createMutation = useCreateActivity();
  const updateMutation = useUpdateActivity();
  const assignMutation = useAssignWorkers();
  const { data: honorConfig } = useHonorariumConfig();
  const syncSheetMutation = useSyncHonorariumUsers();

  const [syncMonth, setSyncMonth] = useState('');
  const [syncBanner, setSyncBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [downloadingActId, setDownloadingActId] = useState<string | null>(null);

  const handleDownloadActivityZip = async (act: ActivityItem) => {
    setDownloadingActId(act.id);
    setSyncBanner(null);
    try {
      const response = await apiClient.get<Blob>('/admin/reports', {
        params: {
          format: 'zip',
          activityId: act.id,
          photoType: 'watermarked',
        },
        responseType: 'blob',
      });
      const safeCode = act.activityCode.replace(/[^A-Za-z0-9_-]+/g, '_');
      const url = window.URL.createObjectURL(response.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LAPRO_7208_${safeCode}_Foto.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setSyncBanner({ type: 'err', text: extractErrorMessage(err) });
    } finally {
      setDownloadingActId(null);
    }
  };

  const activeYear = honorConfig?.activeYear ?? 2026;
  const monthOptions = [
    'JANUARI',
    'FEBRUARI',
    'MARET',
    'APRIL',
    'MEI',
    'JUNI',
    'JULI',
    'AGUSTUS',
    'SEPTEMBER',
    'OKTOBER',
    'NOVEMBER',
    'DESEMBER',
  ].map((m) => `${m} ${activeYear}`);

  const handleSyncFromSheet = async () => {
    setSyncBanner(null);
    try {
      const res = await syncSheetMutation.mutateAsync({
        month: syncMonth || undefined,
      });
      setSyncBanner({
        type: 'ok',
        text: `Sinkronisasi ${res.month} selesai: ${res.activitiesCreated} kegiatan baru (${res.activitiesExisting} sudah ada), ${res.assignmentsCreated} penugasan baru, ${res.createdCount} petugas baru.`,
      });
    } catch (err) {
      setSyncBanner({ type: 'err', text: extractErrorMessage(err) });
    }
  };

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<ActivityItem | null>(null);
  const [formState, setFormState] = useState({
    activityCode: '',
    name: '',
    description: '',
    startDate: '2026-12-01',
    endDate: '2026-12-31',
    status: 'active' as ActivityStatus,
  });
  const [formError, setFormError] = useState<string | null>(null);

  const [assignTarget, setAssignTarget] = useState<ActivityItem | null>(null);
  const [selectedWorkerIds, setSelectedWorkerIds] = useState<string[]>([]);

  const openCreateModal = () => {
    setEditing(null);
    setFormState({
      activityCode: '',
      name: '',
      description: '',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date().toISOString().slice(0, 10),
      status: 'active',
    });
    setFormError(null);
    setShowModal(true);
  };

  const openEditModal = (act: ActivityItem) => {
    setEditing(act);
    setFormState({
      activityCode: act.activityCode,
      name: act.name,
      description: act.description || '',
      startDate: act.startDate,
      endDate: act.endDate,
      status: act.status,
    });
    setFormError(null);
    setShowModal(true);
  };

  const openAssignModal = (act: ActivityItem) => {
    setAssignTarget(act);
    setSelectedWorkerIds(act.assignedWorkers.map((w) => w.id));
  };

  const handleSaveActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = activityFormSchema.safeParse(formState);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Periksa kembali input kegiatan');
      return;
    }

    try {
      if (editing) {
        await updateMutation.mutateAsync({ id: editing.id, payload: parsed.data });
      } else {
        await createMutation.mutateAsync(parsed.data);
      }
      setShowModal(false);
    } catch (err) {
      setFormError(extractErrorMessage(err));
    }
  };

  const handleSaveAssignments = async () => {
    if (!assignTarget) return;
    const currentIds = assignTarget.assignedWorkers.map((w) => w.id);
    const toAdd = selectedWorkerIds.filter((id) => !currentIds.includes(id));
    const toRevoke = currentIds.filter((id) => !selectedWorkerIds.includes(id));

    await assignMutation.mutateAsync({
      activityId: assignTarget.id,
      userIds: toAdd,
      revokeUserIds: toRevoke,
    });
    setAssignTarget(null);
  };

  const toggleWorker = (id: string) => {
    setSelectedWorkerIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <AdminLayout
      title="Manajemen Kegiatan & Penugasan"
      subtitle="Sumber utama kegiatan & penugasan berasal dari Google Spreadsheet; tambah manual bersifat opsional."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={syncMonth}
            onChange={(e) => setSyncMonth(e.target.value)}
            className="rounded-lg border border-[#d4dad6] bg-white px-3 py-2 text-xs"
            aria-label="Pilih bulan sinkronisasi sheet"
          >
            <option value="">Bulan Berjalan (Otomatis)</option>
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleSyncFromSheet}
            disabled={syncSheetMutation.isPending}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0066a1] hover:bg-[#005282] text-white text-xs font-medium"
          >
            <RefreshCw className={`w-4 h-4 ${syncSheetMutation.isPending ? 'animate-spin' : ''}`} />
            <span>
              {syncSheetMutation.isPending
                ? 'Menyinkronkan...'
                : 'Sinkronkan dari Google Sheet'}
            </span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#d4dad6] bg-white hover:bg-[#eceee9] text-[#141a17] text-xs font-medium"
          >
            <Plus className="w-4 h-4" /> Tambah Kegiatan (Opsional)
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {syncBanner && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs ${
              syncBanner.type === 'ok'
                ? 'border-[#22c55e]/40 bg-[#dcfce7] text-[#14532d]'
                : 'border-[#ef4444]/40 bg-[#fee2e2] text-[#7f1d1d]'
            }`}
          >
            {syncBanner.text}
          </div>
        )}
        <div className="bg-white border border-[#d4dad6] rounded-xl p-4 flex flex-wrap gap-3 items-center">
          <input
            type="search"
            placeholder="Cari kode atau nama kegiatan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 min-w-[220px] rounded-lg border border-[#d4dad6] px-3 py-2 text-xs focus:outline-none focus:border-[#0066a1]"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ActivityStatus | '')}
            className="rounded-lg border border-[#d4dad6] px-3 py-2 text-xs bg-white"
          >
            <option value="">Semua Status</option>
            <option value="draft">Draf</option>
            <option value="active">Aktif</option>
            <option value="closed">Ditutup</option>
            <option value="cancelled">Dibatalkan</option>
          </select>
        </div>

        <div className="bg-white border border-[#d4dad6] rounded-xl overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-xs text-[#424a45]">Memuat daftar kegiatan...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f6f7f5] border-b border-[#d4dad6] text-[#424a45]">
                    <th className="py-3 px-4 font-medium">Kode Kegiatan</th>
                    <th className="py-3 px-4 font-medium">Nama &amp; Deskripsi</th>
                    <th className="py-3 px-4 font-medium">Periode</th>
                    <th className="py-3 px-4 font-medium">Petugas</th>
                    <th className="py-3 px-4 font-medium">Foto</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d4dad6]">
                  {data?.data.map((act) => (
                    <tr key={act.id} className="hover:bg-[#f6f7f5]/60">
                      <td className="py-3 px-4 font-mono-tabular font-semibold">{act.activityCode}</td>
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-medium text-[#141a17]">{act.name}</div>
                        {act.description && (
                          <div className="text-[11px] text-[#424a45] truncate">{act.description}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-[#424a45]">
                        {act.startDate} s.d. {act.endDate}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular">{act.workerCount} mitra</td>
                      <td className="py-3 px-4 font-mono-tabular">{act.photoCount} foto</td>
                      <td className="py-3 px-4">
                        <ActivityStatusBadge status={act.status} />
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={act.photoCount === 0 || downloadingActId === act.id}
                          onClick={() => handleDownloadActivityZip(act)}
                          title="Unduh arsip ZIP seluruh foto pada kegiatan ini"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#d4dad6] bg-white hover:bg-[#eceee9] disabled:opacity-45 text-xs font-medium"
                        >
                          <Download className="w-3.5 h-3.5 text-[#15803d]" />
                          <span>{downloadingActId === act.id ? 'ZIP...' : 'Unduh Foto'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openAssignModal(act)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#d4dad6] bg-white hover:bg-[#eceee9] text-xs font-medium"
                        >
                          <UserCheck className="w-3.5 h-3.5 text-[#0066a1]" /> Petugas
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(act)}
                          className="px-2.5 py-1.5 rounded border border-[#d4dad6] bg-white hover:bg-[#eceee9] text-xs font-medium"
                        >
                          Ubah
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#141a17]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#d4dad6] rounded-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#d4dad6] flex items-center justify-between">
              <h2 className="text-sm font-semibold">
                {editing ? 'Ubah Kegiatan' : 'Buat Kegiatan Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded hover:bg-[#eceee9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveActivity} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-medium mb-1">Kode Kegiatan</label>
                <input
                  type="text"
                  value={formState.activityCode}
                  onChange={(e) => setFormState({ ...formState, activityCode: e.target.value })}
                  placeholder="mis. UBINAN-2026-Q4"
                  className="w-full rounded-lg border border-[#d4dad6] px-3 py-2 font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Nama Kegiatan</label>
                <input
                  type="text"
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  placeholder="Survei Ubinan Padi..."
                  className="w-full rounded-lg border border-[#d4dad6] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={formState.description}
                  onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                  className="w-full rounded-lg border border-[#d4dad6] px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Tanggal Mulai</label>
                  <input
                    type="date"
                    value={formState.startDate}
                    onChange={(e) => setFormState({ ...formState, startDate: e.target.value })}
                    className="w-full rounded-lg border border-[#d4dad6] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Tanggal Selesai</label>
                  <input
                    type="date"
                    value={formState.endDate}
                    onChange={(e) => setFormState({ ...formState, endDate: e.target.value })}
                    className="w-full rounded-lg border border-[#d4dad6] px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Status</label>
                <select
                  value={formState.status}
                  onChange={(e) =>
                    setFormState({ ...formState, status: e.target.value as ActivityStatus })
                  }
                  className="w-full rounded-lg border border-[#d4dad6] px-3 py-2 bg-white"
                >
                  <option value="draft">Draf</option>
                  <option value="active">Aktif</option>
                  <option value="closed">Ditutup</option>
                  <option value="cancelled">Dibatalkan</option>
                </select>
              </div>
              {formError && <p className="text-[#b91c1c] font-medium">{formError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg border border-[#d4dad6] bg-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-[#0066a1] text-white font-medium"
                >
                  Simpan Kegiatan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {assignTarget && (
        <div className="fixed inset-0 z-50 bg-[#141a17]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#d4dad6] rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#d4dad6] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">Penugasan Petugas Lapangan</h2>
                <p className="text-[11px] font-mono-tabular text-[#424a45]">
                  {assignTarget.activityCode} — {assignTarget.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="p-1.5 rounded hover:bg-[#eceee9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 max-h-[60vh] overflow-y-auto">
              {workers?.map((w) => {
                const checked = selectedWorkerIds.includes(w.id);
                return (
                  <label
                    key={w.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#d4dad6] hover:bg-[#f6f7f5] cursor-pointer text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleWorker(w.id)}
                        className="w-4 h-4 accent-[#0066a1]"
                      />
                      <div>
                        <div className="font-medium">{w.name}</div>
                        <div className="text-[11px] text-[#424a45] font-mono-tabular">
                          {w.mitraId || '-'} · {w.googleEmail}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] ${w.isActive ? 'text-[#15803d]' : 'text-[#b91c1c]'}`}
                    >
                      {w.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </label>
                );
              })}
            </div>
            <div className="px-5 py-3.5 border-t border-[#d4dad6] flex justify-end gap-2 bg-[#f6f7f5]">
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#d4dad6] bg-white text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={assignMutation.isPending}
                onClick={handleSaveAssignments}
                className="px-4 py-2 rounded-lg bg-[#0066a1] text-white text-xs font-medium"
              >
                Simpan Penugasan
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
