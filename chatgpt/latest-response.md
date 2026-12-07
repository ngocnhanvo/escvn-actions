# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-07 13:56 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-php + ngocnhanvo/escvn-actions
- Branch: `master` + `main`
- Trạng thái: DONE

Đúng, CTA trước đó chưa bám đủ vào thông tin Agent đang yêu cầu vì `Agent::buildSuggestions()` chủ yếu chọn nút theo **chủ đề câu hỏi ban đầu**. Ví dụ có chữ Hosting thì dễ rơi vào bộ cứng “So sánh gói / Tư vấn theo lượng truy cập / Xem khuyến mãi”.

Đã đổi cơ chế production:
- Ưu tiên **câu hỏi/bước tiếp theo mới nhất trong chính phản hồi Agent** trước CTA chủ đề chung.
- Nhớ các trường Agent đã yêu cầu ở các lượt trước và chỉ tiếp tục hỏi phần khách **chưa cung cấp**.
- Khi khách trả lời một CTA, bước kế tiếp tự chuyển sang thông tin còn thiếu, không quay vòng.
- Các nhóm đã hỗ trợ gồm: loại website, số website, lượng truy cập/tháng, dung lượng, người dùng đồng thời/giờ cao điểm, tính năng thanh toán-video-ảnh, ngân sách, số tài khoản email và trạng thái tên miền.
- Nhãn CTA và prompt gửi vào chat được tách riêng, nên nút ngắn gọn nhưng khi bấm vẫn gửi câu trả lời đầy đủ.
- CTA giao dịch như đăng ký tên miền/thêm giỏ vẫn được ưu tiên và không bị suggestions cạnh tranh.

Với luồng Hosting đã QA live:
1. Agent cần loại website → `Website giới thiệu / Blog / Website bán hàng`.
2. Chọn Website giới thiệu → `Dưới 1.000 / 1.000–10.000 / Trên 10.000 lượt/tháng`.
3. Sau khi chọn lượng truy cập, Agent live đổi câu hỏi sang **số website / dung lượng / truy cập đồng thời** → CTA đổi ngay thành `1 website / 2–5 website / Trên 5 website`.

Source PHP production: `0c6ed88192d89aa73ee85079106fd4df7497306a`.

Kiểm thử / deploy:
- Regression `ESC_AGENT_CONTEXTUAL_SUGGESTIONS=PASS`.
- PHP deploy run `47766989692`: SUCCESS; Agent.php được publish FTPS đúng checksum, WordPress smoke PASS, RAG index PASS.
- Live browser QA `47767487141`: SUCCESS; cả 3 bước CTA theo hội thoại thật đều PASS.
- Regression test đã được gắn cố định vào workflow deploy Agent để các thay đổi sau không làm mất hành vi này.
- Workflow live QA tạm đã được dọn sau nghiệm thu.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
