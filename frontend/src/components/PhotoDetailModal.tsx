import { useState } from 'react';
import { AlertTriangle, Check, Clock, MapPin, ShieldCheck, X } from 'lucide-react';
import { useAdminPhotoDetail, useReviewPhoto } from '../api/hooks';
import { extractErrorMessage } from '../api/client';
import { reviewFormSchema } from '../schemas/forms';
import { VerificationBadge, UploadStatusBadge } from './StatusBadge';

export function PhotoDetailModal({
  photoId,
  onClose,
}: {
  photoId: string | null;
  onClose: () => void;
}) {
  const { data: photo, isLoading } = useAdminPhotoDetail(photoId);
  const reviewMutation = useReviewPhoto();
  const [viewMode, setViewMode] = useState<'watermarked' | 'original'>('watermarked');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  if (!photoId) return null;

  const submitReview = async (status: 'accepted' | 'rejected') => {
    setFormError(null);
    const parsed = reviewFormSchema.safeParse({ status, notes });
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Input pemeriksaan tidak valid';
      setFormError(msg);
      return;
    }

    try {
      await reviewMutation.mutateAsync({
        photoId,
        status,
        notes: parsed.data.notes?.trim() || undefined,
      });
      setNotes('');
    } catch (err) {
      setFormError(extractErrorMessage(err));
    }
  };

  const activeImageUrl =
    viewMode === 'watermarked'
      ? photo?.watermarkedUrl || photo?.originalUrl
      : photo?.originalUrl || photo?.watermarkedUrl;

  const gpsWarning = Boolean(
    photo && (photo.gpsAccuracy > 30 || photo.metadata?.gpsAccuracyWarning === true),
  );
  const isMockLocation = Boolean(photo?.metadata?.isMockLocation === true);

  return (
    <div className="fixed inset-0 z-50 bg-[#141a17]/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-[#d4dad6] rounded-xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#d4dad6] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#141a17] truncate">
              Detail Dokumentasi Lapangan
            </h2>
            {photo && (
              <p className="text-xs font-mono-tabular text-[#424a45] truncate">
                ID: {photo.id} · {photo.activity.activityCode}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg border border-[#d4dad6] hover:bg-[#eceee9]"
            aria-label="Tutup detail foto"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isLoading || !photo ? (
          <div className="p-10 text-center text-sm text-[#424a45]">Memuat metadata foto...</div>
        ) : (
          <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-7 bg-[#eceee9] p-4 flex flex-col gap-3 border-b lg:border-b-0 lg:border-r border-[#d4dad6]">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-[#d4dad6] bg-white p-1">
                  <button
                    type="button"
                    onClick={() => setViewMode('watermarked')}
                    className={`px-3 py-1 rounded text-xs font-medium ${
                      viewMode === 'watermarked'
                        ? 'bg-[#0066a1] text-white'
                        : 'text-[#141a17] hover:bg-[#f6f7f5]'
                    }`}
                  >
                    Versi Watermark
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('original')}
                    className={`px-3 py-1 rounded text-xs font-medium ${
                      viewMode === 'original'
                        ? 'bg-[#0066a1] text-white'
                        : 'text-[#141a17] hover:bg-[#f6f7f5]'
                    }`}
                  >
                    Foto Asli (Tanpa Ubah)
                  </button>
                </div>
                <span className="text-[11px] text-[#424a45]">
                  Signed URL aktif maks. 15 menit
                </span>
              </div>

              <div className="flex-1 flex items-center justify-center bg-[#141a17] rounded-lg overflow-hidden min-h-[320px]">
                {activeImageUrl ? (
                  <img
                    src={activeImageUrl}
                    alt={`${photo.activity.name} (${viewMode})`}
                    className="max-h-[480px] w-full object-contain"
                  />
                ) : (
                  <div className="text-xs text-white/70 p-6">
                    Berkas foto belum diunggah ke penyimpanan privat.
                  </div>
                )}
              </div>

              <div className="text-[11px] text-[#424a45] bg-white border border-[#d4dad6] rounded-lg p-3">
                Catatan integritas: timestamp, koordinat GPS, watermark, dan hash SHA-256 adalah
                informasi pendukung pemeriksaan dan bukan bukti autentisitas mutlak.
              </div>
            </div>

            <div className="lg:col-span-5 p-5 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <VerificationBadge status={photo.verificationStatus} />
                <UploadStatusBadge status={photo.uploadStatus} />
                {gpsWarning && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#fef3c7] text-[#92400e] border border-[#f59e0b]/40">
                    <AlertTriangle className="w-3 h-3" /> Akurasi GPS &gt; 30m
                  </span>
                )}
                {isMockLocation && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#fee2e2] text-[#7f1d1d] border border-[#ef4444]/40">
                    Mock GPS Terdeteksi
                  </span>
                )}
              </div>

              <dl className="grid grid-cols-1 gap-2.5 text-xs border border-[#d4dad6] rounded-lg p-3.5 bg-[#f6f7f5]">
                <div className="flex justify-between gap-3">
                  <dt className="text-[#424a45]">Kegiatan</dt>
                  <dd className="font-medium text-right">{photo.activity.name}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#424a45]">Petugas</dt>
                  <dd className="font-medium text-right">
                    {photo.user.name} {photo.user.mitraId ? `(${photo.user.mitraId})` : ''}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#424a45] inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Waktu Ambil
                  </dt>
                  <dd className="font-mono-tabular text-right">
                    {new Date(photo.capturedAt).toLocaleString('id-ID')} ({photo.deviceTimezone})
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#424a45]">Diterima Server</dt>
                  <dd className="font-mono-tabular text-right">
                    {photo.serverReceivedAt
                      ? new Date(photo.serverReceivedAt).toLocaleString('id-ID')
                      : '-'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#424a45] inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> Koordinat &amp; Akurasi
                  </dt>
                  <dd className="font-mono-tabular text-right">
                    {photo.latitude.toFixed(6)}, {photo.longitude.toFixed(6)} (±
                    {photo.gpsAccuracy.toFixed(1)} m)
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#424a45] inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> SHA-256
                  </dt>
                  <dd className="font-mono-tabular text-[11px] break-all text-right max-w-[240px]">
                    {photo.fileHash}
                  </dd>
                </div>
              </dl>

              <div className="space-y-2.5 border-t border-[#d4dad6] pt-4">
                <label className="block text-xs font-semibold text-[#141a17]" htmlFor="review-notes">
                  Pemeriksaan Admin Kabupaten
                </label>
                <textarea
                  id="review-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Tulis catatan pemeriksaan (wajib diisi jika menolak dokumentasi)..."
                  className="w-full rounded-lg border border-[#d4dad6] px-3 py-2 text-xs focus:outline-none focus:border-[#0066a1]"
                />
                {formError && <p className="text-xs text-[#b91c1c] font-medium">{formError}</p>}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={reviewMutation.isPending}
                    onClick={() => submitReview('accepted')}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#15803d] hover:bg-[#166534] text-white text-xs font-medium disabled:opacity-60"
                  >
                    <Check className="w-4 h-4" /> Terima Foto
                  </button>
                  <button
                    type="button"
                    disabled={reviewMutation.isPending}
                    onClick={() => submitReview('rejected')}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#b91c1c] hover:bg-[#991b1b] text-white text-xs font-medium disabled:opacity-60"
                  >
                    <X className="w-4 h-4" /> Tolak Foto
                  </button>
                </div>
              </div>

              <div className="space-y-2 border-t border-[#d4dad6] pt-4">
                <h3 className="text-xs font-semibold text-[#141a17]">Riwayat Pemeriksaan</h3>
                {photo.reviews.length === 0 ? (
                  <p className="text-xs text-[#424a45]">Belum ada riwayat pemeriksaan.</p>
                ) : (
                  <ul className="space-y-2">
                    {photo.reviews.map((rev) => (
                      <li
                        key={rev.id}
                        className="border border-[#d4dad6] rounded-lg p-2.5 bg-[#f6f7f5] text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">{rev.reviewer.name}</span>
                          <VerificationBadge status={rev.status} />
                        </div>
                        {rev.notes && <p className="text-[#141a17]">{rev.notes}</p>}
                        <div className="text-[11px] font-mono-tabular text-[#424a45]">
                          {new Date(rev.reviewedAt).toLocaleString('id-ID')}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
