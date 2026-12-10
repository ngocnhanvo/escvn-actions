# Phản hồi ChatGPT mới nhất — ESC.VN

- Ngày: 2026-12-10 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main

Tui đã nói sai ở lượt trước khi bảo ChatGPT Plus dùng được ESC custom MCP trực tiếp.

Nguyên nhân là tui đã nhầm giữa hai loại:
- **Connector/MCP có sẵn đã được OpenAI cung cấp hoặc duyệt:** Plus có thể dùng một số connector loại này.
- **Custom MCP server tự xây như ESC:** tài liệu OpenAI hiện tại ghi full custom MCP support dành cho **Business và Enterprise/Edu**; Pro chỉ có thể kết nối custom MCP ở mức read/fetch. Plus không có quyền thêm custom MCP server ESC theo cơ chế này.

Vì ESC cần **write action** (tạo/sửa/đăng bài), Plus không đáp ứng mục tiêu ban đầu. Hướng đúng cho ChatGPT là dùng **Business** và OAuth 2.1 per-user.

Sai ở đây là do tui suy từ việc “Plus có MCP connector” thành “Plus thêm được custom MCP ESC”, trong khi hai khả năng này khác nhau.

Nguồn kiểm tra:
- OpenAI Help: Connecting custom MCP servers in ChatGPT
- OpenAI Business release notes: một số MCP access connectors có sẵn cho Plus/Pro/Business/Enterprise/Edu

Lưu báo cáo: SAVED.
Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
