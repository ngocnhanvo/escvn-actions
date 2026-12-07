# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-07 13:34 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-astro + ngocnhanvo/escvn-actions + webnvnesc/vps-buildweb
- Branch: `master` + `main`
- Trạng thái: DONE

Đã sửa đúng trường hợp trong ảnh: **mở lại popup khi đã có lịch sử chat thì CTA gợi ý vẫn xuất hiện ở cuối cuộc trò chuyện**.

Cơ chế mới:
- Nếu lượt trả lời gần nhất trước đó có `suggestions` do Agent sinh ra, lưu nhẹ theo session và khi mở lại sẽ **khôi phục đúng các gợi ý đó**.
- Nếu là lịch sử cũ chưa từng lưu suggestions, vẫn hiện 4 CTA mặc định: **Tìm tên miền / Tư vấn Hosting / Chọn SSL / Tôi cần hỗ trợ**.
- Khi người dùng gửi câu mới, nhóm gợi ý history cũ được bỏ đi; phản hồi mới sẽ tạo suggestions mới.
- Khi xóa lịch sử chat, suggestions đã lưu cũng được xóa.
- Không lưu/khôi phục các nút giao dịch cũ như **Đăng ký tên miền / Thêm vào giỏ**, tránh dùng trạng thái domain/sản phẩm đã cũ.
- Đã áp dụng đồng nhất cho **ESC native** và **Agent embed trên Member/id.esc.vn**.

Source Astro `master`: `a024cccd84f3161a7c48de96d57698b740d5b07b`.

Kiểm thử / production:
- Source QA `47764291475`: SUCCESS.
- Production request `47764357199`: SUCCESS.
- Build/deploy production `47764374119`: SUCCESS; `BUILD_SUCCESS=PASS`, `DEPLOY_READY=PASS`, `ESC_PRODUCTION_QA_PASS=PASS`.
- Browser QA `47764591215`: SUCCESS.
  - History cũ: 4 CTA mặc định PASS.
  - History có suggestions đã lưu: khôi phục đúng 3 suggestions ngữ cảnh PASS.
  - Member embed tại `id.esc.vn`: history cũ vẫn hiện CTA PASS.
- Production Agent QA cố định `47764718360`: SUCCESS.
- Workflow browser QA tạm đã được dọn sau nghiệm thu.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
