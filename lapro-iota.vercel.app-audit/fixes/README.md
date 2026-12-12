# Ready-to-Paste Fix Kit — `lapro-iota.vercel.app`

Generated: `2026-12-12` | Domain: `https://lapro-iota.vercel.app/` | Organization: `BPS Kabupaten Parigi Moutong (Satker 7208)`

## Deployment Files

| File | Target Location | Impact | Ready Status |
|---|---|---|---|
| `01-organization-schema.jsonld` | `<head>` of `frontend/public/landing.html` (inside `<script type="application/ld+json">`) | High | Requires `TO CONFIRM` review (official `sameAs` social URLs omitted) |
| `02-webapp-schema.jsonld` | `<head>` of `frontend/public/landing.html` (inside `<script type="application/ld+json">`) | High | Requires `TO CONFIRM` review (version / Play Store / public vs private URL) |
| `03-robots-and-llms.txt` | `frontend/vercel.json`, `frontend/public/robots.txt`, `frontend/public/sitemap.xml`, `frontend/public/llms.txt` | Critical | Requires `TO CONFIRM` strategic decision (Option 1 Public Landing vs Option 2 Strict Private Disallow) |
| `04-titles-and-descriptions.csv` | `<title>` and `<meta name="description">` in `index.html`, `landing.html`, `privacy.html`, `terms.html` | High | Requires `TO CONFIRM` indexing decision on `/` |
| `05-copy-and-offsite.md` | `landing.html`, `privacy.html`, `terms.html`, `mobile-google-auth.html`, plus `parigimoutongkab.bps.go.id` / DNS | High | Requires `TO CONFIRM` domain & off-site publishing approval |

## TO CONFIRM (Verified-Facts Honesty Gate)

No unverified prices, user counts, ratings, software versions, or unconfirmed social links were invented in any JSON-LD or copy file. Confirm the following with the Satker 7208 / repository owner before publishing:

1. **TO CONFIRM — Public vs Private Indexing Intent:** Decide between **Option 1** (keep `/landing.html`, `/privacy.html`, `/terms.html` public and indexable—or promote `landing.html` to `/` and move the React login dashboard to `/login` or `/app`—while setting `noindex` on `/login`, `/dashboard`, and `/mobile-google-auth.html`) vs **Option 2** (strict internal-only Satker 7208 tool where all routes should return `X-Robots-Tag: noindex, nofollow` and `Disallow: /`).
2. **TO CONFIRM — Official BPS Subdomain Migration:** Confirm whether `lapro-iota.vercel.app` will remain on Vercel's `.vercel.app` subdomain or move to an official `bps.go.id` subdomain (e.g., `lapro.parigimoutongkab.bps.go.id`). Update `canonical`, `sitemap.xml`, `llms.txt`, and JSON-LD `@id`/`url` to match the canonical production host.
3. **TO CONFIRM — Android App Distribution Link & Version:** Confirm whether the Android APK/Google Play listing is public or internal-only, and what `softwareVersion` / `datePublished` to declare in `WebApplication` / `SoftwareApplication` JSON-LD.
4. **TO CONFIRM — Official `sameAs` Social Profiles:** Confirm official social media URLs for BPS Kabupaten Parigi Moutong (YouTube/Instagram/Facebook linked from `parigimoutongkab.bps.go.id`) before adding `sameAs` to `GovernmentOrganization` JSON-LD.
5. **TO CONFIRM — `privacy.html` & `terms.html` Full Legal Contact:** Confirm whether `bps7208@bps.go.id` should be listed directly inside `privacy.html` and `terms.html` as the data controller contact.

## Verification Commands After Deployment

```bash
# 1. Verify robots.txt, sitemap.xml, and llms.txt return text/plain, application/xml, and text/markdown (NOT text/html soft-404)
curl -I https://lapro-iota.vercel.app/robots.txt
curl -I https://lapro-iota.vercel.app/sitemap.xml
curl -I https://lapro-iota.vercel.app/llms.txt

# 2. Verify unknown routes return HTTP 404 (or client/edge 404 + noindex) rather than a silent 200 soft-404
curl -I https://lapro-iota.vercel.app/nonexistent-seo-check-404

# 3. Validate JSON-LD via Google Rich Results Test / Schema.org Validator
```
