# Phản hồi ChatGPT mới nhất — Hộ Kinh Doanh
Cập nhật: 25/12/2026 (Asia/Ho_Chi_Minh)
Project: Hộ Kinh Doanh
Repository: ngocnhanvo/escvn-actions
Branch: main
Task status: PARTIAL — đã kiểm tra và mô phỏng, chưa ghi production

Người dùng yêu cầu cộng/trừ trực tiếp kinh độ/vĩ độ trong database, không chỉ dịch điểm hiển thị; điểm mới phải thuộc xã/phường đã đăng ký.

Kiểm tra API công khai: 486 hộ đang hiển thị, 468 hộ thuộc 14 nhóm trùng tọa độ trên 8 xã/phường. 18 hộ có tọa độ riêng. Đối chiếu 8 MultiPolygon GeoJSON 2025 theo mã xã/phường từ bộ dữ liệu tham khảo thanglequoc/vietnamese-provinces-database.

Mô phỏng lưới lục giác 15 m, dùng point-in-polygon và khoảng cách tối thiểu 20 m tới ranh giới cho các điểm mới. Đã sinh 468 điểm hợp lệ theo bộ ranh giới tham khảo, dự kiến 456 bản ghi thay đổi nếu xử lý cả nhóm có tọa độ gốc ngoài hoặc sát ranh giới, giữ 12 điểm gốc. Nhóm lớn nhất 244 hộ có độ dịch tối đa khoảng 123 m. Một nhóm 2 hộ nằm ngoài phường đăng ký khoảng 1,85 km và cần dịch khoảng 1,9 km để vào phường; cần xác nhận riêng. Nhóm 2 hộ khác có vị trí sát ranh giới khoảng 3 m; có thể dịch nhẹ. Mô phỏng chưa kiểm tra khoảng cách với 18 hộ không trùng. Bản đồ ranh giới chỉ là nguồn tham khảo; tọa độ dịch là gần đúng, không phải địa điểm thực tế đã xác minh.

Đề xuất triển khai batch một lần, sao lưu ID/tọa độ gốc, kiểm tra toàn bộ dữ liệu và tính duy nhất sau làm tròn 6 chữ số, cập nhật trực tiếp lat/lng theo ID và điều kiện tọa độ gốc trong transaction, không tạo/xóa hộ, không sửa thông tin khác, xóa cache công khai sau commit và đối chiếu lại API bản đồ. Không dùng import vì import hiện bỏ qua bản ghi trùng. Chưa có chức năng batch cập nhật phù hợp trong source, chưa ghi database hoặc sửa source ứng dụng. Chờ xác nhận xử lý nhóm ngoài phường và bước ghi production. Không công bố dữ liệu từng hộ trong nhật ký.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
