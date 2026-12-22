# Phản hồi ChatGPT mới nhất — Hộ kinh doanh
Cập nhật: 22/12/2026 (Asia/Ho_Chi_Minh)
Project: Hộ kinh doanh / ESC.vn
Repository: ngocnhanvo/escvn-actions
Branch: main
Task status: PARTIAL — Goong deployed; tile request 403, correct key and referrer.

**Đã chuyển API bản đồ Hộ kinh doanh trên ESC.VN từ Google Maps về Goong** và phát hành production. Tuy nhiên, bản đồ chưa hiển thị vì Goong từ chối khóa Maptiles hiện tại.

| Hạng mục | Kết quả |
|---|---|
| Astro + CSP | PASS — [d9deee0](https://github.com/ngocnhanvo/escvn-astro/commit/d9deee0163f64972f8ba3941cb1b5bb063476cc8) |
| PHP và cấu hình Goong | PASS — [7b41a76](https://github.com/ngocnhanvo/escvn-php/commit/7b41a763e1653f431009fc726e5ddbbaba9a777f) |
| [Build production](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50974591516) | PASS — 62 giây |
| [Playwright live](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50975564477) | FAIL — Goong HTTP 403 |

Kiểm tra đã xác nhận request gửi đúng Maptiles Key và referrer `https://esc.vn`. Goong hướng dẫn kiểm tra trạng thái khóa, giới hạn URL và thanh toán khi gặp 403. [Tài liệu Goong](https://help.goong.io/kb/qa/question/nhung-cau-hoi-thuong-gap-trong-qua-trinh-tich-hop-goong-map-api/).

**Bạn cần cập nhật Maptiles Key hợp lệ:**

1. Kiểm tra hoặc tạo khóa Maptiles trong tài khoản Goong, cho phép domain `https://esc.vn/*`.
2. Mở [WordPress → Hộ kinh doanh → Bản đồ Goong](https://admin.esc.vn/wp-admin/admin.php?page=esc-hkd-goong).
3. Nhập và lưu khóa. Không cần build lại Astro.

Giữ nguyên hồ sơ, bộ lọc, đăng ký và link chỉ đường công khai Google Maps (không gọi API Google). CI kiến trúc có lỗi cũ không liên quan; tôi không thay đổi phần đó.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
