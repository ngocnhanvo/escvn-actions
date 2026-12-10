# Phản hồi ChatGPT mới nhất — ESC.VN

- Ngày: 2026-12-10 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main

Có thể dùng luôn hosting WordPress của `admin.esc.vn`, và thực tế ESC hiện đã gần như ở kiến trúc đó.

Source production `wp-content/mu-plugins/esc-ai-connector.php` đang đăng ký MCP server bằng `WP\MCP\Transport\HttpTransport` và endpoint:
`https://admin.esc.vn/wp-json/mcp/esc-ai-content`

Vì vậy có thể dùng:
`ChatGPT Desktop → local bridge/plugin mỏng → admin.esc.vn MCP → WordPress`

Không cần thêm VPS MCP riêng. MCP logic, tool, permission, audit và Application Password đều nằm ngay WordPress hosting. Mỗi nhân viên vẫn dùng Application Password riêng.

Local bridge trên máy nhân viên chỉ còn nhiệm vụ chuyển giao thức local/stdio của ChatGPT Desktop sang HTTPS MCP của `admin.esc.vn`; không chứa business logic và không cần chạy server riêng.

Chỉ nên thêm VPS/gateway riêng nếu sau này cần gom nhiều backend, SSO/OAuth tập trung, rate limit nâng cao, VPN/private network, hoặc tách tải MCP khỏi WordPress.

Khuyến nghị hiện tại: **giữ MCP tập trung ngay trên admin.esc.vn**, không dựng VPS mới.

Lưu báo cáo: SAVED.
Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
