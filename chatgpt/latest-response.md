# ESC.vn — checkpoint 2026-12-02 00:48 ICT

Đã hoàn thành cấu hình theo dõi độ ổn định build production. Không kích hoạt build mới, không tạo dữ liệu thử và không thay đổi Astro/FTPS.

**Kết quả đã xác minh**
- Production Astro source vẫn `1e85bece`, lần signed WordPress→QA gần nhất **48,1 giây, PASS**.
- PHP `ngocnhanvo/escvn-php@master` commit `0da7178f`: admin Build Website xuất số liệu exact milliseconds, số mẫu, median, P95; n<20 không công bố P95. Phân biệt khoảng queue accepted→signed VPS result với thời gian chờ QA trên trình duyệt.
- Deploy PHP qua workflow chính thức [#46706956833](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46706956833) **SUCCESS**, PHP tests và FTP readback byte-for-byte PASS.
- Workflow giám sát [esc-build-latency-admin-qa.yml](https://github.com/ngocnhanvo/escvn-actions/blob/main/.github/workflows/esc-build-latency-admin-qa.yml) chạy hằng ngày 09:17 (Asia/Ho_Chi_Minh), chỉ đọc admin. Khi đủ >=20 mẫu build thường thành công và P95 vượt 60.000ms, job báo FAIL với marker `ESC_BUILD_LATENCY_P95_ALERT`. GitHub thông báo tới người dùng tùy cài đặt notification của repo.
- Browser QA sau deploy [#46706925987](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46706925987) **SUCCESS**: 0 regular, 0 forced, 0 failed; median N/A, P95 INSUFFICIENT_SAMPLES, trạng thái PENDING_REAL_SAMPLES. Không giả lập dữ liệu.
- Full checkpoint [Build Hub latency report](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md), commit `34065e311e9231252de36edeeae0bc85fc5f43fd`.

Phần triển khai và giám sát đã hoàn thành. **Chưa thể chứng minh độ ổn định P95 <=60s** vì chưa có đủ các lượt production thật; cần các lượt phát hành thông thường tiếp theo, không thể hoàn thành phép đo đó trong phiên hiện tại một cách trung thực.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
