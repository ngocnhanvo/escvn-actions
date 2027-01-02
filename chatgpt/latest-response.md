# Phản hồi ChatGPT mới nhất — ESC.VN
Cập nhật: 2027-01-02 10:20:14 (Asia/Ho_Chi_Minh)
Project: ESC.VN
Repository: ngocnhanvo/escvn-actions
Branch: main
Task status: DONE — CV tab visibility
Lưu phản hồi: SAVED

Đã sửa xong và triển khai thành công trên [trang Tên miền miễn phí](https://esc.vn/ten-mien-mien-phi/).

- **.ID.VN:** khối CV hiển thị bình thường.
- **.BIZ.VN:** ẩn hoàn toàn, chiều cao 0 px, không để khoảng trắng.
- Chuyển lại .ID.VN: CV hiện ngay; FAQ và nút đăng ký vẫn hoạt động.

Kiểm thử: 20 lượt chuyển tab trên 5 kích thước màn hình và kiểm tra trực tiếp website đều PASS. Chỉ sửa một dòng Tailwind trong `Domainfree_05.astro`, không thêm JavaScript hay sửa dữ liệu WordPress. Chưa đo lại Lighthouse hoặc đăng nhập kiểm thử Visual Builder.

[Commit 54cc997](https://github.com/ngocnhanvo/escvn-astro/commit/54cc9974bd252ecd8867107375f40579c5d991ef) · [Build PASS](https://github.com/webnvnesc/vps-buildweb/actions/runs/53240957919)

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
