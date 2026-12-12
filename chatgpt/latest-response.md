# ChatGPT Latest Response

- Ngày: 2026-12-12 (Asia/Ho_Chi_Minh)
- Project: ESC.VN — ESC Seasonal Theme V1.0, Visual Builder live Preview
- Trạng thái: DONE
- Source Astro: ngocnhanvo/escvn-astro master `0ab76ee697cff78a16271b3fa38101f1e12029cb`
- Source PHP: ngocnhanvo/escvn-php master `df43a8433c19848f76c6a5f7d9c322be1c15a098`

## Đã triển khai
- Khi mở cấu hình Seasonal Theme, Editor lấy giá trị WordPress và gửi bản nháp sang Preview iframe qua postMessage đã ràng buộc chính xác origin và parent.
- Preview sử dụng cùng H03 engine/H04 SVG và CSS với public để hiển thị live các hiệu ứng: mũ Noel, dây đèn, cành thông, tuyết, hộp quà. Có thể xem thử trước thời gian lên lịch; đây là mô phỏng trong Builder, không sửa ngày thực.
- Thay đổi các trường trong form áp dụng ngay vào Preview; nhấn Hủy đặt lại giá trị đã lưu; đóng cấu hình gỡ lớp xem thử, khôi phục DOM ban đầu.
- Homepage pine/snow bám `section[data-tablepress-preview="home_00"]` thật, không bám wrapper có ID trùng.
- Toàn bộ client Preview mới chỉ được import vào route ESC Builder đã xác thực; không bổ sung JS lên trang public.

## Bằng chứng
- PHP deploy `48951621381`: SUCCESS.
- Astro source QA `48952305758`: SUCCESS.
- Astro WordPress production Build `48952388131`: SUCCESS, signed VPS worker source SHA đúng `0ab76ee...`, build/deploy/production smoke PASS.
- Seasonal Preview Live QA read-only `48952840881`: SUCCESS, `SEASONAL_PREVIEW_LIVE_PASS`.
- QA checks: unsavedPreviewVisible, artMatchesProduction, instantToggle, snowCap, correctHomepageSection, cancelRestoresDeployedPreview, noCmsWrite — all PASS.
- `mutationRequests=0`, `cleanup_remaining=0`.
- Workflow vps-build-request `48951790442` thất bại do thiếu `BUILD_HUB_DISPATCH_TOKEN`; đã chuyển sang workflow WordPress Build Website có sẵn và build/deploy PASS, không tạo pipeline production khác.

## Hướng dẫn
Vào admin.esc.vn → Pages → Visual Builder → Trang chủ, bấm F5, mở Cấu hình Seasonal Theme. Thử công tắc bên phải; xem ngay trong Preview bên trái. Chỉ khi bấm Lưu cấu hình mới ghi WordPress; public cập nhật theo lịch/build hiện có.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
