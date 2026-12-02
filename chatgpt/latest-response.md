# ESC.vn — Checkpoint 2026-12-02 (Asia/Ho_Chi_Minh)

## Latest production baseline (unchanged)

Astro master `b5d3f2ee38ef81c7ac87bfa1d1b27c4ed4e64c59`, `build.concurrency=2`, WordPress→signed QA **46.0s** [production run #46785683057](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46785683057). VPS **43s** [root audit #46785958850](https://github.com/webnvnesc/vps-buildweb/actions/runs/46785958850). WordPress frozen completed timer patch `6758eb2503c17dfea191c87e04598e70ba8dfac0` is deployed and live QA PASS; do not repeat. Signed FTPS, TablePress image parity 797/797, SSR, rollback and 2-task prerender are preserved.

## Continued work — concurrent post-build validation

The five independent release validation gates were safely parallelized in `webnvnesc/vps-buildweb@main`; the old serial validation remains for rollback. On an already compiled **isolated NO DEPLOY** checkout, serial mean **2.483s** vs parallel **1.456s** (gain 1.028s) in [A/B #46790327814](https://github.com/webnvnesc/vps-buildweb/actions/runs/46790327814) PASS. Repeat and actual candidate QA [#46790700255](https://github.com/webnvnesc/vps-buildweb/actions/runs/46790700255) PASS: serial 2.620s vs parallel 1.490s (gain 1.130s), all five gates, SEO hash parity, deliberate corrupt Member link fail-closed. Initial harness-only failure #46790659007 was fixed; no production release failed.

Production `scripts/site-build.sh` now calls `scripts/esc-validate-release-parallel.sh` (commit `aef5e161601a08c64c31015df586e6123cd41fea`); existing controller was atomically refreshed under shared release lock [#46791197671](https://github.com/webnvnesc/vps-buildweb/actions/runs/46791197671) SUCCESS, controller SHA `73c405943d4d3910db2ff4fef2a2b1db837d6280`. Build Hub QA [#46791037814](https://github.com/webnvnesc/vps-buildweb/actions/runs/46791037814) SUCCESS. No WordPress write, FTP upload, actual Astro build or runtime restart was triggered in this continuation.

**Checkpoint source:** [full latency log section 25](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md), commit `a2c6e7e8b75a7a7f860b7241173a17a7ed3f63ab`.

**Next action:** observe the next naturally requested signed production build and measure live WordPress→QA and post-build validation duration. Do not claim ~1s saved in production without such a release. Maintain daily read-only latency monitor; statistical p95 <=60s acceptance requires >=20 genuine non-forced successful releases. Aspirational 40–43s full WordPress→QA still unachieved, so overall PARTIAL.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
