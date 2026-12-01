# ESC.vn — checkpoint 2026-12-02 00:39 ICT

## Finished: production timing instrumentation and read-only admin QA

- Current verified Astro production remains `ngocnhanvo/escvn-astro@master` SHA `1e85becefb99b236ea2b6ee138a0eb199ee1356b`. Signed WordPress direct build [#46702601675](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46702601675) SUCCESS, 48.1s accepted-to-browser-QA; read-only VPS journal [#46703028275](https://github.com/webnvnesc/vps-buildweb/actions/runs/46703028275) SHA/FTPS/QA PASS.
- WordPress PHP master `407b0ef5e451306ab7b77b783035212a67e3c9f1`: safe signed /result latency history (max 100, hash request identity, queue-result microsecond durations, separate force/failure), median and p95 for >=20 regular successful builds, no backfill and no credential logs. Read-only stats in Build Website screen.
- PHP mock+lint+regression [#46704835270](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46704835270) SUCCESS, including no duplicate, sufficient sample count, forced/failure separation, 100 cap and no raw request IDs. Existing build-status regression PASS.
- PHP deployed via existing WordPress runtime workflow [#46705001151](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46705001151) SUCCESS, exact SHA and four files byte-readback confirmed; no Astro rebuild.
- Authenticated read-only admin browser [#46705254446](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46705254446) SUCCESS: ESC_LATENCY_ADMIN_QA_PASS=PASS, valid regular samples=0, p95=INSUFFICIENT_SAMPLES. No manual build triggered.
- Official checkpoint and design rationale: [Build Hub latency report](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md) at `0dc163d08a87390b9e3529ea96800a1c0b584b10`.
- **Engineering and actual release DONE; statistical stability target p95 <=60s is pending real production evidence** (minimum 20 non-force successful releases). Avoid fake content writes and repeated forced production builds purely for metric gathering.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
