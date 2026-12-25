# Phản hồi ChatGPT mới nhất — Hộ Kinh Doanh
Cập nhật: 09:41 25/12/26 (Asia/Ho_Chi_Minh)
Project: Hộ Kinh Doanh
Repository: ngocnhanvo/escvn-actions
Branch: main
Task status: DONE — public map data read-only inspection

**Có, tôi đọc được dữ liệu thực tế từ hệ thống bản đồ hộ kinh doanh ESC.**

Kết quả kiểm tra ban đầu trên API production:

- Tổng số hộ kinh doanh đã công khai: **486 hộ**.
- Số hộ đã có tọa độ: **486/486 (100%)**.

### Kết quả rà soát tọa độ trùng

- **468 hộ (96,3%)** có tọa độ trùng với ít nhất một hộ khác.
- **14 nhóm** tọa độ trùng.
- Chỉ có **32 vị trí tọa độ phân biệt**, trong đó 18 vị trí có đúng một hộ.

| Vĩ độ | Kinh độ | Số hộ cùng tọa độ |
|---:|---:|---:|
| 10.250800 | 105.859820 | **244** |
| 10.185160 | 105.830790 | **86** |
| 10.365120 | 105.681010 | **81** |
| 10.227460 | 105.766170 | **19** |
| 10.368890 | 105.560520 | **13** |
| 9 vị trí còn lại | | 25 |

Tôi đọc được ID, tên, mã ngành nghề và tọa độ của từng hộ trong [API dữ liệu bản đồ](https://admin.esc.vn/wp-json/esc-hkd/v1/map/points). Đây là dữ liệu hộ đã công khai; chưa phân biệt được hồ sơ nào do import, đăng ký trực tuyến hoặc đang chờ duyệt.

Nhóm 244 hộ cùng một tọa độ rất có thể là tọa độ đại diện khu vực, chưa phải vị trí chính xác của từng hộ.

**Tôi có thể xuất danh sách 468 hộ trùng tọa độ ra Excel**, chia theo 14 nhóm để bạn rà soát và bổ sung tọa độ chính xác. Chưa chỉnh sửa bất kỳ dữ liệu hộ kinh doanh nào.

Lưu phản hồi: SAVED

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
