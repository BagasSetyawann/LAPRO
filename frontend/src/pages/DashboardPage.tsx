import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, FileWarning, Layers, Users } from 'lucide-react';
import { useDashboard } from '../api/hooks';
import { AdminLayout } from '../components/AdminLayout';
import { PhotoDetailModal } from '../components/PhotoDetailModal';
import { ActivityStatusBadge, VerificationBadge } from '../components/StatusBadge';

export function DashboardPage() {
  const { data, isLoading, error } = useDashboard();
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);

  const kpis = data?.kpis;

  const kpiCards = [
    { label: 'Total Kegiatan', value: kpis?.totalActivities ?? 0, icon: Layers },
    { label: 'Kegiatan Aktif', value: kpis?.activeActivities ?? 0, icon: Layers },
    { label: 'Petugas Terdaftar', value: kpis?.totalRegisteredWorkers ?? 0, icon: Users },
    { label: 'Petugas Ditugaskan', value: kpis?.assignedWorkers ?? 0, icon: Users },
    { label: 'Dokumentasi Diterima Server', value: kpis?.totalUploadedPhotos ?? 0, icon: CheckCircle2 },
    { label: 'Menunggu Pemeriksaan', value: kpis?.pendingReviewPhotos ?? 0, icon: Clock },
    { label: 'Dokumentasi Diterima', value: kpis?.acceptedPhotos ?? 0, icon: CheckCircle2 },
    { label: 'Dokumentasi Ditolak', value: kpis?.rejectedPhotos ?? 0, icon: FileWarning },
  ];

  return (
    <AdminLayout
      title="Dashboard Pengawasan"
      subtitle="Ringkasan kegiatan lapangan, penugasan mitra, dan status pemeriksaan dokumentasi."
      actions={
        <Link
          to="/reviews"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0066a1] hover:bg-[#005282] text-white text-xs font-medium"
        >
          <span>Periksa Antrean ({kpis?.pendingReviewPhotos ?? 0})</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      }
    >
      {isLoading ? (
        <div className="p-8 bg-white border border-[#d4dad6] rounded-xl text-sm text-[#424a45]">
          Memuat ringkasan KPI Satker 7208...
        </div>
      ) : error ? (
        <div className="p-6 bg-[#fee2e2] border border-[#ef4444]/40 rounded-xl text-sm text-[#7f1d1d]">
          Gagal memuat data dashboard.
        </div>
      ) : (
        <div className="space-y-6">
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4" aria-label="Indikator Utama">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="bg-white border border-[#d4dad6] rounded-xl p-4 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between text-xs text-[#424a45]">
                    <span>{card.label}</span>
                    <Icon className="w-4 h-4 text-[#0066a1]" />
                  </div>
                  <div className="text-2xl font-semibold font-mono-tabular text-[#141a17]">
                    {card.value}
                  </div>
                </div>
              );
            })}
          </section>

          <section className="bg-white border border-[#d4dad6] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#d4dad6] flex items-center justify-between">
              <h2 className="text-sm font-semibold">Rekap Kegiatan Terkini</h2>
              <Link to="/activities" className="text-xs font-medium text-[#0066a1] hover:underline">
                Kelola Semua Kegiatan
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f6f7f5] border-b border-[#d4dad6] text-[#424a45]">
                    <th className="py-2.5 px-4 font-medium">Kode</th>
                    <th className="py-2.5 px-4 font-medium">Nama Kegiatan</th>
                    <th className="py-2.5 px-4 font-medium">Periode</th>
                    <th className="py-2.5 px-4 font-medium">Petugas</th>
                    <th className="py-2.5 px-4 font-medium">Foto</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d4dad6]">
                  {data?.activities.map((act) => (
                    <tr key={act.id} className="hover:bg-[#f6f7f5]/60">
                      <td className="py-3 px-4 font-mono-tabular font-medium">{act.activityCode}</td>
                      <td className="py-3 px-4 font-medium">{act.name}</td>
                      <td className="py-3 px-4 font-mono-tabular text-[#424a45]">
                        {act.startDate} s.d. {act.endDate}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular">{act.workerCount}</td>
                      <td className="py-3 px-4 font-mono-tabular">{act.photoCount}</td>
                      <td className="py-3 px-4">
                        <ActivityStatusBadge status={act.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Dokumentasi Terbaru Masuk</h2>
              <Link to="/photos" className="text-xs font-medium text-[#0066a1] hover:underline">
                Buka Galeri Lengkap
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data?.recentPhotos.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPhotoId(p.id)}
                  className="text-left bg-white border border-[#d4dad6] rounded-xl overflow-hidden hover:border-[#0066a1] transition-colors"
                >
                  <img
                    src={p.thumbnailUrl}
                    alt={p.activityName}
                    className="w-full h-44 object-cover bg-[#eceee9]"
                  />
                  <div className="p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono-tabular text-[#0066a1] font-semibold">
                        {p.activityCode}
                      </span>
                      <VerificationBadge status={p.verificationStatus} />
                    </div>
                    <div className="text-xs font-semibold truncate">{p.workerName}</div>
                    <div className="text-[11px] font-mono-tabular text-[#424a45]">
                      {new Date(p.capturedAt).toLocaleString('id-ID')} · Akurasi ±
                      {p.gpsAccuracy.toFixed(1)}m
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      <PhotoDetailModal photoId={selectedPhotoId} onClose={() => setSelectedPhotoId(null)} />
    </AdminLayout>
  );
}
