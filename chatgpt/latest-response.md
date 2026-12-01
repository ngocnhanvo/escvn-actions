# ESC.vn — checkpoint 2026-12-02 00:10 ICT

Đã tiếp tục mục tiêu build 30-60 giây tại checkpoint ef9fd608 (Build Hub main). Production vẫn khỏe nhưng thời gian nghiêm ngặt <=60s chưa có bằng chứng ổn định.

- REST concurrency [run 46697860781](https://github.com/webnvnesc/vps-buildweb/actions/runs/46697860781) SUCCESS: Products riêng trung bình 1373.2ms, song song 1349.4ms. Không có tranh chấp HTTP rõ rệt.
- In-process Astro tracing [run 46698095856](https://github.com/webnvnesc/vps-buildweb/actions/runs/46698095856) SUCCESS 33s, Products 1.619s, TablePress 6.15s; [run 46698467441](https://github.com/webnvnesc/vps-buildweb/actions/runs/46698467441) SUCCESS 27s, Products 2.479s, TablePress 1.162s. TablePress images 797/797 PASS; WordPress/SSR output QA PASS. Biến động HTTP/CPU có thật.
- SSR externalized A/B [run 46699013342](https://github.com/webnvnesc/vps-buildweb/actions/runs/46699013342) FAILURE by safe gate: externalized SSR built but cannot launch without source node_modules. Baseline A1 built 36.79s and four localhost SSR route checks PASS. Experiment source restored PASS; externalization NOT promoted.
- Build Hub main checkpoint commit ef9fd60899236e3ffa1008a08fd37100f807312e and [latency documentation](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md). No Astro/PHP production source edits, CMS writes, FTP uploads or new production build.
- Real signed WordPress production E2E latest remains 67.2s QA_PASS; fastest verified 60.7s. Stable <=60s objective remains PARTIAL. Next move requires an actual business content change for production latency measurement or a separately approved SSR/hosting activation architecture improvement with portability/rollback review. Do not rerun production solely to hunt a favorable latency number.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
