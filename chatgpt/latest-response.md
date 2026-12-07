# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-07 12:12 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-astro + webnvnesc/vps-buildweb + ngocnhanvo/escvn-actions
- Branch: `master` + `main`
- Trạng thái: DONE

Đã đổi hành vi nút **Lên đầu trang** khi đi vào footer theo phương án opacity:

- Kích thước giữ `48×48`, bằng nút chat.
- Khi ở vùng nội dung: opacity 100%.
- Khi footer đi vào viewport: nút vẫn giữ nguyên vị trí và **giảm xuống 40% opacity**, không bị ẩn.
- Nút vẫn tương tác được, vẫn nằm trong tab order và không bị aria-hidden.
- Hover hoặc keyboard focus trên footer sẽ đưa opacity trở lại 100%.
- Khi đang ở đầu trang, nút vẫn ẩn như cũ.

Source Astro `master`: `2e36e5d392b5340809523ebe02dc24b4e7128e3d`.

Production:
- Request run `47754332684`: completed/success.
- Build/deploy run `47754348352`: SUCCESS.
- `BUILD_SUCCESS=PASS`, `DEPLOY_READY=PASS`, release-marker đúng SHA, `ESC_PRODUCTION_QA_PASS=PASS`.

Browser QA production run `47754477326`: SUCCESS.
- Footer opacity: `0.4`.
- Hover opacity: `1`.
- Pointer events: `auto`.
- `aria-hidden=false`.
- Back-to-top: `48×48`; chat: `48×48`.
- Workflow QA tạm đã được dọn sau nghiệm thu.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
