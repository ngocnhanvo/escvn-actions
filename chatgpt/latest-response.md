# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-06 11:57 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-astro + ngocnhanvo/escvn-actions
- Branch: `master` + `main`
- Trạng thái: DONE

Đúng, luồng này đang thêm vào **giỏ Member**, hoàn toàn không đi qua WooCommerce.

Đã xử lý dứt điểm lỗi nút bị treo ở “Đang thêm vào giỏ…”:

- Nguyên nhân gốc: browser trước đây POST trực tiếp cross-origin sang `member.esc.vn/api/cart/add.php` và không có timeout; QA cũ lại mock Member network nên không bắt được lỗi production thật.
- Đã chuyển thao tác add cart sang proxy same-site `/api/member-cart/add`: browser gọi ESC, server ESC gọi Member production.
- Proxy có timeout 8 giây; Member chậm hoặc mất kết nối sẽ trả lỗi rõ ràng thay vì spinner vô hạn.
- Lỗi build do đặt test trong `src/pages/api` đã được sửa; bản route-safe là Astro `840781498b0aa5126aecd4c90857449d7a1e7335`.
- QA thật sau deploy bắt thêm lỗi Member trả `403 origin_not_allowed`; đã sửa proxy forward `Origin: https://esc.vn` và `Referer: https://esc.vn/` tại Astro `8600ea640695c01383fa55c7994600b5e1dcee0a`.
- Deploy production run `47610403164`: PASS.
- Browser QA production rerun `47610077942`: PASS toàn bộ:
  - `nhanesc.vn` đã đăng ký → gợi ý `nhanesc.net`: PASS.
  - Domain trống → CTA đăng ký: PASS.
  - Member trả cart key thật 64 ký tự: `ESC_DOMAIN_REAL_MEMBER_CART_KEY=PASS length=64`.
  - Chuyển sang `member.esc.vn/cart.php?c=<cart-key>`: `ESC_DOMAIN_CART_HANDOFF_QA=PASS`.
  - `ESC_DOMAIN_MEMBER_ADD=REAL_PRODUCTION_PROXY`.

Nếu tab ESC đang mở từ trước lúc deploy, F5 một lần để lấy JS mới. Sau đó nút đăng ký domain sẽ đi vào **Member cart thật**, không phải Woo và không còn treo vô hạn.

Chế độ code: auto-build
Cổng ghi source: source-commit-actions (chưa có giá trị)
Trạng thái: DONE — hoàn tất
