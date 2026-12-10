# Phản hồi ChatGPT mới nhất — ESC.VN

- Ngày: 2026-12-10 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main
- Trạng thái: ESC AI Connector production PASS

Xong rồi ông. Tính năng **ESC AI Connector** đã được triển khai production trên `admin.esc.vn`.

Nhân viên dùng như sau: đăng nhập **tài khoản WordPress của chính họ** → **Công cụ → Kết nối AI** → đặt tên AI/thiết bị → **Tạo kết nối** → copy Endpoint, Username và Application Password (mật khẩu chỉ hiện một lần). Endpoint là `https://admin.esc.vn/wp-json/mcp/esc-ai-content`.

Mỗi credential chỉ được dùng cho MCP endpoint này, không gọi được REST API WordPress khác. Quyền vẫn theo đúng user WordPress; tạo bài mặc định **Draft**, chỉ user có `publish_posts` mới publish được. Có audit log và thu hồi từng connection riêng.

Source PHP: `c15c2e83f23351de0316269dba583d8fe8942d95`. MCP Adapter chính thức: `v0.7.2`. Production run #48573608499: deploy PASS, authenticated QA PASS (identity, scoped auth, draft/update/SEO, publish dry-run, cleanup=0), finalize PASS. Cleanup cuối xác nhận xóa 5 backup MCP + 6 backup connector, `remaining=0`, file bảo trì tự xóa.

Run: https://github.com/ngocnhanvo/escvn-actions/actions/runs/48573608499

Lưu báo cáo: SAVED.
Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
