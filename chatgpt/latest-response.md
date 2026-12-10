# Phản hồi ChatGPT mới nhất — ESC.VN

- Ngày: 2026-12-10 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main

Có thể dùng **một MCP tập trung trên VPS cho toàn công ty**, không bắt buộc mỗi người chạy một MCP server đầy đủ riêng.

Kiến trúc phù hợp nếu giữ ChatGPT Plus/Desktop:

`ChatGPT Desktop nhân viên → local bridge/plugin mỏng → ESC MCP Gateway trên VPS → admin.esc.vn → WordPress`

- MCP logic, tool definitions, audit, cập nhật phiên bản nằm tập trung trên VPS.
- Mỗi máy chỉ cài bridge nhỏ để ChatGPT Desktop có điểm local/stdio gọi ra VPS.
- Mỗi nhân viên vẫn có identity riêng: username + Application Password riêng hoặc một employee token ánh xạ về credential WordPress riêng.
- Tuyệt đối không dùng một Application Password chung cho cả công ty.
- Có thể lưu credential ở Windows Credential Manager; bridge chỉ gửi qua HTTPS và không ghi ra log.
- VPS nên thêm rate limit, audit theo user, revoke từng user/device và IP/VPN/Cloudflare Access nếu cần.

Nếu chuyển sang ChatGPT Business/Enterprise thì còn gọn hơn:
`ChatGPT web → remote MCP VPS → WordPress`
không cần local bridge; admin publish một custom MCP cho workspace. OpenAI hiện xác nhận private custom remote MCP/full write support là Business/Enterprise/Edu.

Với setup Plus + Design RAG hiện tại, phương án hợp lý nhất là **1 MCP trung tâm trên VPS + 1 bridge/plugin mỏng trên mỗi máy**, chứ không phải N MCP server độc lập.

Lưu báo cáo: SAVED.
Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
