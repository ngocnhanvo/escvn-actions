# Phản hồi ChatGPT mới nhất — ESC.VN

- Ngày: 2026-12-10 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main

Tui đã trộn hai cơ chế khác nhau và nói quá rộng ở các lượt trước.

**1. ChatGPT web → custom remote MCP**
- Đây là luồng chính thức cho MCP doanh nghiệp.
- OpenAI hiện ghi full custom MCP/read-write dành cho ChatGPT Business và Enterprise/Edu.
- ChatGPT không kết nối trực tiếp localhost/local MCP theo luồng này.

**2. ChatGPT Desktop → desktop-only/local plugin → local stdio MCP**
- OpenAI có hỗ trợ plugin Desktop-only có local MCP.
- Nhưng tài liệu hiện tại ghi local MCP submissions bị giới hạn cho approved partners; đây không phải quyền custom MCP chung cho mọi tài khoản Plus.
- Local marketplace/plugin cá nhân tồn tại để author/test, nhưng không thể suy ra rằng mọi user Plus đều có thể tùy ý cài local MCP và dùng read/write như Business remote MCP.

Do đó câu trước “Plus + Desktop local MCP dùng được cho ESC” là chưa đủ căn cứ và đã nói quá chắc.

Nếu Design Knowledge RAG đang thực sự chạy trên tài khoản/máy hiện tại thì đó là capability riêng cần kiểm chứng trên chính môi trường này trước khi lấy làm kiến trúc cho toàn công ty. Không được dùng việc nó từng chạy để suy rằng mọi nhân viên Plus đều chắc chắn có cùng quyền.

Nguồn OpenAI:
- Help Center: Connecting custom MCP servers in ChatGPT — custom MCP/full support Business + Enterprise/Edu; ChatGPT không kết nối local MCP trực tiếp.
- Developers: Submit desktop-only plugins — local stdio MCP tồn tại nhưng local MCP submissions limited to approved partners.
- Developers: Package your plugin — local marketplace có thể dùng cho authoring/testing trong Desktop/Codex, availability thay đổi theo surface.

Lưu báo cáo: SAVED.
Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
