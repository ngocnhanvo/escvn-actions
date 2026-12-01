# ESC.VN — Latest response / direct Build Hub

- Date: 2026-12-01 (Asia/Ho_Chi_Minh)
- Source: ngocnhanvo/escvn-astro@master, ngocnhanvo/escvn-php@master
- Controller: webnvnesc/vps-buildweb@main
- Status: DONE — direct WordPress → VPS production cutover; timing near 60 seconds.

## Verified implementation

- One GitHub Secret `VPS` (HOST / USERNAME / PASSWORD) verified by pinned same-host SSH and root access, without disclosing credentials.
- Installed Ed25519 signed outbound direct worker on VPS. No inbound port. WordPress authenticates using public key only; timestamp, nonce, build lock, claim and signed result.
- Root-owned, escbuild-only credential files in `/etc/esc-buildhub/credentials`, required by older systemd without LoadCredential.
- Reuses existing Astro build + signed FTPS + release activation + live smoke with cross-transport single-writer lock. Original Github production workflow remains available as fallback.
- WordPress runtime `ESC_DIRECT_BUILD_ENABLED=true`, signed handshake `ESC_DIRECT_ENABLED=YES`.
- Full production direct test [#46669392900](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46669392900): `WORDPRESS_DIRECT_QA_PASS duration_seconds=60.7`, SUCCESS. Earlier direct run had `ESC_DIRECT_PRODUCTION_QA_PASS=PASS` and `ESC_DIRECT_RESULT_RECORDED=SUCCESS`.
- VPS service enabled at boot and active [#46669866319](https://github.com/webnvnesc/vps-buildweb/actions/runs/46669866319).
- Prior best GitHub runner production 79 s. Direct 60.7 s = ~23% faster, only 0.7 s above strict 60s goal.
- Full checkpoint [docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md).

## Operational safety

If needing to rollback, set `ESC_DIRECT_BUILD_ENABLED=false` in WordPress MU plugin `esc-buildhub-direct.php` and deploy source over existing FTP workflow. Both transports share lock and exact signed release scripts. Do not expose user/password or private signing key. User may revoke/rotate GitHub `VPS` admin login secret after accepting the setup, as service has separate restricted credentials.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
