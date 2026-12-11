# LAPRO — Laporan Kegiatan Produksi (BPS Kabupaten Parigi Moutong)

Sistem dokumentasi kegiatan statistik lapangan offline-first untuk Mitra Statistik (Android) dan pengawasan Admin Kabupaten (Web Dashboard), dibangun sesuai `project_constitution.md`, `product_functional_specification.md`, dan `technical_architecture_implementation_plan.md`.

## Arsitektur Monorepo

- **`backend/`**: Node.js + Express 4 + TypeScript (`strict: true`) + Prisma ORM (PostgreSQL UUID) + Zod + Sharp + PDFKit + ExcelJS + Archiver + Google Auth Library + S3/Presigned Storage + BullMQ/Local Queue.
- **`frontend/`**: React 18 + Vite SPA + TypeScript (`strict: true`) + Tailwind CSS + TanStack Query + Zustand + `react-leaflet` + Zod + halaman publik `landing.html`.
- **`mobile/`**: Flutter Android offline-first app (`image_picker` kamera internal saja, GPS `geolocator`, watermark non-destruktif terpisah, hash SHA-256, antrean offline, penghapusan lokal hanya setelah `/photos/:id/complete` `200 OK`).
- **`docker-compose.yml`**: Konfigurasi kontainer PostgreSQL 16, Redis 7, dan MinIO (S3-compatible private bucket).

## Akun & Konfigurasi Awal

- **Satuan Kerja Default**: `7208` — **BPS Kabupaten Parigi Moutong**
- **Database PostgreSQL**: `lapro` & `lapro_test` (`postgresql://postgres:bagaz6645@127.0.0.1:5432/lapro`)
- **Admin Kabupaten Awal**: `bagaz6645@gmail.com`
- **Petugas Lapangan Contoh**: `mitra1.7208@gmail.com` (`7208-M001`), `mitra2.7208@gmail.com` (`7208-M002`)
- **Google OAuth Client ID**: `876815187833-r19le30lekeov11g3q2nlhgkohgeik9k.apps.googleusercontent.com`

## Menjalankan Secara Lokal (Tanpa Docker)

Backend sudah dilengkapi adapter `STORAGE_DRIVER=local` (private storage dengan HMAC Signed URL maks. 15 menit) dan `QUEUE_DRIVER=local` agar bisa berjalan langsung memakai PostgreSQL lokal:

```powershell
# Jalankan sekaligus Backend (port 3000) & Frontend (port 5173)
.\start-dev.ps1
```

Atau jalankan terpisah:

```powershell
# 1. Backend
cd backend
$env:PATH = "C:\Program Files\nodejs;$env:PATH"
npm run dev

# 2. Frontend
cd frontend
$env:PATH = "C:\Program Files\nodejs;$env:PATH"
npm run dev
```

Buka di browser:
- Dashboard Admin: `http://localhost:5173/login` (mendukung Google Sign-In maupun Dev Quick-Login saat `NODE_ENV=development`)
- Halaman Publik: `http://localhost:5173/landing.html`

## Menjalankan dengan Docker (Produksi / MinIO + Redis)

1. Jalankan infrastruktur:
   ```bash
   docker compose up -d
   ```
2. Ubah `STORAGE_DRIVER="s3"` dan `QUEUE_DRIVER="bullmq"` pada `backend/.env`.
3. Sinkronkan skema dan seed:
   ```bash
   cd backend
   npx prisma db push
   npx tsx prisma/seed.ts
   ```

## Verifikasi & Pengujian

- **Backend Typecheck & Integration Tests** (`lapro_test`):
  ```powershell
  cd backend
  $env:PATH = "C:\Program Files\nodejs;$env:PATH"
  $env:NO_PROXY = "127.0.0.1,localhost"
  npm run typecheck
  npm test
  ```
- **Frontend Typecheck & Build**:
  ```powershell
  cd frontend
  $env:PATH = "C:\Program Files\nodejs;$env:PATH"
  npm run typecheck
  npm run build
  ```
- **Mobile Flutter Analyze & Unit/Sync Tests**:
  ```powershell
  cd mobile
  $env:NO_PROXY = "127.0.0.1,localhost"
  flutter pub get --offline
  flutter analyze
  flutter test
  ```
