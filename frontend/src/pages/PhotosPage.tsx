import { useState } from 'react';
import { Archive } from 'lucide-react';
import { apiClient, extractErrorMessage } from '../api/client';
import { useActivities, useAdminPhotos, useUsers } from '../api/hooks';
import { AdminLayout } from '../components/AdminLayout';
import { PhotoDetailModal } from '../components/PhotoDetailModal';
import { VerificationBadge } from '../components/StatusBadge';
import { UploadStatus, VerificationStatus } from '../types/api';

function getMonthBounds(ym: string): { from: string; to: string } {
  const [yStr, mStr] = ym.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return { from: '', to: '' };
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    from: `${yStr}-${mStr}-01`,
    to: `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function PhotosPage() {
  const [activityId, setActivityId] = useState('');
  const [userId, setUserId] = useState('');
  const [month, setMonth] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [uploadStatus, setUploadStatus] = useState<UploadStatus | ''>('');
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus | ''>('');
  const [page, setPage] = useState(1);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);

  const handleDownloadZip = async () => {
    setZipError(null);
    setDownloadingZip(true);
    try {
      const response = await apiClient.get<Blob>('/admin/reports', {
        params: {
          format: 'zip',
          photoType: 'watermarked',
          activityId: activityId || undefined,
          userId: userId || undefined,
          verificationStatus: verificationStatus || undefined,
          ...(month
            ? { month }
            : {
                dateFrom: dateFrom || undefined,
                dateTo: dateTo || undefined,
              }),
        },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(response.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LAPRO_7208_Foto_${month || new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setZipError(extractErrorMessage(err));
    } finally {
      setDownloadingZip(false);
    }
  };

  const { data: activitiesRes } = useActivities({ page: 1 });
  const { data: workers } = useUsers({ role: 'field_worker' });
  const { data: photosRes, isLoading } = useAdminPhotos({
    activityId: activityId || undefined,
    userId: userId || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    uploadStatus: uploadStatus || undefined,
    verificationStatus: verificationStatus || undefined,
    page,
    limit: 12,
  });

  const totalPages = photosRes?.meta?.totalPages ?? 1;

  return (
    <AdminLayout
      title="Galeri Dokumentasi"
      subtitle="Telusuri dokumentasi lapangan dengan filter server-side, perbandingan foto asli vs watermark, dan unduh ZIP admin."
      actions={
        <button
          type="button"
          disabled={downloadingZip}
          onClick={handleDownloadZip}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0066a1] hover:bg-[#005282] disabled:opacity-50 text-white text-xs font-medium"
        >
          <Archive className="w-4 h-4" />
          <span>{downloadingZip ? 'Menyiapkan ZIP...' : 'Unduh ZIP Foto'}</span>
        </button>
      }
    >
      <div className="space-y-4">
        {zipError && (
          <div className="p-3 rounded-lg bg-[#fee2e2] border border-[#ef4444]/40 text-xs text-[#7f1d1d]">
            {zipError}
          </div>
        )}
        <div className="bg-white border border-[#d4dad6] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-7 gap-3 text-xs">
          <select
            value={activityId}
            onChange={(e) => {
              setActivityId(e.target.value);
              setPage(1);
            }}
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
            onChange={(e) => {
              setUserId(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2 bg-white"
          >
            <option value="">Semua Petugas</option>
            {workers?.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <input
            type="month"
            value={month}
            onChange={(e) => {
              const val = e.target.value;
              setMonth(val);
              if (val) {
                const bounds = getMonthBounds(val);
                setDateFrom(bounds.from);
                setDateTo(bounds.to);
              } else {
                setDateFrom('');
                setDateTo('');
              }
              setPage(1);
            }}
            aria-label="Filter bulan"
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2 bg-white"
          />

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              if (e.target.value) setMonth('');
              setPage(1);
            }}
            aria-label="Dari tanggal"
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              if (e.target.value) setMonth('');
              setPage(1);
            }}
            aria-label="Sampai tanggal"
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2"
          />

          <select
            value={uploadStatus}
            onChange={(e) => {
              setUploadStatus(e.target.value as UploadStatus | '');
              setPage(1);
            }}
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2 bg-white"
          >
            <option value="">Semua Status Upload</option>
            <option value="uploaded">Tersinkron</option>
            <option value="initiated">Inisiasi</option>
            <option value="failed">Gagal</option>
          </select>

          <select
            value={verificationStatus}
            onChange={(e) => {
              setVerificationStatus(e.target.value as VerificationStatus | '');
              setPage(1);
            }}
            className="rounded-lg border border-[#d4dad6] px-2.5 py-2 bg-white"
          >
            <option value="">Semua Pemeriksaan</option>
            <option value="pending">Menunggu Periksa</option>
            <option value="accepted">Diterima</option>
            <option value="rejected">Ditolak</option>
          </select>
        </div>

        {isLoading ? (
          <div className="p-8 bg-white border border-[#d4dad6] rounded-xl text-xs text-[#424a45]">
            Memuat dokumentasi...
          </div>
        ) : photosRes?.data.length === 0 ? (
          <div className="p-8 bg-white border border-[#d4dad6] rounded-xl text-xs text-[#424a45] text-center">
            Tidak ada dokumentasi yang cocok dengan kriteria filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {photosRes?.data.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPhotoId(p.id)}
                className="text-left bg-white border border-[#d4dad6] rounded-xl overflow-hidden hover:border-[#0066a1] transition-colors flex flex-col"
              >
                <div className="h-44 bg-[#eceee9] overflow-hidden">
                  {p.thumbnailUrl ? (
                    <img
                      src={p.thumbnailUrl}
                      alt={p.activity.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#424a45]">
                      Belum diunggah
                    </div>
                  )}
                </div>
                <div className="p-4 space-y-1.5 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono-tabular font-semibold text-[#0066a1]">
                      {p.activity.activityCode}
                    </span>
                    <VerificationBadge status={p.verificationStatus} />
                  </div>
                  <div className="text-xs font-semibold text-[#141a17] truncate">
                    {p.user.name}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-[#424a45]">
                    {new Date(p.capturedAt).toLocaleString('id-ID')}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-[#424a45]">
                    {p.latitude.toFixed(5)}, {p.longitude.toFixed(5)} (±{p.gpsAccuracy.toFixed(1)}m)
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between bg-white border border-[#d4dad6] rounded-xl px-4 py-3 text-xs">
            <span>
              Halaman {page} dari {totalPages} ({photosRes?.meta?.total ?? 0} item)
            </span>
            <div className="space-x-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1 rounded border border-[#d4dad6] disabled:opacity-50"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 rounded border border-[#d4dad6] disabled:opacity-50"
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </div>

      <PhotoDetailModal photoId={selectedPhotoId} onClose={() => setSelectedPhotoId(null)} />
    </AdminLayout>
  );
}
