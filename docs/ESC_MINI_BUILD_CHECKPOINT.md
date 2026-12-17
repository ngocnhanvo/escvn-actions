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


## Continuation 2026-12-17 — verified Astro compiler, HTML byte patcher, signed v5 contracts

- Astro source HEAD `c38f1a8631a448bab1e1cf7a48ef51af3264fb17`: a bounded CLI `scripts/esc-fragment-cli-probe.mjs` invokes `scripts/esc-fragment-engine.test.ts` through the Vite/Astro compiler configured in `vitest.mini.engine.config.ts`, **without `astro build`**. It accepts private input/output paths; the CLI fixture renders `Tuyendung_00.astro`. Astro QA https://github.com/ngocnhanvo/escvn-actions/actions/runs/50039091500 **SUCCESS**. Initial attempts using bare Vite or programmatic Astro dev failed (compile plugin omitted; `exports is not defined` and hanging server). These attempts are superseded, not evidence of PASS.
- VPS HEAD `743c0cbf0e608d86352d0c989c94fb5acd97391f`: `scripts/esc-mini-html.py` validates original page marker, paired Table identity and SHA; stages exactly changed fragments while preserving unrelated page bytes; `verify_published_document` independently checks produced overlay. Negative tests cover wrong table/index/kind, stale baseline, marker injection, path traversal, outside-SEO edits, symlinks. CI https://github.com/webnvnesc/vps-buildweb/actions/runs/50039584463 **SUCCESS** for pure patch tests.
- PHP HEAD `be480cdc0d7e6677572fc52103388fc1614d0e83`: `esc-mini-html-guard.php` independently checks HTML scaffold parity, original Page/Block identities, strict SSG path and changed source kind. `esc-mini-activate.php` now supports v5 signed Product+SSG-HTML and Post-only-SSG-HTML, retaining Product v4; source SHA, baseline/new SHA, private atomic stage/rollback and strict path allowlist. Negative + rollback ZIP fixtures tested in https://github.com/ngocnhanvo/escvn-actions/actions/runs/50039488900 — **SUCCESS**. **PHP master source only; production v5 installation not yet verified**.
- VPS production release accepts v5 `kind=posts|products` and bounded `htmlPaths`, validates compiled page identity, declared CMS event IDs, old/new fragment bytes and baseline SHA before reusing the existing FTPS+signed ZIP/PHP release. Product v4 preserved. CI https://github.com/webnvnesc/vps-buildweb/actions/runs/50039891808 — **SUCCESS** including new v5 Post-only, Product+HTML and outside-layout tampering cases. A separate VPS general preflight run failed in unrelated `test_esc_smoke_readiness.py` with repeated fixture HTTP 503; do not count that as production Mini validation. 
- Source must STILL supply **fresh WordPress TablePress data to every affected component**, prove old component render parity against deployed fragment, stage HTML and optional per-page JSON/assets, rebase caches, and verify live HTML SHA after activation. Signed v5 protocol alone is insufficient.
- Full production remains Astro `05f77f254b7bd2220b195cd28abf2ba4f5790f5a` from earlier successful Full build; new compiler/v5 code is not a deployed live Mini proof. 7 unsupported WP pages, 5 unknown standalone routes and 1 missing route block global SKIP. Current default feature gates **OFF**; keep Full fallback.
- **Next objective:** build verified per-table fresh data/renderer orchestration and old-vs-new parity, resolve footprint conservatively, test LIVE with controlled Post and Product changes, then turn on relevant gates. Do NOT claim 100% complete before production evidence.


## Continuation 2026-12-17 19:22+ Asia/Ho_Chi_Minh — LIVE baseline + Post/Product proof

**STATUS: PARTIAL. DO NOT ENABLE MINI GATES.** Do not confuse signed Full production, PHP protocol deployment, Astro CI, or a read-only parity PASS with an actual Mini publish/skip acceptance.

### Deployed and tested
- Original Astro component CLI no `astro build`: `Tuyendung_00`, `Vibehost_00`, batch render; `ngocnhanvo/escvn-actions` run https://github.com/ngocnhanvo/escvn-actions/actions/runs/50046358819 SUCCESS. This uses Vitest as a bounded Vite compiler; no Astro Full build. The compiled SSG HTML old block parity was observed in VPS parity runs.
- Strict paired Post Page JSON + HTML signed Mini v5 overlay, including private staging, baseline/new SHA and signed release allowlist, is verified **off-webroot/read-only**: https://github.com/webnvnesc/vps-buildweb/actions/runs/50047212433 SUCCESS. PHP v5 protocol `esc-mini-activate.php`, `esc-mini-html-guard.php`, `esc-mini-page-data-guard.php` + existing HMAC unzip/delta (six files) **DEPLOYED** using existing signed/FTPS workflow https://github.com/ngocnhanvo/escvn-actions/actions/runs/50047670158 SUCCESS, external HMAC readback `ESC_PHP_UNZIP_V2=PASS paths=6`.
- Added `scripts/esc-mini-post-worker.py` integrated with `esc-direct-worker.py`, locked source SHA/events, conditional Post single-page renderer, signed Mini publication/live HTML+JSON readback/cache rebase/rollback, plus NO_CHANGE checksum receipt; 4 isolated safety unit tests PASS https://github.com/webnvnesc/vps-buildweb/actions/runs/50047317292. **The live controller/service has not been enabled/acceptance tested.** Unknown source revisions, unsupported routes, ambiguous pages still cause FULL.
- Full production latest validated **Astro SHA `c644703cf69dba882aacb66d81c48b919541ee39`**, signed ZIP, FTPS, release SHA, homepage QA PASS at https://github.com/webnvnesc/vps-buildweb/actions/runs/50050969103; `astro build` about **24 s** (preceding Full HEAD `c2c97800449fb8b1e40e505229ae7671bafd3280`, 26 s, https://github.com/webnvnesc/vps-buildweb/actions/runs/50048154039).
- Real Full dependency audit https://github.com/webnvnesc/vps-buildweb/actions/runs/50051344334 SUCCESS: 151 WP SSG pages, 2 Post sources, 74 Product sources; **unsupported WP SSG reduced 7 -> 5**. Astro `src/lib/wordpress/miniBuildMetadata.ts` now accepts ONLY exact nine-field non-Woo legacy TLD static rows with empty `key`/`keyAPI`, after audit identified 16 exact rows. Source fixture + Astro QA https://github.com/ngocnhanvo/escvn-actions/actions/runs/50050014784 SUCCESS. Five remaining WP SSG: `lich-su-mua-hang`, `products`, `san-pham` (missing `contents`); `dns-shield`, `vibe-host` (dynamic page HTML). Plus five unknown authored standalone HTML: `404.html`, `500.html`, `ban-do-ho-kinh-doanh/index.html`, `tao-cv-truc-tuyen/builder/index.html`, `ten-mien-moi/index.html`. Missing WP alias `ten-mien-moi-on-ad-ap`; authored Astro `src/pages/ten-mien-moi-on-ad-ap/index.astro` exists and imports dedicated landing.
- **NEW Product Mini HTML byte parity:** https://github.com/webnvnesc/vps-buildweb/actions/runs/50052245475 reported `ESC_MINI_PRODUCT_PARITY=PASS` for real Kaspersky SSG Table `kaspersky_00` (9 Woo items), original fragment SHA `115113cc9bd8406d5cedcf9ec4cc21ba52811e3fbe7354a5c80acab3f6d86df7` identical to the AstroContainer + registered React SSR renderer (Astro commit `a7345eb87cd76c0beb1c5a12ee12e364c9a691d1`). Overall workflow still **FAIL** because separate Post drift (`html_changed=false,page_json_changed=true`), not a Product pass for all 74 sources.
- **NEW Product Mini v5 private signed overlay proof:** https://github.com/webnvnesc/vps-buildweb/actions/runs/50052815100 **SUCCESS**, staged 3 public client assets plus one signed v5 manifest `data/cms-products.json`, `kaspersky/index.html`, `data/page-kaspersky.json`. It used a synthetic Product title change in a TEMPORARY normalized WP projection, rendered updated Kaspersky HTML from the original component, verified old Full bytes, and passed the production `validate_mini_overlay` allowlist/SHA verifier. No production mutation, FTPS or ZIP activation. VPS `scripts/esc-mini-product-parity.py` new `--stage` mode commits `d415c9ff` / `a3b8530c`; dedicated self-hosted read-only QA workflow `.github/workflows/esc-mini-product-v5-readonly.yml`. This is **not** live Product Mini acceptance or multi-page coverage.
- Product source hydration `scripts/esc-product-mini.mjs` already computes normalized full Woo group+images v4, **without HTML**. New `scripts/esc-mini-refresh-product.mjs` reuses original `transformTableData`, validates immutable row/product IDs and whole normalized products (not per-field), fails closed. VPS `scripts/esc-mini-product-parity.py` dry-runs a Kaspersky source and Astro compiled component; original data failed only on Full's transient table `reload` flag. Fixed in Astro commits `0d15fe3e` + `5185e22e` and added regression. Current proof status check latest read-only run https://github.com/webnvnesc/vps-buildweb/actions/runs/50051355105: projected data passed but component render failed; **not a Product Mini PASS**.
- Post after newest Full: live CMS Post mapping can change Page JSON without changing rendered recruitment HTML (`html_changed=false,page_json_changed=true`); signed v5 currently intentionally refuses partial JSON-only update `FRAGMENT_DATA_DRIFT` and FULL-fallback. This is NOT an error to silence or pretend NO_CHANGE, as client navigation might use new Page JSON.

### Open MUST gates
1. Resolve Product Mini original compiled component error and prove byte identical on real Full Kaspersky + other representative Product tables, then generate signed HTML+Page JSON overlay from fresh Woo projection and rebase caches; update `cms-products.json`/images atomically. Product fields must NOT choose mode.
2. Resolve Post read-only JSON-only drift by explicitly supporting source/SHA-anchored JSON-only signed update on both VPS+PHP **or** keep safe Full fallback. Test Post changed HTML+JSON, unchanged HTML/JSON, and JSON-only separately; do not relax PHP independent validation ad hoc.
3. Prove (by explicit source/route dependencies) that 5 unsupported WP pages, 5 standalone authored routes and alias cannot hide Post/Product references; do not declare SKIP just because they lack a marker. Fix per-source coverage, then re-audit.
4. Refresh VPS direct controller under shared lock, test actual WP draft/published Post/Product editing, no-change + mixed events, concurrent revision journal ACK, no Astro Full in Mini, signed LIVE HTML/JSON/rollback; **enable gates only after LIVE evidence**. Existing Full fallback must remain.
5. Full Build time baseline is ~24–26 seconds; do not add global scans to Full Build.

## Continuation 2026-12-17 19:40+ Asia/Ho_Chi_Minh — signed JSON-only Post/Product v5

**Status: PARTIAL / Mini feature gates OFF.** Actual production Mini Post/Product activation and SKIP have **not** been accepted. Do not enable modes before route-level coverage and LIVE evidence.

- Original Astro CLI component rendering (no `astro build`) QA SUCCESS: https://github.com/ngocnhanvo/escvn-actions/actions/runs/50053496130 (Actions commit `5fe52e1b`).
- VPS v5 now authorizes signed **byte-identical SSG HTML** paired with strictly validated **changed Page JSON**, rather than false FULL on JSON-only data changes; it refuses no-change/no-delta and unrelated Page fields. Commits `e66389b8` and `051221d4`; VPS dependency tests https://github.com/webnvnesc/vps-buildweb/actions/runs/50053910869 SUCCESS.
- Post `esc-careers` real immutable Full fragment parity and current WordPress source test **PASS**: `html_changed=false`, `page_json_changed=true`; private signed v5 pair with unchanged HTML `ESC_MINI_POST_V5_OVERLAY_READONLY=PASS files=2`. VPS commit `520f2e11`, https://github.com/webnvnesc/vps-buildweb/actions/runs/50053940675 SUCCESS. This was formerly `FRAGMENT_DATA_DRIFT`; no publication.
- Product `kaspersky_00` (nine published Woo rows), two **different** synthetic changes to a temporary copy of normalized Woo projection: (A) Vietnamese title alters SSG HTML+Page JSON; (B) English title leaves SSG HTML byte-identical but changes Page JSON. Both private signed v5 overlays passed verifier, **no upload/activation**. VPS `d71c192c`/`6e629559`, https://github.com/webnvnesc/vps-buildweb/actions/runs/50054679331 SUCCESS. Production Full Kaspersky baseline fragment SHA `115113cc9bd8406d5cedcf9ec4cc21ba52811e3fbe7354a5c80acab3f6d86df7`.
- PHP signed v5 supports JSON-only unchanged HTML only when the Page JSON independently has a legitimate fixed-membership CMS delta. PHP `a2e10963`/`2ce6e2a7`; QA https://github.com/ngocnhanvo/escvn-actions/actions/runs/50054070455 SUCCESS. **Production PHP installed** six files, verified HMAC readback `ESC_PHP_UNZIP_V2=PASS paths=6 signed_check=PASS external_key=installed`: https://github.com/ngocnhanvo/escvn-actions/actions/runs/50054333992 SUCCESS. This does **not** activate a Mini content update.
- PHP strengthened to reject HTML whose immutable Full marker lacks the signed Post/Product event ID, including JSON-only changes; adds negative signed ZIP + rollback tests. PHP `68c69cd2`, `5f6c578c`, test fixture correction `baa7e15d`. PHP CI https://github.com/ngocnhanvo/escvn-actions/actions/runs/50054980382 SUCCESS on rerun attempt 2; first attempt failed due incorrect test-case fixture kind, not code bypass. Release run https://github.com/ngocnhanvo/escvn-actions/actions/runs/50055219460 pending confirmation; read and verify signed FTPS readback before marking live.
- Still blocked: five unsupported WordPress SSG pages (`lich-su-mua-hang`, `products`, `san-pham`, `dns-shield`, `vibe-host`), five authored HTML routes (`404.html`, `500.html`, `ban-do-ho-kinh-doanh/index.html`, `tao-cv-truc-tuyen/builder/index.html`, `ten-mien-moi/index.html`), the WordPress alias `ten-mien-moi-on-ad-ap` serviced by authored Astro route. Authored route source examination proves they are **not all static independent of WP**: `404.astro` and CV Builder consume shared WP data; `ten-mien-moi/index.astro` consumes `Tenmienmoi_00` CMS Table. Do not blanket-allow unknown HTML. Global SKIP still intentionally FULL fallback.
- Product direct-worker integration still only v4 JSON/image for Product not directly affecting SSG, while 74 Product SSG sources require selective multi-route HTML rendering. New v5 Product proof is **single-route offline test**, not production release. Complete multi-route source/route graph, cache rebasing, signed live testing, then enable. No automatic Full-build overhead added by these on-demand tests.
