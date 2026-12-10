# Phản hồi ChatGPT mới nhất — ESC.VN

- Ngày: 2026-12-10 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main

Có Application Password rồi thì bước tiếp theo là **gắn tài khoản đó vào AI client hỗ trợ MCP**.

Điền như sau:

1. **MCP Server / Remote MCP URL**  
   `https://admin.esc.vn/wp-json/mcp/esc-ai-content`

2. **Authentication**  
   Chọn **Basic Auth**.

3. **Username**  
   Username WordPress của chính nhân viên đó.

4. **Password**  
   Dán **Application Password** vừa tạo, không dùng mật khẩu đăng nhập WordPress thông thường.

Sau khi Connect thành công, AI sẽ thấy các tool ESC đã cấp. Có thể test bằng:
- “Cho biết tôi đang kết nối bằng tài khoản WordPress nào.”
- “Tạo cho tôi một bài viết nháp tiêu đề Test AI Connector.”

Bài mới mặc định là **Draft**; quyền publish vẫn theo đúng quyền WordPress của user đó.

Nếu AI client chỉ cho nhập Header thay vì Basic Auth thì có thể cấu hình Authorization tương đương, nhưng **không nên gửi Application Password vào chat**.

Nếu ông nói ông đang dùng **ChatGPT, Claude, Gemini, Cursor hay VS Code**, tui có thể chỉ đúng từng ô phải điền cho client đó.

Lưu báo cáo: SAVED.
Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
