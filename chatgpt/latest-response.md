# Phản hồi ChatGPT mới nhất — ESC.VN

- Ngày: 2026-12-10 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main

Có thể áp dụng đúng mô hình trung gian đã dùng với Design RAG cho `admin.esc.vn`:

`ChatGPT web → GitHub command bridge → GitHub Actions → admin.esc.vn → WordPress`

ChatGPT không cần kết nối MCP trực tiếp. Actions đóng vai trò MCP client/bridge gọi endpoint ESC hiện có.

Điểm cần xử lý trước khi dùng cho cả công ty:
1. Identity: không tin field `user` do AI gửi; phải lấy danh tính từ GitHub actor đã xác thực rồi ánh xạ sang WordPress user.
2. Secrets: không đưa Application Password vào issue/commit/log. Tốt hơn dùng GitHub OIDC hoặc một service credential + server-side actor mapping, không dùng tài khoản WordPress chung.
3. Permissions: mặc định tạo Draft; publish là action riêng và WordPress vẫn kiểm tra `publish_posts`.
4. Reliability: request ID/idempotency, chống gửi trùng, timeout, audit, rate limit.
5. Privacy: nếu dùng GitHub Issue/command file thì nội dung bài sẽ tồn tại trong private Git history/issue; nội dung nhạy cảm nên dùng một command inbox ngắn hạn trên admin.esc.vn thay vì lưu toàn bộ trên GitHub.
6. Latency/quota: Actions phù hợp thao tác đăng bài vài lần/phút hoặc ít hơn, không phù hợp hội thoại tool-call liên tục realtime.

Khuyến nghị: dùng một private command bridge riêng cho ESC; GitHub chỉ làm transport/audit, còn quyền thật và mapping user nằm ở WordPress.

Lưu báo cáo: SAVED.
Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
