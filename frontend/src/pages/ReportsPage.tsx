import { useState } from 'react';
import { Archive, FileSpreadsheet, FileText } from 'lucide-react';
import { apiClient, extractErrorMessage } from '../api/client';
import { useActivities, useReports, useUsers } from '../api/hooks';
import { AdminLayout } from '../components/AdminLayout';
import { VerificationBadge } from '../components/StatusBadge';
import { VerificationStatus } from '../types/api';

export function ReportsPage() {
  const [activityId, setActivityId] = useState('');
  const [userId, setUserId] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus | ''>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [month, setMonth] = useState('');
  const [photoType, setPhotoType] = useState<'watermarked' | 'original' | 'both'>('watermarked');
  const [downloading, setDownloading] = useState<'pdf' | 'excel' | 'zip' | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const { data: activitiesRes } = useActivities({ page: 1 });
  const { data: workers } = useUsers({ role: 'field_worker' });
  const { data: report, isLoading } = useReports({
    activityId: activityId || undefined,
    userId: userId || undefined,
    verificationStatus: verificationStatus || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    month: month || undefined,
  });

  const handleDownload = async (format: 'pdf' | 'excel' | 'zip') => {
    setDownloadError(null);
    setDownloading(format);
    try {
      const response = await apiClient.get<Blob>('/admin/reports', {
        params: {
          format,
          activityId: activityId || undefined,
          userId: userId || undefined,
          verificationStatus: verificationStatus || undefined,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          month: month || undefined,
          photoType,
        },
        responseType: 'blob',
      });

      const ext = format === 'pdf' ? 'pdf' : format === 'excel' ? 'xlsx' : 'zip';
      const suffix = month || new Date().toISOString().slice(0, 10);
      const url = window.URL.createObjectURL(response.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LAPRO_7208_${format === 'zip' ? 'Arsip_Foto' : 'Laporan'}_${suffix}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(extractErrorMessage(err));
    } finally {
      setDownloading(null);
    }
  };

  return (
    <AdminLayout
      title="Laporan & Ekspor Arsip"
      subtitle="Unduh rekap dokumentasi per kegiatan, per petugas, dan status pemeriksaan dalam format PDF, Excel, atau ZIP."
      actions={
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={downloading !== null}
            onClick={() => handleDownload('pdf')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#d4dad6] bg-white hover:bg-[#eceee9] text-xs font-medium"
          >
            <FileText className="w-3.5 h-3.5 text-[#b91c1c]" />
            <span>{downloading === 'pdf' ? 'Mengunduh...' : 'Unduh PDF'}</span>
          </button>
          <button
            type="button"
            disabled={downloading !== null}
            onClick={() => handleDownload('excel')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#d4dad6] bg-white hover:bg-[#eceee9] text-xs font-medium"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#15803d]" />
            <span>{downloading === 'excel' ? 'Mengunduh...' : 'Unduh Excel'}</span>
          </button>
          <button
            type="button"
            disabled={downloading !== null}
            onClick={() => handleDownload('zip')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0066a1] hover:bg-[#005282] text-white text-xs font-medium"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>{downloading === 'zip' ? 'Menyiapkan ZIP...' : 'Unduh ZIP Foto'}</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {downloadError && (
          <div className="p-3 rounded-lg bg-[#fee2e2] border border-[#ef4444]/40 text-xs text-[#7f1d1d]">
            {downloadError}
          </div>
        )}

        <div className="bg-white border border-[#d4dad6] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3 text-xs">
          <select
            value={activityId}
            onChange={(e) => setActivityId(e.target.value)}
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2 bg-white"
          >
            <option value="">Semua Kegiatan</option>
            {activitiesRes?.data.map((a) => (
              <option key={a.id} value={a.id}>
                {a.activityCode} — {a.name}
              </option>
            ))}
          </select>

          <select
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2 bg-white"
          >
            <option value="">Semua Petugas</option>
            {workers?.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <select
            value={verificationStatus}
            onChange={(e) => setVerificationStatus(e.target.value as VerificationStatus | '')}
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2 bg-white"
          >
            <option value="">Semua Status</option>
            <option value="pending">Menunggu Periksa</option>
            <option value="accepted">Diterima</option>
            <option value="rejected">Ditolak</option>
          </select>

          <input
            type="month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              if (e.target.value) {
                setDateFrom('');
                setDateTo('');
              }
            }}
            aria-label="Filter bulan foto"
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2 bg-white"
          />

          <select
            value={photoType}
            onChange={(e) =>
              setPhotoType(e.target.value as 'watermarked' | 'original' | 'both')
            }
            aria-label="Jenis berkas ZIP foto"
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2 bg-white"
          >
            <option value="watermarked">ZIP: Foto Watermark</option>
            <option value="original">ZIP: Foto Asli</option>
            <option value="both">ZIP: Asli + Watermark</option>
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              if (e.target.value) setMonth('');
            }}
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              if (e.target.value) setMonth('');
            }}
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2"
          />
        </div>

        {isLoading || !report ? (
          <div className="p-8 bg-white border border-[#d4dad6] rounded-xl text-xs text-[#424a45]">
            Menyusun rekap laporan...
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white border border-[#d4dad6] rounded-xl p-4">
                <div className="text-xs text-[#424a45]">Total Foto Terfilter</div>
                <div className="text-2xl font-mono-tabular font-semibold mt-1">
                  {report.statusTotals.total}
                </div>
              </div>
              <div className="bg-white border border-[#d4dad6] rounded-xl p-4">
                <div className="text-xs text-[#424a45]">Menunggu Periksa</div>
                <div className="text-2xl font-mono-tabular font-semibold mt-1">
                  {report.statusTotals.pending}
                </div>
              </div>
              <div className="bg-white border border-[#d4dad6] rounded-xl p-4">
                <div className="text-xs text-[#424a45]">Diterima</div>
                <div className="text-2xl font-mono-tabular font-semibold text-[#15803d] mt-1">
                  {report.statusTotals.accepted}
                </div>
              </div>
              <div className="bg-white border border-[#d4dad6] rounded-xl p-4">
                <div className="text-xs text-[#424a45]">Ditolak</div>
                <div className="text-2xl font-mono-tabular font-semibold text-[#b91c1c] mt-1">
                  {report.statusTotals.rejected}
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#d4dad6] rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-[#d4dad6] text-xs font-semibold">
                Rekapitulasi Per Kegiatan
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#f6f7f5] border-b border-[#d4dad6] text-[#424a45]">
                      <th className="py-2.5 px-4">Kode</th>
                      <th className="py-2.5 px-4">Kegiatan</th>
                      <th className="py-2.5 px-4">Petugas</th>
                      <th className="py-2.5 px-4">Total</th>
                      <th className="py-2.5 px-4">Diterima</th>
                      <th className="py-2.5 px-4">Ditolak</th>
                      <th className="py-2.5 px-4">Pending</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d4dad6]">
                    {report.byActivity.map((row) => (
                      <tr key={row.activityId}>
                        <td className="py-2.5 px-4 font-mono-tabular font-semibold">
                          {row.activityCode}
                        </td>
                        <td className="py-2.5 px-4">{row.activityName}</td>
                        <td className="py-2.5 px-4 font-mono-tabular">{row.assignedWorkers}</td>
                        <td className="py-2.5 px-4 font-mono-tabular">{row.totalPhotos}</td>
                        <td className="py-2.5 px-4 font-mono-tabular text-[#15803d]">
                          {row.accepted}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular text-[#b91c1c]">
                          {row.rejected}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular">{row.pending}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-[#d4dad6] rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-[#d4dad6] text-xs font-semibold">
                Rekapitulasi Per Petugas
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#f6f7f5] border-b border-[#d4dad6] text-[#424a45]">
                      <th className="py-2.5 px-4">ID Mitra</th>
                      <th className="py-2.5 px-4">Nama Petugas</th>
                      <th className="py-2.5 px-4">Total Foto</th>
                      <th className="py-2.5 px-4">Diterima</th>
                      <th className="py-2.5 px-4">Ditolak</th>
                      <th className="py-2.5 px-4">Pending</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d4dad6]">
                    {report.byWorker.map((w) => (
                      <tr key={w.userId}>
                        <td className="py-2.5 px-4 font-mono-tabular">{w.mitraId || '-'}</td>
                        <td className="py-2.5 px-4 font-medium">{w.name}</td>
                        <td className="py-2.5 px-4 font-mono-tabular">{w.totalPhotos}</td>
                        <td className="py-2.5 px-4 font-mono-tabular text-[#15803d]">
                          {w.accepted}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular text-[#b91c1c]">
                          {w.rejected}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular">{w.pending}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-[#d4dad6] rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-[#d4dad6] text-xs font-semibold">
                Sampel Baris Dokumentasi ({report.recentRows.length})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#f6f7f5] border-b border-[#d4dad6] text-[#424a45]">
                      <th className="py-2.5 px-4">Kegiatan</th>
                      <th className="py-2.5 px-4">Petugas</th>
                      <th className="py-2.5 px-4">Waktu Ambil</th>
                      <th className="py-2.5 px-4">Koordinat</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d4dad6]">
                    {report.recentRows.map((row) => (
                      <tr key={row.id}>
                        <td className="py-2.5 px-4 font-mono-tabular">{row.activityCode}</td>
                        <td className="py-2.5 px-4">{row.workerName}</td>
                        <td className="py-2.5 px-4 font-mono-tabular">
                          {new Date(row.capturedAt).toLocaleString('id-ID')}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular">
                          {row.latitude.toFixed(5)}, {row.longitude.toFixed(5)}
                        </td>
                        <td className="py-2.5 px-4">
                          <VerificationBadge status={row.verificationStatus} />
                        </td>
                        <td className="py-2.5 px-4 text-[#424a45]">
                          {row.lastReviewNote || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
