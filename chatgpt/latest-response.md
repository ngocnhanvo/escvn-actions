# ChatGPT Latest Response

- Thời điểm: 2026-12-12 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main
- Trạng thái lưu: SAVED

Đúng, đây là lỗi thật chứ không phải WordPress chỉ đang xử lý lâu. Tôi đã tìm ra 2 nguyên nhân:

- Nút Seasonal có thể bị manifest Preview loại khỏi `eligible`, khiến `choose()` thoát im lặng sau khi dòng trạng thái đã đổi thành **“Đang tải...”**.
- Phiên Builder trên 55 giây phải gia hạn ticket, nhưng request `admin-ajax.php` trước đây không có timeout nên có thể treo vô hạn.

Đã sửa và triển khai production:

- `escvn-php/master`: `870517ed3b9cf1bb91f05b5c309030a53871895b`
- Deploy run **48949173751**: PASS.
- Live Playwright QA **48949343740**: PASS cả `previewManifestOmission`, `forcedTicketRenewal`, save/readback/rollback; `cleanup_remaining=0`.

**Bạn chỉ cần F5 tab Visual Builder hiện tại một lần** để nạp JS mới, rồi bấm **Mở cấu hình Seasonal Theme** lại.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
