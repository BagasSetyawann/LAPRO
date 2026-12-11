# Panduan Deploy LAPRO 100% Gratis (Neon + Render + Vercel + Android APK)

Sebagian infrastruktur cloud **sudah otomatis dibuat dan diisi data awal** melalui akun Neon Anda (`bagaz6645@gmail.com`):

- **Database Cloud PostgreSQL (Gratis Selamanya)**: Project Neon `lapro-7208` (Region Singapore `aws-ap-southeast-1`, ID `divine-shadow-68548695`).
- **Private Object Storage S3-Compatible (Gratis)**: Bucket privat `lapro-photos` di dalam project `lapro-7208` (sudah berisi 4 sampel foto asli, watermark, & thumbnail).
- **Kredensial Cloud Tersimpan Aman**: Ada di file `backend/.env.neon` di laptop Anda (*otomatis diabaikan oleh `.gitignore`, tidak ikut terunggah ke GitHub*).

---

## Langkah 1 — Upload Kode ke GitHub (1 Kali)

Buat repository baru yang **Private** di https://github.com/new (misalnya bernama `lapro-7208`), lalu jalankan di PowerShell laptop Anda:

```powershell
cd c:\Users\ASUS\Downloads\LAPRO
git add .
git commit -m "LAPRO BPS 7208 siap deploy cloud"
git branch -M main
git remote add origin https://github.com/<username-github-anda>/lapro-7208.git
git push -u origin main
```

> Pastikan file `backend/.env` dan `backend/.env.neon` **tidak ikut masuk git** (keduanya sudah diblokir di [.gitignore](file:///c:/Users/ASUS/Downloads/LAPRO/.gitignore)).

---

## Langkah 2 — Deploy Backend API Gratis di Render.com

1. Buka https://dashboard.render.com dan login memakai akun **GitHub** Anda.
2. Klik **New +** -> **Blueprint** (atau **Web Service**), pilih repo `lapro-7208` -> Render akan membaca [render.yaml](file:///c:/Users/ASUS/Downloads/LAPRO/render.yaml) secara otomatis.
3. Pada layar **Environment Variables**, buka file `backend/.env.neon` di laptop Anda lalu salin nilai berikut:
   - `DATABASE_URL` *(salin dari `.env.neon`)*
   - `AWS_ENDPOINT_URL_S3` *(salin dari `.env.neon`)*
   - `AWS_REGION` *(salin dari `.env.neon`)*
   - `AWS_ACCESS_KEY_ID` *(salin dari `.env.neon`)*
   - `AWS_SECRET_ACCESS_KEY` *(salin dari `.env.neon`)*
   - `APP_URL`: isi sementara `https://lapro-backend-7208.onrender.com` *(sesuaikan dengan URL Render yang didapat setelah selesai deploy)*
   - `FRONTEND_URL`: isi `https://lapro-7208.vercel.app` *(nanti disesuaikan dengan domain Vercel dari Langkah 3)*
4. Klik **Deploy** dan tunggu ±3–5 menit hingga `https://<nama-service>.onrender.com/api/v1/health` mengembalikan `{"success":true,...}`.

> **Catatan Free Tier Render:** Container gratis tidur (*sleep*) setelah 15 menit tanpa trafik; permintaan pertama setelah tidur perlu ±20–40 detik untuk bangun otomatis.

---

## Langkah 3 — Deploy Dashboard Web Gratis di Vercel

1. Buka https://vercel.com/new dan login dengan akun **GitHub** Anda -> **Import** repo `lapro-7208`.
2. Atur konfigurasi proyek berikut:
   - **Root Directory**: klik **Edit** -> pilih **`frontend`**
   - **Framework Preset**: **Vite**
3. Buka bagian **Environment Variables** dan tambahkan:
   - `VITE_API_BASE_URL` = `https://<url-backend-render-anda>.onrender.com/api/v1`
   - `VITE_GOOGLE_CLIENT_ID` = `876815187833-r19le30lekeov11g3q2nlhgkohgeik9k.apps.googleusercontent.com`
4. Klik **Deploy**. Dalam ±1 menit Anda akan mendapat domain HTTPS gratis (mis. `https://lapro-7208.vercel.app`).
   - File [frontend/vercel.json](file:///c:/Users/ASUS/Downloads/LAPRO/frontend/vercel.json) sudah mengatur agar refresh pada `/login`, `/dashboard`, `/map`, dll. tidak pernah error 404.
5. **Sinkronkan CORS di Render**: Jika URL Vercel Anda berbeda dengan `https://lapro-7208.vercel.app`, update variabel `FRONTEND_URL` (dan `APP_URL` jika perlu) di dashboard Render agar CORS backend mengizinkan domain Vercel Anda.

---

## Langkah 4 — Aktifkan Domain di Google OAuth Console

1. Buka https://console.cloud.google.com/apis/credentials (project **LAPRO BPS 7208**).
2. Klik OAuth Client ID `876815187833-r19le30lekeov11g3q2nlhgkohgeik9k.apps.googleusercontent.com`.
3. Di bagian **Authorized JavaScript origins**, tambahkan URL Vercel Anda (misalnya `https://lapro-7208.vercel.app`).
4. Pada menu **Audience / OAuth consent screen**, klik **Publish App** (atau tambahkan email Mitra Statistik pada **Test Users** hingga maksimal 100 akun jika masih mode Testing).

---

## Langkah 5 — Build Aplikasi Android (.apk) untuk Mitra Statistik

1. Buka [mobile/lib/core/constants.dart](file:///c:/Users/ASUS/Downloads/LAPRO/mobile/lib/core/constants.dart) dan ganti `defaultApiBaseUrl` ke URL HTTPS backend Render Anda:
   ```dart
   static const String defaultApiBaseUrl = 'https://<url-backend-render-anda>.onrender.com/api/v1';
   ```
   *(Atau petugas juga bisa mengubah alamat API langsung dari kotak input di halaman Login aplikasi).*
2. Build APK rilis dari terminal:
   ```powershell
   cd c:\Users\ASUS\Downloads\LAPRO\mobile
   C:\flutter\bin\flutter.bat build apk --release
   ```
3. File APK keluar di `mobile/build/app/outputs/flutter-apk/app-release.apk` dan siap dibagikan kepada Mitra Statistik Kabupaten Parigi Moutong.
