# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-07 12:23 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-astro + webnvnesc/vps-buildweb + ngocnhanvo/escvn-actions
- Branch: `master` + `main`
- Trạng thái: DONE

Đã chỉnh đúng yêu cầu mới cho nút **Lên đầu trang**:

- Khi đang ở đầu trang: nút vẫn ẩn.
- Khi bắt đầu xuất hiện sau khi cuộn: **opacity mặc định là 40% ngay từ đầu**, giống trạng thái trước đây khi nằm trên footer.
- Ở vùng nội dung và trên footer đều giữ cùng mức 40%, không đổi opacity theo footer nữa.
- Hover hoặc keyboard focus: opacity lên 100%.
- Nút vẫn tương tác được và giữ kích thước `48×48`, bằng nút chat.

Source Astro `master`: `53190576b6084ae093febb81055ad7dd03ef2029`.

Production:
- Request run `47755539233`: completed/success.
- Build/deploy run `47755556312`: SUCCESS.
- `BUILD_SUCCESS=PASS`, `DEPLOY_READY=PASS`, release-marker đúng SHA, `ESC_PRODUCTION_QA_PASS=PASS`.

Browser QA production run `47755765097`: SUCCESS.
- Mid-page opacity: `0.4`.
- Footer opacity: `0.4`.
- Hover opacity: `1`.
- Pointer events: `auto`.
- `aria-hidden=false`.
- Back-to-top: `48×48`; chat: `48×48`.
- Workflow QA tạm đã được dọn sau nghiệm thu.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
