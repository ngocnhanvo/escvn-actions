# ChatGPT Latest Response

- Ngày: 2026-12-14 (Asia/Ho_Chi_Minh)
- Project: ESC.VN — ESC Seasonal Theme V1.0
- Trạng thái: DONE
- Astro source: ngocnhanvo/escvn-astro master `f511e2adcf23500084b171db35d433255ffe8d0f`
- PHP Visual Builder: ngocnhanvo/escvn-php master `6da818c7ce54dde90e0544e43817dda11983c223`

## Seasonal custom Media Library images
Đã bổ sung chức năng tự chọn/upload ảnh riêng cho đúng 3 trường:
1. ✨ Đèn Noel trên header
2. 🎀 Nền lễ hội cho thanh menu
3. 🌲 Trang trí cây thông

Mỗi trường có:
- `Chọn / upload ảnh` → mở WordPress Media Library (có Upload files + Media Library).
- thumbnail + trạng thái `Đang dùng ảnh riêng`.
- `Dùng ảnh mặc định` → xóa bản nháp ảnh riêng và quay về artwork mặc định.
- thay đổi phản ánh ngay trong Visual Builder Preview; chỉ ghi WordPress khi bấm Lưu cấu hình.

## Dữ liệu
3 key mới, optional và backward-compatible:
- `assets.christmas_lights_url`
- `assets.menu_background_url`
- `assets.pine_decoration_url`

Bảng `seasonal_theme_00` schema cũ vẫn đọc bình thường. Key thiếu mặc định chuỗi rỗng. Lần lưu đầu tiên có ảnh riêng, writer có thể append key cần thiết an toàn.
Media URL được chuẩn hóa thành URL tuyệt đối của ESC uploads trước Preview/lưu:
`https://admin.esc.vn/wp-content/uploads/...`
Frontend chỉ chấp nhận ảnh raster thuộc uploads của `admin.esc.vn` / `esc.vn`.

## Runtime
- Đèn Noel: URL riêng override `/seasonal/christmas-lights.webp`.
- Nền menu: URL riêng dùng background cover/center; URL trống dùng nền lễ hội CSS mặc định.
- Cây thông: một ảnh riêng được render ở 2 góc; góc phải mirror; URL trống dùng `/seasonal/christmas-pine-corner.webp`.

## Bằng chứng
- Seasonal source QA `49197589313`: SUCCESS.
- PHP deploy `49197596412`: SUCCESS.
- WordPress Build Website/VPS production `49197920767`: SUCCESS.
  - `WORDPRESS_DIRECT_SOURCE_SHA=f511e2adcf23500084b171db35d433255ffe8d0f`
  - activation + production smoke PASS.
- PHP URL-normalization deploy `49199242926`: SUCCESS.
- Focused Media Library QA `49199748286`: SUCCESS.
- QA checks PASS:
  - `threeControls`
  - `mediaUploadRoute`
  - `customLightsPreview` / `lightsFallback`
  - `customMenuPreview` / `menuFallback`
  - `customPinePreview` / `pineFallback`
  - `cancelNoCmsWrite`
- `mutationRequests=0`, `cleanup_remaining=0`.
- QA tạm đã được xóa sau nghiệm thu.

## Sử dụng
Ctrl+F5 Visual Builder → Mở Seasonal Theme. Dưới 3 mục nêu trên chọn `Chọn / upload ảnh`; có thể upload file mới hoặc chọn Media Library. Preview đổi ngay. Nếu không thích, bấm `Dùng ảnh mặc định`. Khi chốt, bấm `Lưu cấu hình`.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
