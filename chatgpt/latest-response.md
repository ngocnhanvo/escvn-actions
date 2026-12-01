# ESC.vn — checkpoint 2026-12-02 00:27 ICT

## Đã hoàn thành triển khai prefetch và đo production dưới 60 giây

- `ngocnhanvo/escvn-astro@master` SHA `1e85becefb99b236ea2b6ee138a0eb199ee1356b`. Prefetch trước Page/Product/TablePress REST logs bằng cùng authoritative HTTP request, không bỏ cache, không thay retry hoặc hình ảnh; ba regression tests mới.
- A/B NO DEPLOY [#46701541054](https://github.com/webnvnesc/vps-buildweb/actions/runs/46701541054) SUCCESS: 4 rounds baseline mean 25.05s, candidate 23.62s (gain 1.44s); 1989 output parity and 4 standalone SSR routes 200/404 parity, TablePress 797/797.
- Source build NO DEPLOY [#46702310766](https://github.com/webnvnesc/vps-buildweb/actions/runs/46702310766) SUCCESS: Astro 25s, image 797/797, focused tests 19/19, independent release QA PASS.
- Production WordPress Build Website [#46702601675](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46702601675) SUCCESS: `WORDPRESS_DIRECT_QA_PASS duration_seconds=48.1` from acceptance to WordPress QA receipt. Real production release on existing direct worker/FTPS/signed activation/smoke pathway.
- Verified direct worker journal [#46703028275](https://github.com/webnvnesc/vps-buildweb/actions/runs/46703028275): source SHA prefix 1e85becefb99, Astro build 28s, preflight 1s, site build 34s, signed release 7s, live smoke 1s, result 1s, VPS total 44s. Products 0.265s, WordPress loads 1.091s, TablePress 0.708s; 0 HTTP retries, 0 products changed, 120 cached tables reused. QA PASS and result recorded SUCCESS.
- Production upgrade and this actual release **DONE**, falls inside 30–60s. Historical runs occasionally >60s and repeatable p95 under 60s is not yet proven; only measure future genuine source/content releases, never force redundant production rebuilds just for benchmark.
- Canonical checkpoint: [Build Hub latency report](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md) at `3093dfd189b67c4f862eabab3df1f7d3e494e4d2`.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
