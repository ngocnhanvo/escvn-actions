# Phản hồi ChatGPT mới nhất — Hộ kinh doanh
Cập nhật: 22/12/2026 (Asia/Ho_Chi_Minh)
Project: Hộ kinh doanh / ESC.vn
Repository: ngocnhanvo/escvn-actions
Branch: main
Task status: DONE — Danh sách HKD WordPress: bộ lọc tìm kiếm, triển khai và QA thành công

Đã cập nhật [WordPress → Hộ kinh doanh → Danh sách](https://admin.esc.vn/wp-admin/admin.php?page=esc-hkd-businesses):
- Ẩn cột Mã (ID giữ nội bộ), bảng còn Hộ kinh doanh | Ngành nghề | Tỉnh/thành phố | Phường/xã | Trạng thái | Thao tác. Tên ngành, địa giới dùng JOIN dữ liệu thật, phường phải khớp tỉnh; không hardcode. Chỉ hiển thị hồ sơ non-demo.
- Trạng thái Công khai (xanh), Ẩn (xám); edit và delete sử dụng WordPress Dashicons (có tooltip/aria-label). Trang tiếp/trước chỉ hiện khi cần.
- Xóa vĩnh viễn có trang xác nhận riêng (GET chỉ đọc; xác nhận thực hiện POST yêu cầu manage_options và nonce gắn ID), transaction chỉ xóa đúng hồ sơ non-demo, chặn hồ sơ có đơn cập nhật pending, không xóa lịch sử đăng ký. Không thay đổi schema hay Astro; REST đọc runtime, không cần build. Không xóa bất kỳ hồ sơ thật nào trong QA.
- PHP master 6a86a29611246e56fed01d484f84c8f289521e01, deploy & production Playwright PASS https://github.com/ngocnhanvo/escvn-actions/actions/runs/51002902775 ; fixture transaction PASS (xóa target, giữ unrelated/history, chặn pending/demo/missing, rollback khi lỗi). Production QA 2 hồ sơ hiện tại vẫn còn nguyên, tên được đối chiếu API, màu/6 cột/icon edit/delete PASS, xác nhận và hủy PASS, anonymous/method/nonce guards PASS, REST và danh sách đơn đăng ký không đổi.
- Architecture CI tồn tại từ trước vẫn fail: https://github.com/ngocnhanvo/escvn-actions/actions/runs/51002898907 (Private escvn-php must not contain active GitHub Actions workflows); không thuộc phạm vi chỉnh sửa, không đổi workflow trong repo PHP.
- Checkpoint kế thừa: Goong Geocode V2 focus Astro master deb3f5a6a52481d02bad5a1714d59f14b4aa60d1 production mock QA PASS; kiểm soát chi phí WordPress từ PHP commit 8f11ccffe90fc40a3952d1b6d72def7e18cdb7b7, run 50995470030 PASS, REST capability true, default 300/ngày UTC 20/IP/giờ cache 10 phút. Không sửa các cấu hình này trong yêu cầu Danh sách.

Cập nhật tiếp: bỏ class button và toàn bộ viền/nền/bóng của icon edit/delete; icon Dashicons 20px, vùng click 32px trong suốt, màu xanh/đỏ, giữ focus-visible cho bàn phím và tooltip/aria-label. Chỉ sửa CSS/markup của hai link, không đổi handler xóa/sửa. PHP master 974094c7a073c506108321bc2fb3204250df7cf6; [Deploy và Playwright PASS](https://github.com/ngocnhanvo/escvn-actions/actions/runs/51004816203), xác minh computed CSS không border/background/shadow, icon-only, edit/delete confirm cancel, 2 hồ sơ và REST unchanged. Không xóa hồ sơ; không build Astro.

Cập nhật tiếp: bộ lọc tìm kiếm trên Danh sách HKD (WordPress): từ khóa tên/địa chỉ/mã số thuế và tìm không dấu qua search_text, ngành nghề, tỉnh/thành phố, phường/xã phụ thuộc tỉnh (chỉ hiện phường/xã có hồ sơ non-demo), trạng thái Công khai/Ẩn. Dùng GET và truy vấn chuẩn bị tham số, lọc toàn bộ danh sách trước phân trang, có số kết quả, xóa bộ lọc, thông báo không có kết quả, giữ bộ lọc khi phân trang/quay lại từ xác nhận xóa hoặc sửa. Không gọi API Goong, không đổi schema/dữ liệu, không build Astro. PHP master ff698d3de20a1e4432a442917bffed3a442bf1ad, [Deploy và Playwright PASS](https://github.com/ngocnhanvo/escvn-actions/actions/runs/51007624439): tìm không dấu, kết hợp 4 dropdown và phụ thuộc phường, không kết quả, số lượng và reset PASS; 2 hồ sơ nguyên vẹn; 6 cột/icon không khung/guard xóa/REST và đơn đăng ký PASS.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
