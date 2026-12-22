# Phản hồi ChatGPT mới nhất — Hộ kinh doanh
Cập nhật: 22/12/2026 (Asia/Ho_Chi_Minh)
Project: Hộ kinh doanh / ESC.vn
Repository: ngocnhanvo/escvn-actions
Branch: main
Task status: DONE — quản lý kiểm soát chi phí API WordPress triển khai và kiểm thử thành công

Đã bổ sung giao diện **Kiểm soát chi phí API** trong [WordPress → Hộ kinh doanh → Bản đồ Goong](https://admin.esc.vn/wp-admin/admin.php?page=esc-hkd-goong#esc-hkd-goong-cost-heading), dưới REST API Key.
- Bật/tắt toàn bộ tra cứu Geocode V2, không ảnh hưởng Maptiles/chọn tọa độ thủ công. Giới hạn ngày 300, IP/giờ 20, cache 10 phút vẫn giữ nguyên; chỉnh trực tiếp và lưu. 0 lượt/ngày ngừng tra cứu, 0 phút tắt cache. Hằng ESC_HKD_GOONG_DAILY_LIMIT nếu có được ưu tiên và UI thể hiện readonly; không đổi kiểm soát máy chủ.
- Thống kê lấy từ bộ đếm atomic theo UTC thật: số lượt upstream đã dành, hạn mức, còn lại; có nút làm mới. Reset theo UTC 00:00, giờ VN 07:00. Không phải hóa đơn tổng Goong, chỉ Geocode qua HKD. Cache không tăng số lượt.
- Tại thời điểm kiểm thử 14:00:41 VN 22/12: 1/300, còn 299; bật=true; IP 20, cache 10, REST availability=true (đã có key/được bật, chưa kiểm thử lại truy vấn địa chỉ thật trong nhiệm vụ này).
- PHP master 8f11ccffe90fc40a3952d1b6d72def7e18cdb7b7; GitHub Actions [PASS](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50995470030). PHP lint, unit fixture validation/disable/counter/cache PASS; live admin save/reload với giá trị đang dùng PASS, input ngoài phạm vi bị chặn PASS, key Maptiles và khả năng geocode không thay đổi PASS. Không gọi Geocode trả phí trong QA. Không thay đổi thông tin HKD hoặc key. Không cần build Astro; reload trang đăng ký để nhận cờ bật/tắt mới. 
- Checkpoint kế thừa: Astro master deb3f5a6a52481d02bad5a1714d59f14b4aa60d1 đã triển khai focus; mock Playwright desktop/mobile PASS https://github.com/ngocnhanvo/escvn-actions/actions/runs/50990271139 . REST capability hiện đã bật; kiểm thử định vị thật vẫn chưa thực hiện lại. UI quản trị đã nghiệm thu, không có blocker cho yêu cầu hiện tại.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
