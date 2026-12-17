# ESC.vn Mini Build — checkpoint 2026-12-17

Status: **PARTIAL / feature gates OFF**. Do not claim DONE from CI alone.
Source writes: bypass. Code mode: auto-build. Target: esc.vn + admin.esc.vn.
Read full `ngocnhanvo/knowledge@main` and linked operating rules first.

## Fixed and deployed

- WordPress Post/Product revision journal, no ordinary draft events; snapshot ACK cannot delete concurrent edits. PHP runtime already deployed; preserve it.
- Astro: corrected ESC Table `meta.api=Product` dependency identity, using hydrated `_id` or `key`, **never** the REST-only `api-key`. Reject conflicting IDs and unresolved slug references. Commit `03f72786b94002151004cf148256168e627b743d` (preceding commits `8c6bad1`, `87642ce`).
- Astro Mini QA: https://github.com/ngocnhanvo/escvn-actions/actions/runs/50022282306 — SUCCESS, attempt 2. First attempt failed on a legacy test fixture that incorrectly supplied Product `api-key`; fixture corrected; code remained fail-closed.
- Full production build, same existing signed VPS/FTPS pipeline: https://github.com/webnvnesc/vps-buildweb/actions/runs/50022853669 — SUCCESS, `astro build` stage about 24s, signed ZIP / upload / live release SHA and homepage QA PASS. Source SHA above. Dispatch bridge https://github.com/webnvnesc/vps-buildweb/actions/runs/50022826733 — SUCCESS.
- Production SSG audit: https://github.com/webnvnesc/vps-buildweb/actions/runs/50023172269 — SUCCESS.
  - 151 cached SSG WP pages; 150 HTML markers; 13 SSR pages.
  - Pages marked `unsupported` fell **69 -> 7** after real Full production build (62 recovered).
  - 74 Product table sources and 2 Post sources.
  - Of 338 Product rows, 322 have valid _id/key, 16 have none; zero mismatches.
  - Five standalone HTML routes are still outside SSG manifest coverage.
- Further reasons audit: https://github.com/webnvnesc/vps-buildweb/actions/runs/50023533940 — SUCCESS:
  - `lich-su-mua-hang`, `products`, `san-pham`: no declarative contents metadata (3).
  - `domain-pricing` and `bang-gia-ten-mien-esc-2`: 8 unresolved Product-linked rows each (2).
  - `dns-shield`, `vibe-host`: dynamic HTML (2); these pages have actual WooCommerce Product prices, so must not be declared independent without proof.
- Extra inspection https://github.com/webnvnesc/vps-buildweb/actions/runs/50023682724 — shows all 16 unresolved domain rows share `api-register,api-register-hover,api-register-sale,api-renew,api-renew-hover,api-renew-sale,key,keyAPI,tld`. Do not assume these rows are Woo Product independent without proving the transformer/renderer behavior.
- Missing WordPress SSG route: `ten-mien-moi-on-ad-ap`, apparently superseded by authored `src/pages/ten-mien-moi/index.astro`.
- Unmapped standalone HTML: `404.html`, `500.html`, `ban-do-ho-kinh-doanh/index.html`, `tao-cv-truc-tuyen/builder/index.html`, `ten-mien-moi/index.html`.

## Current implementation / remaining blockers

- `ngocnhanvo/escvn-php@master`: journal, signed Mini activation, UI gating already exists.
- `ngocnhanvo/escvn-astro@master`: `src/lib/wordpress/miniBuildMetadata.ts`, `scripts/esc-product-mini.mjs`. Product Mini renderer currently updates JSON/assets, **not every dependent SSG HTML**.
- `webnvnesc/vps-buildweb@main`: `scripts/esc-mini-manifest.py`, `scripts/esc-direct-worker.py`, `scripts/esc-production-release.py`, signed unzip/rollback, `scripts/esc-mini-inspect.py`.
- **Post Mini HTML renderer still missing.** Recruitment listing (`Tuyendung_00.astro`) has Post dependencies; avoid ad-hoc regex replacement of arbitrary HTML. Consider a proven Astro component renderer or shared pure markup with stable HTML fragment markers, following PSE's signed/selective pattern.
- **Product Mini SSG HTML renderer missing** for 74 source descriptors; changing Product fields may change pricing/SSL HTML, not just `cms-products.json`. A missing/unknown Product ID is NOT proof that its HTML is unaffected.
- `esc-mini-manifest.py` currently intentionally treats **any** unsupported SSG, absent page marker or unknown standalone HTML as a global blocker to skip. Do not weaken this without per-source AND per-route evidence, signed/immutable baseline, and regression tests.
- Signed Mini publishing allowlist currently JSON + image paths only. Add tightly validated targeted SSG HTML paths and baseline SHA/CMS revision checks in both VPS and PHP activation **before** publishing Post/Product HTML. Keep the existing single signed release and rollback path.
- Important: feature gates remain **OFF**, Full fallback preserved. PHP journal edits, Astro markers, QA and Full production release are NOT production Mini acceptance.

## Acceptance / regression matrix (must all pass)

1. Draft edit -> no build. Published Post outside all proven SSG dependencies -> SKIP, no Astro build, no production write.
2. Published Post in SSG -> Post Mini regenerates exactly the affected HTML fragments/pages, preserves CSS/SEO/layout and other pages; proof from LIVE after signed publication.
3. Product edit -> Product Mini recomputes the original ESC Product mapper and any dependent SSG HTML, with fresh CMS data; do not branch on which product fields changed.
4. Source/SCSS/templates/env/table mappings/pages/unknown source/mixed events -> safe Full fallback.
5. Edits during Mini/Full -> revision journal still preserves new events; old events only ACKed for their own snapshot.
6. Signed SHA allowlist, path traversal / symlink rejection, atomic activation, verification against live URL, rollback on failed QA.
7. Observe actual WP save -> pipeline mode -> new live HTML/JSON SHA/content on esc.vn; separately test concurrent save.
8. Full Build remains the existing 24s-class pipeline with no new global scans in ordinary build.
9. No feature enabled in production until above gates hold. Report evidence & exact source SHAs; no invented PASS.

## Next safe implementation order

1. Inspect exact remaining seven SSG templates and standalones; add explicit page/route source metadata only when independence is proven, not by whitelisting everything.
2. Implement a bounded shared Post HTML renderer with strict fragment markers, parity tests against Full Astro output and fail-closed rules.
3. Extend signed Mini release (PHP + VPS + tests) to permit only derived SSG HTML paths, verify baseline SHA/revision and rollback.
4. Implement Product HTML selective renderer or automatically Full-fallback for products whose SSG HTML cannot be faithfully rendered. Test both PHP and VPS modes.
5. CI -> staged test -> LIVE controlled Product/Post save/rollback -> enable gates only when validated.

Do not stop at this checkpoint if tools allow safe code/test/prod progress; update checkpoint with new evidence.

## Continuation 2026-12-17 16:52 Asia/Ho_Chi_Minh

- New Astro strict non-Woo TLD metadata: `a8b110a8`, `13a8aa71`; CI https://github.com/ngocnhanvo/escvn-actions/actions/runs/50024141333 SUCCESS.
- Added inert per-Table HTML comment boundaries with stable Post/Product identity to `miniBuildMetadata.ts` and `ExtractHTML.astro`: Astro commits `22a37455`, `60f0004f`, `05f77f25`; CI https://github.com/ngocnhanvo/escvn-actions/actions/runs/50024363906 SUCCESS.
- Added bounded paired block parser with SHA and fail-closed Post classification: VPS commits `6148282b`/`055cb13f`; CI https://github.com/webnvnesc/vps-buildweb/actions/runs/50024656051 SUCCESS. The earlier race-before-tests CI attempt failed and is superseded.
- Build-only QA with new Astro fragment markers https://github.com/webnvnesc/vps-buildweb/actions/runs/50024424172 SUCCESS (`deploy_production=false`).
- Second signed Full production deployment https://github.com/webnvnesc/vps-buildweb/actions/runs/50024820118 SUCCESS; request bridge https://github.com/webnvnesc/vps-buildweb/actions/runs/50024794887 SUCCESS. Production source `05f77f254b7bd2220b195cd28abf2ba4f5790f5a`; `astro build` 19s, FTP signature verification/live homepage/sha QA PASS.
- Post-production read-only footprint https://github.com/webnvnesc/vps-buildweb/actions/runs/50024832966 SUCCESS: 7 unsupported WP SSG, 5 unknown standalone HTML, 1 missing WP alias remain. Compiled SSR bundle has 1,636 .mjs files and a chunk containing `Tuyendung_00`, `Banggiatenmien_00`, `Vibehost_00`; this is **not** proof of callable SSR renderers.
- Additional domain shape inspection https://github.com/webnvnesc/vps-buildweb/actions/runs/50025287518 SUCCESS: all 16 legacy TLD rows have `key`, `keyAPI`, `tld` as strings, key equals keyAPI, non-numeric; but 7 unsupported remain, meaning some other unsafe condition may persist.
- **Still NOT DONE:** no fully proven HTML renderer, no signed HTML allowlist in PHP/VPS, no end-to-end Post/Product Mini production test. Keep all Mini feature gates OFF. Do not suggest toggling flags yet.
