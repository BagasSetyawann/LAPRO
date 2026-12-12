# Ready-to-Paste Copy, Meta Tags, and Off-Site Entity Updates

## 1. Fix Broken `og:image`, Missing `<link rel="canonical">`, and Duplicate `index.html` Links on `landing.html`

Add inside `<head>` of `frontend/public/landing.html`:

```html
<link rel="canonical" href="https://lapro-iota.vercel.app/landing.html" />
<meta property="og:url" content="https://lapro-iota.vercel.app/landing.html" />
<meta property="og:image" content="https://lapro-iota.vercel.app/share.jpg" />
<meta name="twitter:title" content="LAPRO — Aplikasi Dokumentasi Lapangan BPS Parigi Moutong" />
<meta name="twitter:description" content="Dokumentasi kegiatan statistik lapangan offline-first dengan kamera internal, watermark otomatis, GPS, dan SHA-256 untuk BPS Satker 7208." />
<meta name="twitter:image" content="https://lapro-iota.vercel.app/share.jpg" />
```

Replace relative `href="index.html"` CTA links in `landing.html`, `privacy.html`, and `terms.html` with `href="/"` so crawlers do not index duplicate `/index.html` vs `/`.

Add `<link rel="canonical" ...>` to:
- `frontend/public/privacy.html`: `<link rel="canonical" href="https://lapro-iota.vercel.app/privacy.html" />`
- `frontend/public/terms.html`: `<link rel="canonical" href="https://lapro-iota.vercel.app/terms.html" />`
- `frontend/public/mobile-google-auth.html`: `<meta name="robots" content="noindex, nofollow" />`

## 2. Explicit `<img>` Width/Height Attributes on `landing.html` (Eliminates CLS Risk)

`page_checks.py` flagged 8 of 8 SVG icons in `landing.html` missing explicit `width` and `height` attributes (`android.svg`, `postgresql.svg`, `leaflet.svg`, `google.svg`, `typescript.svg`). Add explicit intrinsic attributes, e.g.:

```html
<img src="assets/icons/android.svg" alt="Android" width="24" height="24" />
```

## 3. Above-the-Fold Answer Block / Entity Clarity Upgrade for `landing.html`

Current hero paragraph is concise (18 words), leaving `landing.html` at 277 total words without explaining the full acronym **Sistem Laporan Kegiatan Produksi (LAPRO)** on the main landing page (it currently only appears in `privacy.html`).

**Proposed Hero Subheadline + Direct Answer Block (Indonesian, verified facts only):**

```html
<p class="hero-lead">
  <strong>LAPRO (Sistem Laporan Kegiatan Produksi)</strong> adalah aplikasi Android <em>offline-first</em> dan dashboard pemeriksaan terpusat untuk mitra statistik dan Admin Kabupaten <strong>BPS Kabupaten Parigi Moutong (Satker 7208)</strong>—mendukung kamera internal, watermark otomatis, koordinat GPS, hash SHA-256, peta Leaflet, dan akses object storage privat berbatas waktu 15 menit.
</p>
```

## 4. Off-Site Entity & Domain Trust Updates (`parigimoutongkab.bps.go.id`)

- **Why:** In WebSearch (`"LAPRO" "BPS Kabupaten Parigi Moutong"` and `"parigimoutongkab.bps.go.id" LAPRO`), search engines currently confuse `"LAPRO"` with the national complaint portal **SP4N-LAPOR!** because `lapro-iota.vercel.app` is unindexed and `parigimoutongkab.bps.go.id` has no public reference linking to LAPRO.
- **Recommended Off-Site Actions (Surface: Off-Site Accounts / Hosting/DNS):**
  1. **Custom Official Subdomain (Recommended):** Point an official BPS subdomain (e.g., `lapro.parigimoutongkab.bps.go.id` — `TO CONFIRM` with BPS IT/Satker 7208) to Vercel instead of relying solely on `lapro-iota.vercel.app`, and consolidate `www.` vs apex redirects.
  2. **Official Cross-Link:** Add a brief mention or portal link from `https://parigimoutongkab.bps.go.id` (e.g., internal links/aplikasi pegawai page) citing **LAPRO — Sistem Laporan Kegiatan Produksi (Satker 7208)** so search and AI grounding associate `"LAPRO"` + `"BPS Kabupaten Parigi Moutong"` with the real system instead of SP4N-LAPOR!.
