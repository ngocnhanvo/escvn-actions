# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-09 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main
- Trạng thái công việc: PLAN_ONLY
- Phạm vi: Kế hoạch trang ESC Vibe Host; chưa sửa source/CMS/production

## Nguyên văn phản hồi cuối cùng

## Kế hoạch thêm trang ESC Vibe Host

Tôi đề xuất URL mặc định: `/vibe-host`. Hiện tại **chưa chỉnh sửa source, WordPress hoặc production**.

### Phạm vi nguồn dữ liệu

| Khu vực | Cách triển khai |
|---|---|
| Header/Footer | Dùng nguyên `Layout.astro` hiện tại của ESC.VN; không sao chép header/footer trong file |
| Hero, tab triển khai, AI/MCP, dữ liệu, quy trình, FAQ, form | Viết trong `VibeHostPage.astro`; không tạo TablePress |
| 3 thẻ Starter/Standard/Pro | Duy nhất một ESC Table `vibehost_00`, `meta.api = Product` |
| Tên, giá, tính năng, Member ID | Lấy từ WooCommerce Product; TablePress chỉ giữ tham chiếu, thứ tự và trạng thái nổi bật |
| Form tư vấn | Giữ đúng hành vi file: mở email gửi `e-sales@esc.vn`; chưa đổi sang API gửi trực tiếp |

### Các bước thực hiện

1. **Kiểm kê sản phẩm:** xác minh ba gói và mapping Member ID `133200 / 133300 / 133400`; nếu thiếu mới lập danh sách sản phẩm WooCommerce cần tạo.
2. **Tạo ESC Table sản phẩm:** cấu trúc chuẩn hai hàng tiêu đề + ba dòng Product; Standard được đánh dấu nổi bật; chèn bằng **Insert Code**.
3. **Tạo WordPress Page:** tiêu đề “ESC Vibe Host”, slug `vibe-host`, `key=vibe-host`, `action=VibeHostPage`; không thêm menu nếu chưa được yêu cầu.
4. **Xây giao diện Astro:** bỏ toàn bộ `shell-header`, `shell-footer`, CSS `body` và khai báo `font-family`; kế thừa font ESC.VN, scope CSS/Tailwind riêng, giữ tab, FAQ, sticky navigation và mobile CTA.
5. **Tạo renderer sản phẩm:** `Vibehost_00.astro` đọc Product thật, giá/đặc tính readonly; hỗ trợ chọn và đổi thứ tự card trong Visual Builder theo cơ chế chung.
6. **Kiểm thử:** `pnpm test:run`, `pnpm check`, `pnpm run build-git`; kiểm tra desktop/mobile, Header/Footer, tab, FAQ, link Member, form mail, SEO, Visual Builder và REST readback.
7. **Phát hành:** chỉ build production và QA live sau khi các bước trước đạt PASS.

Tôi đề xuất dừng nghiệm thu sau từng bước; ngoài `vibehost_00` sẽ không tạo thêm TablePress nào.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
