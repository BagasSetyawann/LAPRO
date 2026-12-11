import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useAdminPhotos } from '../api/hooks';
import { AdminLayout } from '../components/AdminLayout';
import { PhotoDetailModal } from '../components/PhotoDetailModal';
import { VerificationBadge } from '../components/StatusBadge';

export function ReviewsPage() {
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const { data: pendingRes, isLoading } = useAdminPhotos({
    verificationStatus: 'pending',
    uploadStatus: 'uploaded',
    limit: 50,
  });

  const pendingPhotos = pendingRes?.data ?? [];

  return (
    <AdminLayout
      title="Antrean Pemeriksaan"
      subtitle="Dokumentasi yang telah diterima server dan menunggu persetujuan atau penolakan Admin Kabupaten."
    >
      <div className="space-y-4">
        <div className="bg-white border border-[#d4dad6] rounded-xl p-4 flex items-center justify-between text-xs">
          <div className="font-medium">
            Antrean Menunggu Pemeriksaan:{' '}
            <span className="font-mono-tabular font-semibold text-[#0066a1]">
              {pendingPhotos.length} foto
            </span>
          </div>
          <div className="text-[#424a45]">
            Klik item untuk membandingkan foto asli vs watermark serta mencatat keputusan.
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 bg-white border border-[#d4dad6] rounded-xl text-xs text-[#424a45]">
            Memuat antrean pemeriksaan...
          </div>
        ) : pendingPhotos.length === 0 ? (
          <div className="p-10 bg-white border border-[#d4dad6] rounded-xl text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-[#15803d] mx-auto" />
            <div className="text-sm font-semibold">Semua Dokumentasi Sudah Diperiksa</div>
            <p className="text-xs text-[#424a45]">
              Tidak ada foto berstatus menunggu pemeriksaan saat ini.
            </p>
          </div>
        ) : (
          <div className="bg-white border border-[#d4dad6] rounded-xl divide-y divide-[#d4dad6]">
            {pendingPhotos.map((p) => (
              <div
                key={p.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#f6f7f5]/60"
              >
                <div className="flex items-center gap-4 min-w-0">
                  {p.thumbnailUrl ? (
                    <img
                      src={p.thumbnailUrl}
                      alt={p.activity.name}
                      className="w-24 h-16 object-cover rounded-lg border border-[#d4dad6] shrink-0"
                    />
                  ) : (
                    <div className="w-24 h-16 rounded-lg bg-[#eceee9] shrink-0" />
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono-tabular font-semibold text-[#0066a1]">
                        {p.activity.activityCode}
                      </span>
                      <VerificationBadge status={p.verificationStatus} />
                      {p.gpsAccuracy > 30 && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] border border-[#f59e0b]/40">
                          Akurasi ±{p.gpsAccuracy.toFixed(0)}m
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-semibold truncate">{p.activity.name}</div>
                    <div className="text-[11px] text-[#424a45] font-mono-tabular">
                      {p.user.name} · {new Date(p.capturedAt).toLocaleString('id-ID')} ·{' '}
                      {p.latitude.toFixed(5)}, {p.longitude.toFixed(5)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPhotoId(p.id)}
                  className="px-4 py-2 rounded-lg bg-[#0066a1] hover:bg-[#005282] text-white text-xs font-medium shrink-0"
                >
                  Periksa Sekarang
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <PhotoDetailModal photoId={selectedPhotoId} onClose={() => setSelectedPhotoId(null)} />
    </AdminLayout>
  );
}
