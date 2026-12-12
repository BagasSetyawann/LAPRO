# Full SEO Audit Report — `lapro-iota.vercel.app`

**Audit Date:** 2026-12-12 | **Target URL:** `https://lapro-iota.vercel.app/` | **SEO Health Score:** **41 / 100**  
**Detected Entity / Type:** Government / Agency Field-Operations Web Application & Admin Portal (**LAPRO — Sistem Laporan Kegiatan Produksi**, BPS Kabupaten Parigi Moutong, Satker 7208)

---

## 1. Executive Verdict

`lapro-iota.vercel.app` has a well-crafted 19.7 KB public overview page (`/landing.html`) and two clean legal pages (`/privacy.html`, `/terms.html`), **but none of them are discoverable from the root URL (`/`), from any sitemap, or in search engines today**. Root `/` serves an empty 731-byte client-side React admin login shell (`<div id="root"></div>`, 7 words in raw HTML) that links nowhere to `/landing.html`, while `frontend/vercel.json`'s catch-all SPA rewrite returns HTTP 200 HTML soft-404s for `/robots.txt`, `/sitemap.xml`, `/llms.txt`, and nonexistent paths. As a result, `site:lapro-iota.vercel.app` has **0 indexed pages** in WebSearch, and searching `"LAPRO" "BPS Kabupaten Parigi Moutong"` currently causes search grounding to mistake **LAPRO** for the national complaint portal **SP4N-LAPOR!**.

- **Single Biggest Lever:** Clarify public-vs-private architecture—exclude `robots.txt`, `sitemap.xml`, and `llms.txt` from `frontend/vercel.json`'s catch-all rewrite, connect `/` to `/landing.html` (or promote `/landing.html` to `/` and move the React admin app to `/login`/`/dashboard` with `noindex`), and deploy `GovernmentOrganization` + `WebApplication` JSON-LD with an official link from `parigimoutongkab.bps.go.id`.
- **Top 3 Blockers:**
  1. **Critical:** Vercel SPA rewrite (`frontend/vercel.json`) turns `/robots.txt`, `/sitemap.xml`, `/llms.txt`, and unknown URLs into HTTP 200 `index.html` soft-404s.
  2. **Critical:** `/landing.html`, `/privacy.html`, and `/terms.html` are completely orphaned from `/` (`App.tsx` redirects unauthenticated requests to `/login`) and absent from any `sitemap.xml`.
  3. **High:** Zero JSON-LD structured data, missing `<link rel="canonical">` across all 4 HTML pages, and zero search indexation (`LAPRO` confused with `SP4N-LAPOR!`).

---

## 2. Coverage & Data Limitations

| Metric / Tool | Status | Observed Value / Scope |
|---|---|---|
| Pages Crawled (`crawl_site.py`) | Complete | `1` URL (`https://lapro-iota.vercel.app/`; `crawl_complete: true`) |
| Live HTML Pages Discovered & Audited | Audited | `5` live endpoints (`/`, `/landing.html`, `/privacy.html`, `/terms.html`, `/mobile-google-auth.html`; verified via `vercel.json` + live `fetch_page.py`) |
| Sitemap URLs (`sitemap_discovery.py`) | Broken (Soft-404) | `0` valid URLs (`sitemap.xml`, `sitemap_index.xml`, `sitemap-index.xml`, `wp-sitemap.xml` all returned HTTP 200 HTML) |
| Live Bundled Tools Used | Active | `fetch_page.py`, `render_page.py (--mode never)`, `sitemap_discovery.py`, `crawl_site.py`, `keyword_discover.py`, `transport_check.py`, `page_checks.py`, `parse_html.py`, `content_quality.py`, `agentic_check.py`, `preload_check.py`, `agentic_fix.py`, `WebSearch` |
| Playwright Chromium Rendering / Screenshots | Unavailable | Failed with `net::ERR_CERT_AUTHORITY_INVALID` (Chromium does not trust the sandbox proxy's MITM CA certificate); all DOM/content checks use raw live HTTP responses + local workspace verification |
| Google APIs (`GSC`, `GA4`, `CrUX`, `PSI`) | Unavailable | No credentials configured (`Credential Tier: -1`); real organic traffic, clicks, index coverage, and field CWV (`LCP`, `INP`, `CLS`) are unmeasured |
| Paid SEO / Backlink APIs (`DataForSEO`, `Moz`, `Bing`, `Ahrefs`) | Unavailable | No API keys configured; keyword metrics use strict `null` precision with WebSearch fallback; `commoncrawl_graph.py` timed out (>45s) |

---

## 3. Weighted Score Breakdown

| Category | Weight | Raw Score | Weighted Points | Top Takeaway |
|---|---:|---:|---:|---|
| Technical SEO | 22% | 38 | 8.36 | Fast HTTPS/HSTS edge (`101 ms` TTFB), but SPA rewrite soft-404s `robots.txt`/`sitemap.xml` and orphans `/landing.html`. |
| Content Quality | 23% | 48 | 11.04 | `/landing.html` scores `92` (`0` AI slop), but `/` has `0` visible words without JS and `/landing.html` omits full acronym expansion. |
| On-Page SEO | 20% | 52 | 10.40 | Clean heading hierarchy on `/landing.html`, but `0` canonicals across all pages, relative `og:image`, and `index.html` links. |
| Schema / Structured Data | 10% | 0 | 0.00 | `0` JSON-LD blocks on any page (`GovernmentOrganization` and `WebApplication` missing). |
| Performance (CWV) | 10% | 62 | 6.20 | Brotli + `101 ms` TTFB + clean `bfcache`, offset by `12` blocking CSS files on `/landing.html` and `611 KB` JS bundle on `/`. |
| AI Search Readiness | 10% | 25 | 2.50 | All 9 AI UAs get HTTP 200, but `/` fails P0 no-JS content, `/llms.txt` soft-404s, and WebSearch confuses LAPRO with SP4N-LAPOR!. |
| Images | 5% | 55 | 2.75 | All 8 SVGs on `/landing.html` have `alt` text and `share.jpg` loads (80.5 KB), but 8/8 `<img>` lack `width`/`height`. |
| **Total SEO Health Score** | **100%** | — | **41 / 100** | Exact weighted sum: `41.25` (rounded to `41`). |

---

## 4. Keyword Opportunities & PAA / Questions

> **Data Source:** `WebSearch (zero-paid-tool fallback)` + `keyword_discover.py` (`--autocomplete` disabled). Monthly search volume, keyword difficulty scores, and exact numeric ranks are unmeasured (`null`) without GSC or a paid keyword API.

| Keyword | Cluster | Intent | Est. Difficulty | Opportunity | Current Ranking | Target URL | Recommended Action |
|---|---|---|---|---|---|---|---|
| `lapro bps parigi moutong` | Brand | Navigational | Low (SERP-inferred) | High | Not in top 10 (WebSearch) | `/landing.html` | Index `/landing.html` + JSON-LD + link from `parigimoutongkab.bps.go.id` |
| `lapro satker 7208` | Brand | Navigational | Low (SERP-inferred) | High | Not in top 10 (WebSearch) | `/landing.html` | Highlight Satker 7208 in title/schema & submit `sitemap.xml` |
| `sistem laporan kegiatan produksi lapro` | Brand | Navigational | Low (SERP-inferred) | High | Not in top 10 (WebSearch) | `/landing.html` | Add full acronym expansion to `/landing.html` hero block |
| `dashboard admin bps kabupaten parigi moutong` | Portal Admin | Navigational | Low (SERP-inferred) | Medium | Not in top 10 (WebSearch) | `/landing.html` | Separate public `/landing.html` from `noindex` admin login |
| `aplikasi dokumentasi kegiatan lapangan bps` | Dokumentasi Lapangan | Informational | Medium (SERP-inferred) | High | Not in top 10 (WebSearch) | `/landing.html` | Expand workflow & architecture sections on `/landing.html` |
| `aplikasi dokumentasi lapangan mitra statistik bps` | Dokumentasi Lapangan | Informational | Medium (SERP-inferred) | High | Not in top 10 (WebSearch) | `/landing.html` | Preserve H1 + add PCL/PML onboarding steps |
| `dashboard pengawasan dokumentasi statistik lapangan` | Monitoring Survei | Informational | Medium (SERP-inferred) | Medium | Not in top 10 (WebSearch) | `/landing.html` | Detail admin review workflow & status queue |
| `aplikasi monitoring survei lapangan bps` | Monitoring Survei | Informational | High (SERP-inferred) | Medium | Not in top 10 (WebSearch) | `/landing.html` | Differentiate LAPRO photo verification from national FASIH |
| `dokumentasi kegiatan ubinan ksa bps` | Survei Produksi | Informational | Medium (SERP-inferred) | High | Not in top 10 (WebSearch) | `/landing.html` | Add Ubinan & KSA documentation use-case details |
| `mitra statistik bps parigi moutong` | Mitra Daerah | Informational | Medium (SERP-inferred) | High | Not in top 10 (WebSearch) | `/landing.html` | Cross-link from `parigimoutongkab.bps.go.id` |
| `aplikasi kamera geotagging survei lapangan offline` | Teknologi Offline | Informational | Medium (SERP-inferred) | Medium | Not in top 10 (WebSearch) | `/landing.html` | Highlight internal camera & 30 m GPS warning threshold |
| `watermark otomatis foto kegiatan lapangan` | Teknologi Offline | Informational | Medium (SERP-inferred) | Medium | Not in top 10 (WebSearch) | `/landing.html` | Detail dual-file JPEG + watermarked copy storage |
| `verifikasi integritas foto survei hash sha256` | Keamanan Data | Informational | Low (SERP-inferred) | Medium | Not in top 10 (WebSearch) | `/landing.html` | Link SHA-256 verification section to `/terms.html` |
| `kebijakan privasi lapro bps parigi moutong` | Legal & Trust | Navigational | Low (SERP-inferred) | Medium | Not in top 10 (WebSearch) | `/privacy.html` | Add canonical, Satker 7208 contact & sitemap entry |
| `ketentuan penggunaan lapro satker 7208` | Legal & Trust | Navigational | Low (SERP-inferred) | Medium | Not in top 10 (WebSearch) | `/terms.html` | Add canonical, expanded meta description & sitemap entry |
| `sinkronisasi antrean foto lapangan minim sinyal` | Teknologi Offline | Informational | Low (SERP-inferred) | Medium | Not in top 10 (WebSearch) | `/landing.html` | Document offline sync queue for Parigi Moutong subdistricts |

### PAA & Question-Mining Matrix

> **Data Source:** `Question-mining fallback (live Google PAA box hidden in WebSearch)`

| Question | Source Type | Intent | Funnel | Answered on Site? | Target URL | Ideal Format |
|---|---|---|---|---|---|---|
| Apa kepanjangan dan fungsi aplikasi LAPRO BPS Kabupaten Parigi Moutong? | `inferred_question` | Informational | TOFU | Partial (acronym only on `/privacy.html`) | `/landing.html` | Direct answer block |
| Mengapa akun Google baru belum bisa membuka aplikasi LAPRO? | `inferred_question` | Informational | BOFU | Yes (`/landing.html` FAQ) | `/landing.html` | Direct answer block |
| Apakah dokumentasi lapangan LAPRO bisa berjalan saat offline tanpa sinyal? | `inferred_question` | Informational | MOFU | Yes (`/landing.html` FAQ) | `/landing.html` | Direct answer block |
| Apakah berkas foto asli dokumentasi berubah setelah diberi watermark otomatis? | `inferred_question` | Informational | MOFU | Yes (`/landing.html` FAQ) | `/landing.html` | Direct answer block |
| Apa perbedaan LAPRO dengan aplikasi FASIH BPS? | `inferred_question` | Informational | MOFU | No | `/landing.html` | Comparison table |
| Bagaimana cara akses dan pendaftaran akun mitra statistik pada Satker 7208? | `inferred_question` | Informational | BOFU | Partial | `/landing.html` | How-to steps |
| Mengapa foto dari galeri perangkat tidak diizinkan di LAPRO? | `inferred_question` | Informational | MOFU | Partial (`/terms.html`) | `/terms.html` | Direct answer block |

---

## 5. Competitor / Comparable Portal Snapshot & Content Gap Matrix

**Selection Method:** Official Indonesian BPS portals and regional field-monitoring references surfaced in WebSearch (`parigimoutongkab.bps.go.id`, `bps.go.id` / FASIH ICS, `bpskalbar.id`).

| Dimension | `lapro-iota.vercel.app` | Comparable BPS Portals (`parigimoutongkab.bps.go.id`, `bps.go.id`, `bpskalbar.id`) | Winner |
|---|---|---|---|
| Domain Authority & Trust | Temporary `.vercel.app` subdomain (0 indexed pages) | Official `*.bps.go.id` / verified government domains | Competitors |
| Public Information Architecture | Rich `/landing.html` orphaned behind empty CSR login `/` | Public portal structure with dedicated login/SSO routes | Competitors |
| Technical Crawl Hygiene | `/robots.txt` & `/sitemap.xml` soft-404 as 200 HTML | Standard routing without SPA catch-all collisions | Competitors |
| Technical Feature Transparency | Clear offline/SHA-256/15-min Signed URL specs on `/landing.html` | Broad national CAPI docs (FASIH) or restricted internal docs | `lapro-iota.vercel.app` (once indexed) |

### Content Gap Matrix

1. **High Priority (Low Effort):** Add full acronym **Sistem Laporan Kegiatan Produksi (LAPRO)** + `GovernmentOrganization` JSON-LD + official link from `parigimoutongkab.bps.go.id` so search engines stop conflating LAPRO with SP4N-LAPOR!.
2. **Medium Priority (Medium Effort):** Add a public **Panduan Petugas Lapangan (PCL/PML) & Mitra Statistik Satker 7208** section covering Google account whitelisting, internal camera rules, and GPS 30 m accuracy handling.
3. **Medium Priority (Low Effort):** Add a brief **LAPRO vs FASIH** clarification explaining how LAPRO handles field photo documentation & geotag verification alongside FASIH survey data collection.

---

## 6. AI / Agentic Readiness, Search & Entity Grounding Check, and Off-Site Consistency

### AI & Agentic Readiness (`agentic_check.py --ua-matrix`)
- **WAF / Edge Access:** Pass — all 9 tested user agents (`browser`, `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `Claude-SearchBot`, `Claude-User`, `PerplexityBot`, `Perplexity-User`) received HTTP `200` with `challenged: false`.
- **Root Rendering (`P0` `server-rendered`):** **Fail** — `words_without_js: 8`, `js_shell_marker: true` on `/`.
- **Discovery Files (`P1` `llms-txt`, `P1` `ard-catalog`, `P1` `http-404`):** **Fail / Warn** — `/llms.txt` (`200`, `text/html`, 729 bytes), `/.well-known/ai-catalog.json` (`200`, `text/html`), and `/claude-seo-404-probe-ea1e0f32` (`200`, `text/html`) all hit the SPA soft-404 fallback.

### Search & Entity Grounding Check (WebSearch Proxy)

> **Method:** `Search & Entity Grounding Check (WebSearch Proxy)` | **Tested:** `2026-12-12` | **Recheck:** `2027-01-11`  
> *Disclaimer: Point-in-time directional WebSearch proxy snapshot (paid live assistant scrapers unavailable); LLM answers vary by model, session, and location.*

| Query | Type | Appeared? | Domain Cited? | Sources Cited | Factual Errors / Grounding Result |
|---|---|---|---|---|---|
| `site:lapro-iota.vercel.app` | Brand | No | No | `vercel.app` (unrelated) | 0 indexed pages found. |
| `"LAPRO" "BPS Kabupaten Parigi Moutong"` | Brand | No | No | `parigimoutongkab.go.id`, `bpk.go.id`, `parigimoutongkab.bps.go.id` | Conflated `LAPRO` with `SP4N-LAPOR!`. |
| `"parigimoutongkab.bps.go.id" LAPRO` | Brand | No | No | `parigimoutongkab.bps.go.id`, `bpk.go.id` | Assumed `LAPRO` was a typo for `SP4N-LAPOR!`. |
| `"BPS Kabupaten Parigi Moutong" "Satker 7208"` | Entity | Yes (BPS entity) | No | `parigimoutongkab.bps.go.id` | Verified Satker 7208 address, `bps7208@bps.go.id`, phone `(0450) 2190`; LAPRO unmentioned. |
| `dashboard dokumentasi kegiatan statistik lapangan BPS` | Category | No | No | `bpskalbar.id`, `scribd.com` | LAPRO absent. |
| `aplikasi monitoring survei lapangan BPS` | Use-Case | No | No | `bps.go.id` (FASIH), Google Play | LAPRO absent. |

### Off-Site Entity Consistency Matrix

| Surface / Profile | URL | Links to Site? | Name Match | Facts Status | Gap / Required Action |
|---|---|---|---|---|---|
| Official Agency Portal | `https://parigimoutongkab.bps.go.id/` | No | Split | Aligned | Add official portal reference/link to LAPRO (or migrate LAPRO onto a `bps.go.id` subdomain). |
| Web App Hosting | `https://lapro-iota.vercel.app/` | Yes | Split | Aligned | Unify naming across `/` (`Dashboard Admin`), `/landing.html`, and `/privacy.html` (`Sistem Laporan Kegiatan Produksi`). |

---

## 7. Top Inline Copy-Paste Fixes (Full Kit in `fixes/`)

All deployable files are saved in [fixes/](file:///c:/Users/ASUS/Downloads/LAPRO/lapro-iota.vercel.app-audit/fixes/README.md):
- [01-organization-schema.jsonld](file:///c:/Users/ASUS/Downloads/LAPRO/lapro-iota.vercel.app-audit/fixes/01-organization-schema.jsonld) — `GovernmentOrganization` JSON-LD for BPS Kabupaten Parigi Moutong (Satker 7208)
- [02-webapp-schema.jsonld](file:///c:/Users/ASUS/Downloads/LAPRO/lapro-iota.vercel.app-audit/fixes/02-webapp-schema.jsonld) — `WebApplication` JSON-LD for LAPRO
- [03-robots-and-llms.txt](file:///c:/Users/ASUS/Downloads/LAPRO/lapro-iota.vercel.app-audit/fixes/03-robots-and-llms.txt) — `frontend/vercel.json` catch-all fix + `robots.txt` + `sitemap.xml` + `llms.txt`
- [04-titles-and-descriptions.csv](file:///c:/Users/ASUS/Downloads/LAPRO/lapro-iota.vercel.app-audit/fixes/04-titles-and-descriptions.csv) — Optimized titles & descriptions for all 4 HTML endpoints
- [05-copy-and-offsite.md](file:///c:/Users/ASUS/Downloads/LAPRO/lapro-iota.vercel.app-audit/fixes/05-copy-and-offsite.md) — Canonical/OG fixes, SVG `width`/`height` fixes, hero answer block, and off-site entity updates

**Quick Preview — Fix `frontend/vercel.json` rewrite so `/robots.txt`, `/sitemap.xml`, and `/llms.txt` stop soft-404ing:**

```json
{
  "source": "/((?!assets/|fonts/|favicon\\.svg|share\\.jpg|robots\\.txt|sitemap\\.xml|llms\\.txt).*)",
  "destination": "/index.html"
}
```

**Quick Preview — Add canonical + absolute `og:image` in `frontend/public/landing.html` `<head>`:**

```html
<link rel="canonical" href="https://lapro-iota.vercel.app/landing.html" />
<meta property="og:url" content="https://lapro-iota.vercel.app/landing.html" />
<meta property="og:image" content="https://lapro-iota.vercel.app/share.jpg" />
```

---

## 8. Detailed Category Findings & Supplementary Notes

- **Technical SEO (38/100):** Single-hop HTTP->HTTPS `308`, HSTS `preload` (`max-age=63072000`), and `101 ms` edge TTFB work well. Critical gaps: SPA catch-all soft-404s on `robots.txt`/`sitemap.xml`/`llms.txt`/404s; orphaned `/landing.html`, `/privacy.html`, `/terms.html`; unconsolidated `www.lapro-iota.vercel.app`; missing CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy`.
- **Content Quality (48/100):** `/landing.html` has strong domain precision (`92/100` on `content_quality.py`, `0` AI-slop, `0.852` information density), whereas `/` is a 7-word CSR login shell (`thin_pages_under_300w`), `/landing.html` (`277` words) omits the full name *Sistem Laporan Kegiatan Produksi*, and `/privacy.html` (`83` words) & `/terms.html` (`71` words) lack Satker 7208 contact details.
- **On-Page SEO (52/100):** `lang="id"` and viewport are set everywhere and `/landing.html` has a clean heading outline (`1 H1, 4 H2, 9 H3`), but all 4 URLs miss `<link rel="canonical">`, links point to `index.html` instead of `/`, `/` lacks H1/OG/`noindex`, `/mobile-google-auth.html` lacks `noindex`, and `og:image` is relative (`share.jpg`).
- **Schema / Structured Data (0/100):** `0` JSON-LD blocks anywhere. Deploy `GovernmentOrganization` + `WebApplication` on `/landing.html`. *(Quality Gate note: Google retired FAQ rich results for all sites on May 7, 2026; existing FAQ HTML on `/landing.html` is fine for users, and we do not recommend adding `FAQPage` JSON-LD for SERP rich results.)*
- **Performance / CWV (62/100):** `101 ms` TTFB, Brotli (`br`), and clean `bfcache` (`preload_check.py: 50`), but `/landing.html` blocks rendering with 12 external CSS files, `/` ships a `611,134 B` JS bundle + `44,184 B` CSS for a login screen, and `Cache-Control: max-age=0, must-revalidate` is sent on hashed assets. Real field `LCP`, `INP`, and `CLS` remain unverified without CrUX/PSI keys.
- **Images (55/100):** All 8 SVGs on `/landing.html` have `alt` text and `share.jpg` (`80,481 B`) + `favicon.svg` (`244 B`) load cleanly, but 8/8 `<img>` elements lack `width`/`height` attributes.
- **Supplementary (Backlinks / SXO / Visual):** Common Crawl timed out (>45s) and Moz/Bing APIs are unconfigured; WebSearch shows 0 indexed pages and no link from `parigimoutongkab.bps.go.id`. SXO shows strong product clarity on `/landing.html` that is wasted while `/` drops visitors on a login screen.
