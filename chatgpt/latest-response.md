# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-09 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main
- Trạng thái công việc: GIAI_DOAN_1_DA_HOAN_TAT
- Run kiểm kê: https://github.com/ngocnhanvo/escvn-actions/actions/runs/48255751085

## Giai đoạn 1 — Đối chiếu dữ liệu Microsoft Licenses

Đã xác định cấu trúc kỹ thuật: Hai trang sử dụng nội dung WordPress, được Astro hiển thị qua PublicPage.astro. FAQ sử dụng component Banquyenmicrosoft_00.astro và lấy dữ liệu từ ESC Table. Phạm vi kiểm kê: section, sản phẩm, giá, CTA, Page ID, locale, bảng FAQ và ảnh nguồn. Chưa có thay đổi nào đối với hai trang website.

## 1. Kết quả kiểm kê WordPress trực tiếp

| Thuộc tính | Tiếng Việt | Tiếng Anh |
|---|---|---|
| Page ID | 47204 | 47206 |
| Slug | ban-quyen-microsoft | microsoft-licenses |
| product_lang | vi | en |
| origin_page_id | rỗng | 47204 |
| Trạng thái | publish | publish |
| Lần sửa CMS | 2026-10-01T07:19:44 GMT | 2026-09-01T21:10:25 GMT |
| FAQ shortcode | banquyenmicrosoft_00 | banquyenmicrosoft_00 |

FAQ tiếng Việt gồm 5 câu, được cả hai Page dùng chung. Bảng banquyenmicrosoft_00_en chưa tồn tại. Cần tạo bảng EN độc lập, dịch 5 Q/A và thay shortcode Page 47206.

Ảnh nội dung: 6 vị trí trên mỗi trang, cùng srcset, đúng thứ tự, tất cả tải thành công. Trong WordPress Editor có 7 thẻ img kể cả ảnh preview ESC Table; các ảnh ở hai Page giống nhau. Văn bản ALT của ảnh trang EN còn tiếng Việt; chỉ dịch ALT, không đổi ảnh.

## 2. Chênh lệch nội dung đã xác minh trên production

| Hạng mục | VI nguồn chuẩn | EN hiện tại |
|---|---|---|
| Windows 11 Home | 3.430.000đ | 3.170.000đ |
| Windows 11 Pro | 5.130.000đ | 3.570.000đ |
| Windows 11 Pro for Workstations | 5.240.000đ | 5.240.000đ |
| Windows Server 2025 User CAL | 1.340.000đ | Thiếu |
| Windows Server 2025 Standard 16 Core | 25.450.000đ | Thiếu |
| Office Home 2024 | 2.970.000đ | Thiếu |
| Office Home & Business 2024 ESD | 5.450.000đ | Thiếu |
| Office 2024 | Hai gói Office đúng | Hiển thị nhầm ba Windows 11 |
| Microsoft 365 Personal | 1.680.000đ/năm | Thiếu, còn khối so sánh chung |
| Microsoft 365 Family | 1.980.000đ/năm | Thiếu, còn khối so sánh chung |
| Visio 2024 | 2 gói | 2 gói, chữ VI |
| Project 2024 | 2 gói | 2 gói, chữ VI |
| FAQ | 5 câu VI | 5 câu VI cùng bảng |

Section H2: VI 8, EN 7. H1, html lang đúng hai phiên bản, nhưng phần thân EN vẫn chủ yếu tiếng Việt. CTA: VI 11, EN 10; tất cả nút đăng ký trên EN hiện trỏ /lien-he, cần chuyển sang tuyến EN /contact sau kiểm tra identity. Responsive 390px: không xuất hiện tràn ngang.

## 3. Bằng chứng và bước tiếp theo

GitHub Actions run 48255751085 PASS, CMS errors=0, public problems=0. Snapshot artifacts gồm cms.json, public.json, vi/en desktop screenshots và vi/en mobile screenshots. Link run: https://github.com/ngocnhanvo/escvn-actions/actions/runs/48255751085

Giai đoạn 1 đã hoàn thành, chưa cập nhật WordPress/Page/TablePress, chưa build/deploy Astro. Bước tiếp theo là Giai đoạn 2 chuẩn hóa bản dịch EN, lập mapping chính xác và sao lưu raw dữ liệu trước khi có thao tác ghi.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
