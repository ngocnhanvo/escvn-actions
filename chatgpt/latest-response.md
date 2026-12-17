# Phản hồi ChatGPT mới nhất — ESC.vn

Thời điểm: 2026-12-17 22:29 Asia/Ho_Chi_Minh
Project: esc.vn
Repository: ngocnhanvo/escvn-actions
Branch: main
Response status: SAVED
Task status: PARTIAL (UI release done, authenticated browser UI QA not independently verified)

## Nguyên văn phản hồi dự định gửi (bản hợp nhất)

Đúng rồi ông, **đây là lỗi triển khai giao diện ESC Table**, không phải ông tìm sai chỗ.

Tui đã xác định nguyên nhân: mã nguồn dùng ID `table-information` để gắn phần “Phụ thuộc Mini Build”, trong khi giao diện ESC Table thực tế sử dụng `tablepress-table-information-section`. Vì vậy khung cấu hình không được hiển thị.

Tui đã sửa source để mục này nằm ngay dưới **Nguồn dữ liệu / API**, phía trên “Ảnh xem trước”.

- PHP commit: `c2d22c57dcff88d270b46809660bb76a729b1f08`.
- Bổ sung regression test để tránh lỗi tương tự.
- Giữ nguyên cơ chế Mini Build dự phòng an toàn; không bật worker chưa nghiệm thu.

**Đã phát hành WordPress production:** [CI #50088270356](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50088270356) SUCCESS; [deploy #50088492577](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50088492577) SUCCESS. Log xác nhận source PHP `c2d22c5`, cài đặt thành công và WordPress REST smoke PASS. Không chạy Full Build Astro.

Ông tải lại trang chỉnh sửa ESC Table bằng Ctrl+F5, sẽ thấy mục **Phụ thuộc Mini Build** ngay dưới **Nguồn dữ liệu / API**. Trên ảnh, đường dẫn API tùy chỉnh đang trống; muốn lưu phụ thuộc hãy nhập API, bấm **Save Changes**, tải lại trang rồi chọn Product/Post và phạm vi.

**Giới hạn xác minh:** chưa thực hiện được readback giao diện admin qua trình duyệt đã đăng nhập sau phát hành; do đó chưa tuyên bố browser UI QA PASS.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
