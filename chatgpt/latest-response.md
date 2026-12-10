# Phản hồi ChatGPT mới nhất — ESC.VN

- Ngày: 2026-12-10 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main

Không cần cài GitHub self-hosted runner lên hosting của `admin.esc.vn`.

Kiến trúc phù hợp:
`ChatGPT web → GitHub private repo/bridge → GitHub-hosted Actions (ubuntu-latest) → HTTPS → https://admin.esc.vn/wp-json/mcp/esc-ai-content → WordPress`

`admin.esc.vn` chỉ cần giữ WordPress + ESC AI Connector/MCP endpoint hiện có. Runner của GitHub chạy trên hạ tầng GitHub rồi gọi endpoint qua Internet.

Chỉ cần self-hosted runner khi:
- endpoint WordPress chỉ mở trong private LAN/VPN;
- cần truy cập filesystem/database nội bộ không expose qua HTTPS;
- hoặc hosting chặn GitHub-hosted runner/IP và không có phương án auth/network khác.

Với ESC hiện tại endpoint là HTTPS public, nên self-hosted trên hosting WordPress vừa không cần vừa làm tăng bề mặt bảo mật/vận hành; shared hosting còn có thể không cho chạy daemon dài hạn.

Khuyến nghị: dùng GitHub-hosted runner, giữ quyền/auth ở WordPress, không cài runner lên admin.esc.vn.

Lưu báo cáo: SAVED.
Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
