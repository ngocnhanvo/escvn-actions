# ESC.vn — Latest response / continued direct Build Hub latency optimization

- Date: 2026-12-01 22:00 (Asia/Ho_Chi_Minh)
- Project: ESC.vn
- Repository: ngocnhanvo/escvn-actions@main (response log)
- Source: ngocnhanvo/escvn-astro@master b7cf7cb39f57
- PHP: ngocnhanvo/escvn-php@master 2d8bb8366089
- Controller: webnvnesc/vps-buildweb@main 8b15bc97edec6042239800cf84812ed902208ce6
- Status: PARTIAL — direct cutover completed, strict 30–60 s target not yet proven.

## Response

Đã khôi phục đúng checkpoint ESC.vn và kiểm tra commit, log, Knowledge. Luồng WordPress → VPS trực tiếp đã triển khai thành công từ trước, đo thực tế 60,7 giây trên [escvn-actions #46669392900](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46669392900), với dịch vụ VPS tự khởi động đã PASS. Không chạy lại build, không re-deploy hoặc cấu hình lại secrets.

Đã bổ sung đo thời gian chỉ đọc bằng journal tại Build Hub (commit `caf9e48`, sửa bộ lọc `02237e7`) và kiểm thử [#46674185799](https://github.com/webnvnesc/vps-buildweb/actions/runs/46674185799) SUCCESS. Kết quả cho lượt production đã hoàn thành: preflight 2 s, site-build gồm Astro và kiểm tra 41 s, release 10 s (delta/ZIP ~5 s, signed activation ~5 s), smoke 1 s, ghi kết quả 2 s; tổng 56 s phía VPS. Nhật ký chỉ chính xác tới giây, nên mốc 0 s giữa ZIP và FTPS không chứng minh upload FTPS mất 0 s.

Nút thắt là build 41 s, không phải FTPS. Đã lưu checkpoint tại [ESC-BUILD-LATENCY-30-60S-2026-12-01.md](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md) (commit `8b15bc9`). Chưa thay đổi source Astro/PHP, worker production hay pipeline upload. Không kết luận mục tiêu tối đa 60 s đã đạt vì kết quả end-to-end hiện là 60,7 s; chờ số đo build thực tế ở lần phát hành có thay đổi tiếp theo và thử compile profiling no-deploy trước khi sửa Vite/SSR.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
