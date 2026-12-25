# Phản hồi ChatGPT mới nhất — Hộ Kinh Doanh
Cập nhật: 25/12/2026 09:12 (Asia/Ho_Chi_Minh)
Project: Hộ Kinh Doanh
Repository: ngocnhanvo/escvn-actions
Branch: main
Task status: DONE — source inspection

**Hiện tại, import lại dòng đã tồn tại sẽ bỏ qua, không cập nhật và cũng không tạo thêm hộ mới nếu nhận diện được trùng.**

Tôi đã kiểm tra logic import Excel/CSV trong source PHP nhánh `master`.

| Trường hợp import lại | Kết quả |
|---|---|
| Trùng mã số thuế | Bỏ qua |
| Trùng tên hộ + địa chỉ + tỉnh/thành + phường/xã | Bỏ qua |
| Chỉ sửa tọa độ, ngành nghề, điện thoại hoặc website nhưng vẫn trùng định danh | Bỏ qua, giữ dữ liệu cũ |
| Không còn khớp các điều kiện nhận diện | Có thể tạo đơn chờ duyệt mới; khi duyệt sẽ tạo hộ mới |

**Tôi đề xuất nâng cấp chức năng Import theo cơ chế "Thêm mới hoặc cập nhật":** hộ trùng định danh thì cập nhật đúng hồ sơ hiện có, hộ chưa tồn tại thì tạo đơn chờ duyệt. Không dùng tọa độ làm khóa chống trùng vì nhiều hộ có thể cùng vị trí.

Tôi mới kiểm tra source, chưa import thử trên production và chưa thay đổi chức năng.

Lưu phản hồi: SAVED

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
