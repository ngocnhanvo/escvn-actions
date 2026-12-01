# ESC.vn — checkpoint tối ưu build trực tiếp, 2026-12-01 23:20 ICT

- Project: ESC.vn
- Astro master: 0d9c750edf29d60ccc8228ead0691c01f8017b9b
- PHP master: e6aad3c3de9afbd1d973778c9a26f551a87c6ebc
- ESC Actions main: 93e94db8a015ddb93eb400a99b9e8f4520339fe7
- VPS Build Hub main: 4dfcb87c53ed2434e72edd25bd079bd9809cf800
- Overall: PARTIAL — signed production QA PASS; strict repeatable <=60s not achieved.

## Answer

Đã tiếp tục đúng checkpoint. Bài A/B Cloudflare-only [#46686512207](https://github.com/webnvnesc/vps-buildweb/actions/runs/46686512207) PASS: Astro 29,75→28,48 giây trung bình, client CSS/HTML/JSON parity 1.989 tệp, SSR localhost 4 route 200/404 giống hệt, 797/797 ảnh TablePress. Đã bỏ import Cloudflare không dùng ở Astro master `0d9c750e`.

WordPress → VPS signed FTPS production [#46687250195](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46687250195) **SUCCESS**; request → QA_PASS **67,2 giây**, vẫn hơn mục tiêu 60. Không có dấu hiệu lỗi phát hành.

Journal [#46688717148](https://github.com/webnvnesc/vps-buildweb/actions/runs/46688717148) PASS: preflight 2s, site-build 50s, signed release 8s (ZIP/delta 3s, env/FTPS 1s, activation 4s), smoke 1s, ghi kết quả 1s. Build receipt: Git fetch 2s, dependency 0s, Astro build 41s. Trong Astro, prerender 18s; WordPress Products 10,276s; TablePress 1,148s (120 reused, 0 rebuilt).

Read-only endpoint Products [#46689310138](https://github.com/webnvnesc/vps-buildweb/actions/runs/46689310138): 4 HTTP 200, 1,234–1,448 giây, không có thay đổi. Processed Product cache benchmark [#46689602792](https://github.com/webnvnesc/vps-buildweb/actions/runs/46689602792) PASS: 554 raw, 552 processed, 1.387 ảnh, fast path trung vị 93,8 ms; nên không bỏ kiểm tra dữ liệu CMS/ảnh để ép tốc độ.

Đã cải thiện workflow QA WordPress dùng Chromium cài sẵn trong image Playwright (không tải Chromium + apt từng lần). Test container [#46688612085](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46688612085) PASS, ESC Actions CI [#46688973056](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46688973056) PASS. Workflow đổi ở commit `93e94db8`, không kích hoạt thêm production build chỉ để benchmark.

Checkpoint kỹ thuật: [ESC-BUILD-LATENCY-30-60S-2026-12-01.md](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md), commit `4dfcb87c`. Phần chưa đạt: p50/p95 <=60s; Products/WordPress latency có biến động 2→10s. Cần đo độc lập từng pha fetch/body/cache trong lượt phát hành thật hoặc đánh giá lại kiến trúc snapshot/hosting có phê duyệt; không làm sai dữ liệu hay chạy build force lặp để săn số đẹp.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
