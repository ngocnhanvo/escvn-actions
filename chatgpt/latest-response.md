# ChatGPT Latest Response
- Date: 2026-12-17 20:20 (Asia/Ho_Chi_Minh)
- Project: ESC.VN — Mini Build Post/Product
- Repository: webnvnesc/vps-buildweb (main), ngocnhanvo/escvn-php (master), ngocnhanvo/escvn-actions (main)
- Status: PARTIAL — Mini feature gates OFF, no actual Mini content production acceptance

## What was ACTUALLY completed
- Verified inherited PHP signed v5 production releases: #50054333992 and #50055219460 SUCCESS; Astro Full remains deployed at a7345eb87cd76c0beb1c5a12ee12e364c9a691d1.
- VPS Post multi-route implementation: bb16253d (per-route signed Post ID subsets, exact event union), 24f693a7 (Post worker selection, one signed batch, private coherent multi-page Page JSON + cache rebase), 35103fb7 (real Full 2-route read-only parity).
- No-deploy CI: #50060282555 and #50060394146 SUCCESS. VPS real Full signed 2-route offline proof #50060752850 SUCCESS, log `ESC_MINI_POST_MULTI_READONLY=PASS staged=4 routes=2` for esc-careers and esc-tuyen-dung. Same log independently validated Kaspersky component parity (not Product Mini).
- PHP hardening: bb7038d9 and f45d7a2 ensure signed ID belongs to the actual modified Post/Product ESC Table, unchanged HTML + changed Page JSON is bound to its own source IDs, and every Post ID is covered in the signed multi-route batch.
- PHP QA workflow #50061766607 SUCCESS. Actual signed FTPS/HMAC PHP release #50061868398 SUCCESS with log `ESC_PHP_UNZIP_V2=PASS paths=6 signed_check=PASS external_key=installed`, deployed admin.esc.vn PHP protocol, NOT a WordPress Post/Product Mini publish.
- Latest stable checkpoint: `ngocnhanvo/escvn-actions/main/docs/ESC_MINI_BUILD_CHECKPOINT.md` last section at commit 33d1828e.

## Still required before DONE
1. Real WordPress draft save = no build; Post outside SSG = SKIP with revision ACK, no build; Post inside both recruitment SSG pages = LIVE Post Mini HTML and JSON SHA, concurrent revision retention, signed rollback.
2. Woo Product changes require catalog ProductsPage HTML serialization at /products and /san-pham plus all affected language/SSG pages. Current one-route Kaspersky proof is not sufficient. `safe_product_mini=false` remains intentionally fail-closed; design and verify multi-route/catalog parity, then signed LIVE Product Mini.
3. Actual worker runtime and mode gates remain unaccepted, and there was no new CMS write or live content Mini activation in this session. Mixed events and unsupported routes must continue Full fallback. Never count PHP protocol release or read-only proof as a live Mini acceptance.
4. Full Build duration unaffected by these on-demand helpers; preserve same lock, HMAC/FTPS and rollback.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
