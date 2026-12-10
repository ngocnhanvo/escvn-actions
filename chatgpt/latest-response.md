# Phản hồi ChatGPT mới nhất — ESC.VN

- Ngày: 2026-12-10 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main

Đúng, có thể dùng **cùng kiểu với Design Knowledge RAG** để giữ ChatGPT Plus.

Design RAG trước đây dùng **personal plugin + MCP local stdio** trên Windows (`D:\DesignRAG\start-mcp.cmd`), không phải ChatGPT web tự kết nối trực tiếp remote custom MCP.

Áp dụng cho ESC:

`ChatGPT Desktop (Plus) → ESC local plugin → local MCP bridge → https://admin.esc.vn/wp-json/mcp/esc-ai-content → WordPress`

Mỗi nhân viên:
- đăng nhập WordPress bằng tài khoản riêng;
- tạo Application Password riêng;
- cài ESC local plugin trên máy;
- nhập username + Application Password vào cấu hình local, tốt nhất lưu Windows Credential Manager;
- ChatGPT Desktop gọi tool local; local MCP gắn Basic Auth rồi gọi ESC endpoint production.

Ưu điểm:
- không dùng tài khoản WordPress chung;
- tận dụng luôn ESC AI Connector và Application Password đã triển khai;
- không cần chuyển server ESC sang OAuth chỉ để phục vụ luồng local;
- với setup Plus/Desktop đã dùng Design RAG, mô hình này phù hợp hơn Business + remote custom MCP.

Giới hạn:
- dùng trên ChatGPT Desktop/local thread, không phải web/mobile;
- phải cài plugin/bridge cho từng máy;
- cần cơ chế cập nhật plugin và lưu credential an toàn.

Khuyến nghị: nếu mục tiêu là cho nhân viên ESC dùng Plus trên máy làm việc, chọn **ESC Local MCP Bridge**. Nếu cần dùng trực tiếp ChatGPT web và quản trị tập trung cho cả công ty thì mới chuyển sang Business + OAuth.

Nguồn OpenAI hiện tại xác nhận ChatGPT Desktop có local MCP/plugin và local marketplace; remote custom MCP workspace là luồng khác.

Lưu báo cáo: SAVED.
Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
