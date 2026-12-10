# Phản hồi ChatGPT mới nhất — ESC.VN

- Ngày: 2026-12-10 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main
- Trạng thái công việc: DONE — Promotion Center V2.0 Bước 6

## Kết quả Bước 6

Đã hoàn tất kiểm thử dữ liệu, Desktop/Mobile và toàn bộ tương tác chính của ESC Promotion Center V2.0 trên build static CI, không deploy production.

### Source đã kiểm thử
- Astro: ngocnhanvo/escvn-astro@master `d91ea45974eaa652a0d2ff03799c8918f7d1726f`.
- PHP / Visual Builder: ngocnhanvo/escvn-php@master `6b3787a34472610a5d18dddaa5d14bae1d82d7ef`.
- Trong Bước 6 phát hiện lỗi filter thực tế: JS đặt thuộc tính `hidden` nhưng utility `flex` vẫn giữ card hiển thị.
- Đã sửa tối thiểu trong `Khuyenmai_00.astro`: card/group/empty-state có `hidden` luôn `display:none!important`.
- Commit sửa lỗi: `d91ea45974eaa652a0d2ff03799c8918f7d1726f` — `Fix promotion filtering`.

### Dữ liệu ESC Table
- `khuyenmai_00`: 15 fields, 7 rows.
- 2 featured + 5 regular, 7 enabled.
- Static S1: `meta.api=""`.
- Christmas end: 2026-12-31.
- International domain end: 2025-12-31.
- IO.VN coupon: IO100.
- Page `/khuyen-mai`: Page ID 606.
- Page 606 hiện vẫn chưa sở hữu `khuyenmai_00` (`pageOwnsTable=false`).

### QA cuối
- GitHub Actions run `48511784880`: SUCCESS.
- PHP lint 3 file Builder: PASS.
- ESC Builder site adapter: PASS.
- Builder regression: 1 file / 4 tests PASS.
- `pnpm run build-git`: PASS trong workspace CI, `deployed=false`, static root `dist/client`.
- Desktop 1440×1000: PASS.
- Mobile 390×844: PASS.
- 7 cards đúng dữ liệu; 2 featured + 5 regular.
- Category filters: hosting, email, ten-mien, ssl — PASS.
- Status counts tại thời điểm test: active=1, upcoming=0, unlimited=5, expired=1.
- Popup: mở/đóng, nút close, Escape, backdrop — PASS.
- Regular cards không render banner image trên card.
- Desktop regular grid 3 cột; Mobile 1 cột.
- Không horizontal overflow.
- Console errors: 0; page errors: 0.
- QA evidence artifact: `promotion-center-step6-48511784880`, artifact ID `16386951802`.
- Cleanup remaining: 0.

### Phạm vi chưa thực hiện
- Không chỉnh sửa WordPress Page 606 trong Bước 6.
- Không gắn `khuyenmai_00` vào Page 606.
- Không deploy production.
- Không tuyên bố live Visual Builder Save/readback PASS khi Page chưa sở hữu bảng.
- Chưa thực hiện Bước 7.
- Không triển khai ESC Smart Promotion Banner V1.0.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
