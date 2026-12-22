# Phản hồi ChatGPT mới nhất — Hộ kinh doanh
Cập nhật: 22/12/2026 (Asia/Ho_Chi_Minh)
Project: Hộ kinh doanh / ESC.vn
Repository: ngocnhanvo/escvn-actions
Branch: main
Task status: DONE — phân tích khả thi, chưa triển khai

## Tự focus bản đồ đăng ký theo địa chỉ

Hoàn toàn khả thi. Đã đối chiếu source hiện tại trên master:
- Astro: src/pages/ban-do-ho-kinh-doanh/index.astro — form có địa chỉ, tỉnh, phường, tọa độ; Goong coordinate picker có flyTo, marker draggable, nhưng chưa có geocoding theo địa chỉ.
- PHP: wp-content/plugins/esc-hkd/goong-config.php — cấu hình hiện tại dành cho Maptiles Key; chưa có xác nhận Goong REST API Key cho geocoding.

Đề xuất Goong Geocode V2: khi đủ địa chỉ, tỉnh/thành, phường/xã và người dùng hoàn tất nhập, chuẩn hóa địa chỉ và gọi REST geocode thông qua WordPress backend. Nếu số nhà/đường phù hợp thì focus gần vị trí trả về, nếu chỉ có đường/phường thì khoanh vùng; nếu không tìm thấy, giữ chọn vị trí thủ công. Ghim gợi ý không được xem là tọa độ đã xác nhận. Người dùng tự nhấp/chỉnh ghim và xác nhận; không ghi đè tọa độ thủ công đã chọn hoặc địa chỉ hồ sơ cũ vô điều kiện. Tránh gọi API mỗi ký tự, bỏ response cũ nếu địa chỉ đổi, tránh gọi trùng, áp rate limit để kiểm soát phí; chỉ gọi ở biểu mẫu cần thiết. 
Cần REST API Key riêng của Goong bên server; không dùng Maptiles Key thay vào geocoding và không công khai REST key. Tài liệu: https://document.goong.io/tutorial-API-key.html ; https://help.goong.io/kb/rest-api-v2/geocode-rest-api-v2/geocode-v2/ ; https://document.goong.io/tutorial-Rest-Api.html .
Không chỉnh source website, không đổi dữ liệu khách hàng, không build: yêu cầu hiện tại hỏi tính khả thi và phương án.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
