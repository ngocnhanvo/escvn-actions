# ESC.vn — tiếp tục checkpoint ngày 02/12/2026

Đã triển khai và kiểm thử thành công **cảnh báo ngay khi một lượt build thường thực tế vượt 60 giây**, không còn phải đợi 20 lượt mới phát hiện build chậm. Việc tính P95 từ ít nhất 20 lượt build thường vẫn độc lập và giữ nguyên.

- `ngocnhanvo/escvn-php@master` commit `3da6d6b0`: ghi `latest_regular_ms` từ signed-result history, bỏ qua build ngoại lệ/thất bại; giao diện Build Website hiển thị thời gian lượt thường gần nhất và cảnh báo vượt 60 giây.
- PHP QA NO DEPLOY [#46710407972](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46710407972) PASS. PHP production FTP [#46710546139](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46710546139) SUCCESS, 4 file byte-verification PASS.
- `ngocnhanvo/escvn-actions@main`: pure JS latency gate phân biệt latest & P95, đúng ngưỡng 60.000 ms và phát hiện 60.001 ms, không làm thay đổi pipeline build.
- Playwright sau deploy [#46710741290](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46710741290) SUCCESS: **20/20 tests PASS**, admin QA PASS, regular=0, forced=0, failed=0, P95_GATE=PENDING_REAL_SAMPLES, LATEST_GATE=PENDING_REAL_SAMPLES.
- Không tạo build production mới. Lần WordPress→QA thật mới nhất vẫn **48,1 giây PASS** [#46702601675](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46702601675).
- Checkpoint chính thức [Build Hub latency report](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md) commit `66b674b4f8e1e122c70129c1001567702a6e85d0`.

Phần triển khai và cảnh báo đã hoàn thành. **Yêu cầu chứng minh P95 ổn định <=60 giây vẫn chưa thể kết luận** do chưa có đủ 20 lượt build thường thật sau khi bật ghi mẫu; hệ thống đã có schedule theo dõi tự động. Không thể hoàn thành phần này bằng cách tạo dữ liệu giả hoặc build production dư thừa.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
