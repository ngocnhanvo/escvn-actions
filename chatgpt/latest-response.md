# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-07 12:05 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-astro + webnvnesc/vps-buildweb + ngocnhanvo/escvn-actions
- Branch: `master` + `main`
- Trạng thái: DONE

Đã tinh chỉnh nút **Lên đầu trang** theo phản hồi giao diện:

- Giảm kích thước desktop từ 56×56 xuống **48×48**, bằng đúng nút chat hiện tại.
- Giảm icon mũi tên và shadow để nhìn gọn hơn.
- Khi footer bắt đầu đi vào viewport, nút tự ẩn hoàn toàn: opacity 0, pointer-events none, aria-hidden true, tabindex -1. Không còn che link pháp lý/copyright ở cuối trang.
- Giữ vị trí giữa đáy màn hình khi còn ở vùng nội dung.

Source Astro `master`: `2d7edb5def74afc37ce660da1f2e37d31afbdd12`.

Production:
- Request run `47753272895`: SUCCESS.
- Build/deploy run `47753292792`: SUCCESS.
- `BUILD_SUCCESS=PASS`, `DEPLOY_READY=PASS`, release-marker đúng SHA, `ESC_PRODUCTION_QA_PASS=PASS`.

Browser QA production run `47753628756`: SUCCESS.
- Back-to-top: 48×48.
- Chat button: 48×48.
- Trước footer: back-to-top opacity 1, pointer-events auto.
- Ở cuối trang khi footer hiển thị: opacity 0, pointer-events none, aria-hidden true.
- Workflow QA tạm đã được dọn sau khi nghiệm thu.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
