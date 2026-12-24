# Phản hồi ChatGPT mới nhất — Hộ kinh doanh
Cập nhật: 24/12/2026 (Asia/Ho_Chi_Minh)
Project: Hộ kinh doanh / ESC.vn
Repository: ngocnhanvo/escvn-actions
Branch: main
Task status: DONE — Hành động hàng loạt đã triển khai, production QA PASS

Đã triển khai menu **Hành động hàng loạt** tại [Hộ kinh doanh → Đơn đăng ký](https://admin.esc.vn/wp-admin/admin.php?page=esc-hkd-registrations) theo giao diện quản lý Bài viết của WordPress.

**Hành động hàng loạt** → **Áp dụng**
- Duyệt
- Xóa

Menu thao tác được bố trí ở cả đầu và cuối danh sách.

Cách sử dụng:
1. Tích chọn một hoặc nhiều đơn đăng ký.
2. Chọn **Duyệt** hoặc **Xóa**.
3. Nhấn **Áp dụng** và xác nhận danh sách đơn cần xử lý.

Xóa hàng loạt chỉ xóa các đơn đã chọn, không ảnh hưởng đến hồ sơ hộ kinh doanh đã công khai trên bản đồ. Đề nghị cập nhật hồ sơ vẫn phải duyệt riêng.

**Kiểm tra thực tế:** đã thử chọn hai đơn, mở màn hình xác nhận duyệt và xóa, sau đó hủy. Cả 280 đơn vẫn còn nguyên. Không có đơn thật nào bị duyệt hoặc xóa trong quá trình kiểm thử.

**Lưu ý:** Mỗi lần xử lý tối đa 30 đơn trên trang hiện tại. Xóa là xóa vĩnh viễn, có bước xác nhận. Duyệt vẫn giữ ô xác nhận kiểm tra hồ sơ và ghi chú nội bộ.

- Kiểm thử tự động: **PASS** — xử lý hàng loạt, phân trang, import Excel, xác thực và REST API.
- Commit PHP: [`7d4ae85`](https://github.com/ngocnhanvo/escvn-php/commit/7d4ae85e14f0fde26ed8f4d5e5025ab1ec9569fd).
- [GitHub Actions — deploy và QA PASS](https://github.com/ngocnhanvo/escvn-actions/actions/runs/51549246692).
- Không thay đổi frontend, bản đồ hoặc cấu trúc dữ liệu; không cần build website.
- Nhật ký: SAVED.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
