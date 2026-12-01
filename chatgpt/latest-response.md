# ESC.vn — checkpoint 2026-12-02 00:57 ICT

Đã đối chiếu lại HEAD Astro/PHP/Actions/VPS, các workflow và checkpoint. Không có build production mới sau 48,1 giây.

## Đã hoàn tất trong lượt tiếp tục này

- Bổ sung module kiểm tra số liệu P95 tách biệt `scripts/esc-build-latency-gate.mjs` cùng 13 regression tests độc lập, gồm các ngưỡng 19/20 mẫu, 60.000/60.001ms, mẫu force/failure, dữ liệu thiếu và cap 100 mẫu.
- Tích hợp gate vào Playwright kiểm tra admin.esc.vn theo đúng workflow **READ ONLY** hằng ngày 09:17 giờ Việt Nam. Không ghi CMS, không upload FTP và không yêu cầu build.
- Kết quả toàn bộ workflow [#46708634765](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46708634765) **SUCCESS**: 13/13 test PASS, browser QA PASS, mẫu hợp lệ=0, P95=INSUFFICIENT_SAMPLES, gate=PENDING_REAL_SAMPLES.
- Cập nhật checkpoint chính thức [Build Hub latency report](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md), commit `39b8a7d1323996e509729c3619b5ae90aa71d3c6`.

## Chốt phạm vi

Lượt signed WordPress → QA thật cuối cùng **48,1 giây PASS**. Phần code, deploy, giám sát và cảnh báo đã hoàn tất, nhưng chỉ số P95 dưới 60 giây **chưa đủ 20 mẫu build thường thật** để xác nhận thống kê; không tạo build giả hoặc hứa số liệu chưa tồn tại. Workflow hằng ngày sẽ kiểm tra tự động những mẫu phát sinh thực tế.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
