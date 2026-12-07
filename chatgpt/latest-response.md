# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-07 11:18 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-astro + webnvnesc/vps-buildweb + ngocnhanvo/escvn-actions
- Branch: `master` + `main`
- Trạng thái: DONE

Xong rồi. Tui đã đổi theo rule chung trên ESC: mọi CTA mua hàng dùng Member mà **không có Member Product ID** sẽ tự chuyển thành **“Liên hệ”**, trỏ tới `/lien-he` (tiếng Anh: `/contact`), không gọi API Member và không còn hiện lỗi kỹ thuật “Gói chưa có Member Product ID”.

Trang chi tiết sản phẩm cũng dùng cùng hành vi: nếu thiếu Member Product ID thì hiển thị **Liên hệ** và nội dung tư vấn thân thiện thay vì thông báo cấu hình nội bộ.

Source Astro đã lên `master` tại commit `4e2854e5ff5ea7ba6284d5bb895449419ebd9000`. Production run `47748177345` đã SUCCESS, xác nhận đúng source SHA, `BUILD_SUCCESS=PASS`, signed FTPS/activation PASS và `ESC_PRODUCTION_QA_PASS=PASS`. Production request run `47748159378` cũng SUCCESS.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
