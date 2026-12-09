# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-09 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main
- Trạng thái công việc: PLAN_ONLY (không chỉnh sửa website)

# Kế hoạch đồng bộ trang Microsoft Licenses (EN)

**Nguồn chuẩn:** [Bản quyền Microsoft – tiếng Việt](https://esc.vn/ban-quyen-microsoft). **Trang cần cập nhật:** [Microsoft Licenses – tiếng Anh](https://esc.vn/microsoft-licenses).

**Nguyên tắc:** Bản EN phải có **cùng nội dung, cấu trúc, sản phẩm, giá, thứ tự và chức năng** như bản VI, nhưng phần chữ được dịch đầy đủ sang tiếng Anh. **Giữ nguyên ảnh gốc** (file, đường dẫn, vị trí, tỷ lệ hiển thị); không vẽ lại, chỉnh sửa hoặc tải ảnh mới. Không thay đổi trang VI.

### Các khác biệt đã xác minh

| Hạng mục | Hiện trạng bản EN | Hướng xử lý |
|---|---|---|
| Tiêu đề, mô tả, lợi ích, nút và FAQ | Phần thân vẫn chủ yếu bằng tiếng Việt | Dịch toàn bộ văn bản hiển thị |
| Windows 11 | Giá Home **3.170.000đ**, Pro **3.570.000đ** | Đồng bộ theo VI: **3.430.000đ** và **5.130.000đ** |
| Windows Server 2025 | Thiếu mục này | Bổ sung đúng 2 sản phẩm đang có ở VI |
| Office 2024 | Hiển thị nhầm các sản phẩm Windows | Thay bằng đúng 2 gói Office 2024 và giá tương ứng |
| Microsoft 365 | Còn nội dung so sánh cũ | Đồng bộ 2 gói Personal và Family cùng mô tả, giá theo năm của VI |

Đây là các lỗi về **dữ liệu và cấu trúc**, không chỉ là lỗi dịch thuật. <Cite refs={["turn783833view0","turn783833view1"]}/>

### Kế hoạch thực hiện

1. **Kiểm kê và sao lưu:** Đối chiếu hai trang trên production; xác định Page ID, ACF `product_lang`, nội dung WordPress Editor, bảng ESC Table/TablePress, liên kết CTA và danh sách ảnh. Chụp bản gốc để có thể khôi phục.
2. **Chuẩn hóa nội dung EN:** Lấy phiên bản VI hiện hành làm chuẩn từng section, từng sản phẩm, giá, đặc điểm, lưu ý và FAQ. Dịch chính xác thuật ngữ Microsoft/OEM/ESD; giữ nguyên SKU, số tiền VND và thời hạn cấp phép.
3. **Cập nhật đúng nguồn CMS tiếng Anh:** Chỉ chỉnh Page `microsoft-licenses` và bảng FAQ tiếng Anh nếu có liên kết bảng riêng. Không dùng bảng VI làm nguồn nội dung EN; chỉ sửa Astro khi có văn bản bị cố định trong component.
4. **Kiểm thử đối chiếu độc lập:** So số lượng, tên và thứ tự section/card; SKU, giá, CTA, link nội bộ, ảnh gốc và khả năng chuyển VI ↔ EN. Quét chữ tiếng Việt còn sót ngoài ảnh; kiểm tra desktop/mobile và SEO/ngôn ngữ trang.
5. **Phát hành và xác minh:** Sau khi thay đổi được triển khai, dùng đúng pipeline production hiện có, kiểm tra trạng thái build và Playwright trên cả hai URL; nếu không đạt, khôi phục dữ liệu EN từ bản sao lưu.

**Tiêu chí nghiệm thu:** Nội dung EN khớp bản VI về dữ kiện và cấu trúc, 100% văn bản HTML cần dịch là tiếng Anh, ảnh không bị thay đổi, bản VI giữ nguyên và toàn bộ tương tác hoạt động.

**Hiện tại chỉ lập kế hoạch; chưa chỉnh sửa website, WordPress hay triển khai bản build.**

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
