# Phản hồi ChatGPT mới nhất — ESC.VN

- Ngày: 2026-12-10 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main

Với **ChatGPT** thì cần sửa lại hướng dẫn trước: **Application Password/Basic Auth hiện không phải cơ chế phù hợp để kết nối custom MCP trực tiếp vào ChatGPT**.

Theo tài liệu OpenAI hiện tại:
- Full custom MCP có thao tác ghi hiện dành cho **ChatGPT Business và Enterprise/Edu** trên web.
- ChatGPT custom MCP hỗ trợ **OAuth, No authentication hoặc OAuth/no-auth mixed**.
- ChatGPT không hỗ trợ gửi custom API key/credential kiểu Application Password cho MCP như một cơ chế xác thực người dùng.
- Với dữ liệu riêng và write action, OpenAI khuyến nghị OAuth 2.1; mỗi user tự đăng nhập/ủy quyền, token của user đó được gắn vào từng tool call.

Vì tài khoản hiện tại là **Plus**, để nhân viên ESC có thể nói “đăng bài này lên admin.esc.vn” ngay trong ChatGPT thì hướng phù hợp là:

1. Dùng **ChatGPT Business** (hoặc Enterprise/Edu).
2. Nâng ESC AI Connector từ Basic Auth/Application Password sang **OAuth 2.1 per-user**.
3. Mỗi nhân viên đăng nhập/ủy quyền bằng chính tài khoản WordPress của họ.
4. Trong ChatGPT: **Plugins → + → Add custom MCP server**.
5. Server URL: `https://admin.esc.vn/wp-json/mcp/esc-ai-content`.
6. Authentication: **OAuth**.
7. Create as a plugin → Install.
8. Trong chat gõ `@ESC` rồi yêu cầu tạo bài nháp/đăng bài.

Như vậy vẫn giữ đúng yêu cầu ban đầu: **không dùng tài khoản chung**, quyền tạo/publish vẫn theo user WordPress thực tế.

Application Password hiện đã tạo vẫn có thể giữ cho các MCP client khác có hỗ trợ Basic Auth; riêng ChatGPT nên dùng OAuth.

Nếu tiếp tục triển khai cho ChatGPT, bước kỹ thuật tiếp theo là sửa ESC AI Connector để thêm OAuth 2.1 mà vẫn có thể giữ tương thích Basic Auth cho client khác.

Lưu báo cáo: SAVED.
Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
