# Prioritized SEO Action Plan — `lapro-iota.vercel.app`

**Audit Date:** 2026-12-12 | **Current SEO Health Score:** 41 / 100 | **30-Day Recheck Target:** `2027-01-11`

---

## Quick Wins (Days 1–7)

### 1. Confirm Public-vs-Private Indexing Architecture (`TO CONFIRM`)
- **Priority:** Critical | **Surface:** `Codebase/CMS` | **Effort:** Low
- **First-Principle Observation:** Root `/` renders an empty 731-byte CSR login shell while the real 19.7 KB product overview sits orphaned at `/landing.html`.
- **Action:** Choose **Option 1** (keep `/landing.html`, `/privacy.html`, `/terms.html` public—or move `/landing.html` to `/` and `/login` + `/dashboard` to `noindex`) or **Option 2** (strict internal-only Satker 7208 app with `Disallow: /` and `X-Robots-Tag: noindex`).
- **Unblocks / Depends On:** Unblocks `robots.txt`, `sitemap.xml`, `llms.txt`, and `canonical` deployment.
- **Verify / Falsify Check:** Documented architectural choice confirmed by Satker 7208 admin; fails if private `/dashboard` routes remain indexable without `noindex`.
- **Leading Indicator:** Zero unintended `/login` or `/mobile-google-auth.html` URLs in `sitemap.xml`.

### 2. Exclude SEO & Discovery Files from `frontend/vercel.json` Catch-All Rewrite
- **Priority:** Critical | **Surface:** `Codebase/CMS` | **Effort:** Low
- **First-Principle Observation:** `/robots.txt`, `/sitemap.xml`, `/llms.txt`, and nonexistent paths currently return HTTP `200 text/html` (`index.html`), causing `sitemap_discovery.py` and `agentic_check.py` to fail.
- **Action:** Apply the updated rewrite regex and static files from [03-robots-and-llms.txt](file:///c:/Users/ASUS/Downloads/LAPRO/lapro-iota.vercel.app-audit/fixes/03-robots-and-llms.txt).
- **Unblocks / Depends On:** Depends on Action 1; unblocks Googlebot & AI crawler discovery.
- **Verify / Falsify Check:** `curl -I https://lapro-iota.vercel.app/robots.txt` returns `200 text/plain`; `/sitemap.xml` returns `200 application/xml`; `/llms.txt` returns `200 text/markdown`.
- **Leading Indicator:** `sitemap_discovery.py` reports `found: 3 URLs` with `valid: true`.

### 3. Fix Orphaned `/landing.html`, Missing `<link rel="canonical">`, and `index.html` Link Split
- **Priority:** Critical | **Surface:** `Codebase/CMS` | **Effort:** Low
- **First-Principle Observation:** `crawl_site.py` only discovered `1` URL (`/`) because `/` has `0` links in raw HTML and `/landing.html` links back to `index.html`.
- **Action:** Connect `/` to `/landing.html` (or promote `landing.html` to `/`), add self-referencing `<link rel="canonical">` on `/landing.html`, `/privacy.html`, `/terms.html`, replace `href="index.html"` with `href="/"`, and add `<meta name="robots" content="noindex, nofollow">` on `/mobile-google-auth.html`.
- **Unblocks / Depends On:** Unblocks indexation of `/landing.html`, `/privacy.html`, `/terms.html`.
- **Verify / Falsify Check:** Re-run `crawl_site.py` and confirm `pages_crawled >= 3`; `page_checks.py` confirms `canonical_status == "ok"`.
- **Leading Indicator:** `site:lapro-iota.vercel.app` begins indexing `/landing.html` within 7–14 days.

### 4. Fix Relative `og:image`, SVG Dimensions, and Deploy Verified JSON-LD
- **Priority:** High | **Surface:** `Codebase/CMS` | **Effort:** Low
- **First-Principle Observation:** `parse_html.py` found `0` JSON-LD blocks across the site, relative `og:image="share.jpg"`, and `8/8` SVG `<img>` icons missing `width`/`height` on `/landing.html`.
- **Action:** Paste [01-organization-schema.jsonld](file:///c:/Users/ASUS/Downloads/LAPRO/lapro-iota.vercel.app-audit/fixes/01-organization-schema.jsonld) and [02-webapp-schema.jsonld](file:///c:/Users/ASUS/Downloads/LAPRO/lapro-iota.vercel.app-audit/fixes/02-webapp-schema.jsonld) into `landing.html`, update `og:image` to `https://lapro-iota.vercel.app/share.jpg`, and add `width`/`height` attributes to all 8 SVG tags per [05-copy-and-offsite.md](file:///c:/Users/ASUS/Downloads/LAPRO/lapro-iota.vercel.app-audit/fixes/05-copy-and-offsite.md).
- **Unblocks / Depends On:** Unblocks entity disambiguation and prevents image CLS.
- **Verify / Falsify Check:** `page_checks.py` reports `jsonld_blocks: 2`, `jsonld_invalid: 0`, and `images.missing_dimensions: 0`.
- **Leading Indicator:** Clean Rich Results Test validation with zero schema errors.

---

## Strategic Investments (Weeks 2–8)

### 5. Establish Official Institutional Grounding (`parigimoutongkab.bps.go.id` / Official Subdomain)
- **Priority:** High | **Surface:** `Off-Site Accounts` / `Hosting/DNS` | **Effort:** Medium
- **First-Principle Observation:** Search engines currently confuse `"LAPRO" "BPS Kabupaten Parigi Moutong"` with **SP4N-LAPOR!** because `lapro-iota.vercel.app` is unindexed and `parigimoutongkab.bps.go.id` does not reference it.
- **Action:** Add an authoritative link/mention on `parigimoutongkab.bps.go.id` (or migrate LAPRO to an official `bps.go.id` subdomain `TO CONFIRM`), consolidate `www.` -> apex `308` redirect, and add the full acronym **Sistem Laporan Kegiatan Produksi (LAPRO)** above the fold on `/landing.html`.
- **Unblocks / Depends On:** Depends on Action 1 & Action 4; unblocks brand entity authority and backlink trust.
- **Verify / Falsify Check:** `transport_check.py` reports `redirects.www.same_final_url: true`; WebSearch no longer misidentifies LAPRO as SP4N-LAPOR!.
- **Leading Indicator:** `parigimoutongkab.bps.go.id` or `lapro` domain appears in brand WebSearch results.

### 6. Bundle 12 Render-Blocking CSS Files, Add Security Headers, and Code-Split React Admin JS
- **Priority:** Medium | **Surface:** `Codebase/CMS` | **Effort:** Medium
- **First-Principle Observation:** `/landing.html` loads 12 sequential stylesheets (`preload_check.py: 50`), `/` ships a 611,134 B JS bundle for a login page, and `transport_check.py` flagged missing CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy`.
- **Action:** Bundle/inline critical CSS on `/landing.html`, lazy-load heavy admin routes (`/map`, `/reports`, `/dashboard`) via `React.lazy()`, set immutable caching on `/assets/*`, and add security headers in `frontend/vercel.json`.
- **Unblocks / Depends On:** Improves lab/field LCP & INP and hardens admin dashboard transport security.
- **Verify / Falsify Check:** `transport_check.py` confirms all 5 security headers pass; `/landing.html` stylesheet requests drop from `12` to `<= 2`.
- **Leading Indicator:** Reduced initial JS bytes transferred on `/login` and improved `preload_check.py` score (`>= 75`).

### 7. Expand Enumerator Guides & Connect Google Search Console / PSI Field Telemetry
- **Priority:** Medium | **Surface:** `Codebase/CMS` & `Off-Site Accounts` | **Effort:** Medium
- **First-Principle Observation:** Enumerators (PCL/PML) searching onboarding, Ubinan/KSA photo rules, or LAPRO vs FASIH differences have thin coverage, and no GSC/PSI/CrUX telemetry is connected.
- **Action:** Add a concise Satker 7208 enumerator onboarding guide and LAPRO-vs-FASIH comparison block on `/landing.html`, update meta descriptions from [04-titles-and-descriptions.csv](file:///c:/Users/ASUS/Downloads/LAPRO/lapro-iota.vercel.app-audit/fixes/04-titles-and-descriptions.csv), and verify the site in Google Search Console.
- **Unblocks / Depends On:** Depends on Action 2 & Action 3.
- **Verify / Falsify Check:** `parse_html.py` shows `word_count >= 350` on `/landing.html`; GSC property shows verified sitemap submission.
- **Leading Indicator:** GSC impressions and field `LCP` / `INP` / `CLS` metrics populate.

---

## 30-Day Recheck Protocol (Target Date: `2027-01-11`)

1. **Indexation & Edge Routing Check:**
   - Run `curl -I` on `/robots.txt`, `/sitemap.xml`, `/llms.txt`, and `/nonexistent-seo-check-404` to confirm proper MIME types and 404/noindex handling.
   - Run `sitemap_discovery.py` and `crawl_site.py` to confirm all public URLs are discovered cleanly.
2. **Search & Entity Grounding Recheck (Re-run all 6 WebSearch Proxy queries):**
   - `site:lapro-iota.vercel.app` (Success threshold: `>= 1` indexed public page if Option 1 chosen, or `0` if Option 2 strict private chosen)
   - `"LAPRO" "BPS Kabupaten Parigi Moutong"` (Success threshold: no longer conflated with SP4N-LAPOR!)
   - `"parigimoutongkab.bps.go.id" LAPRO`
   - `"BPS Kabupaten Parigi Moutong" "Satker 7208"`
   - `dashboard dokumentasi kegiatan statistik lapangan BPS`
   - `aplikasi monitoring survei lapangan BPS`
3. **Structured Data & On-Page Verification:**
   - Validate `/landing.html` in Google Rich Results Test / Schema.org Validator (`GovernmentOrganization` + `WebApplication` valid, 0 errors).
   - Re-run `transport_check.py`, `page_checks.py`, and `agentic_check.py --ua-matrix` to confirm SEO Health Score progression toward **75+ / 100**.
