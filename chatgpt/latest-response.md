# Phản hồi ChatGPT mới nhất — Hộ Kinh Doanh
Cập nhật: 09:37 25/12/26 (Asia/Ho_Chi_Minh)
Project: Hộ Kinh Doanh
Repository: ngocnhanvo/escvn-actions
Branch: main
Task status: DONE — source inspection

Đúng rồi, vì nhiều hộ kinh doanh có thể cùng địa chỉ hoặc cùng tọa độ tạm thời nên **tuyệt đối không dùng kinh độ, vĩ độ để xác định hộ trùng khi import.**

Logic import hiện tại không dùng tọa độ để chống trùng. Nếu hai hộ có cùng tọa độ nhưng khác tên và không trùng mã số thuế, hệ thống vẫn có thể tiếp nhận hai hồ sơ riêng.

Nếu nâng cấp chức năng import để cập nhật hộ cũ, tôi đề xuất thứ tự nhận diện:

1. Mã định danh hộ kinh doanh (ID) nếu có.
2. Mã số thuế nếu xác định được duy nhất một hồ sơ.
3. Tên hộ + địa chỉ + tỉnh/thành + phường/xã nếu không có ID và mã số thuế.
4. Trường hợp không xác định chắc chắn thì báo xung đột để kiểm tra, không tự ghi đè.

**Các hộ trùng tọa độ vẫn phải được giữ riêng biệt và hiển thị đầy đủ trên bản đồ.** Đây là yêu cầu của phần hiển thị bản đồ, độc lập với việc chống trùng khi import.

Chưa chỉnh sửa chức năng hiện tại.

Lưu phản hồi: SAVED

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
