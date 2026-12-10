# Phản hồi ChatGPT mới nhất — ESC.VN

- Ngày: 2026-12-10 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main

Đã kiểm tra trực tiếp máy Windows qua self-hosted runner.

Kết quả run `48583094484`:
- `RUNNING_PROCESS=chrome|COUNT=137`
- `RUNNING_PROCESS=msedge|COUNT=7`
- không có process ChatGPT
- không có AppX/registry/local path khớp ChatGPT/OpenAI
- `CHATGPT_DESKTOP_MATCH=False`

Vì vậy người dùng đúng: máy hiện tại **không cài ChatGPT Desktop**. Phiên ChatGPT đang dùng là web/browser.

Đồng thời đã rà lại Design RAG. Workflow `design-rag-install.yml` có tạo local MCP stdio tại `D:\DesignRAG\start-mcp.cmd` và test MCP handshake bằng Python client, nhưng **không đăng ký MCP đó vào ChatGPT Desktop hay ChatGPT web**. Các lần dùng Design RAG thực tế được chạy qua self-hosted GitHub Actions/local scripts (`rag_engine.py`) rồi ChatGPT dùng kết quả retrieval để thiết kế.

Do đó nhận định trước rằng “Design RAG chứng minh Plus + ChatGPT Desktop local MCP đang hoạt động” là sai. Nó chứng minh local MCP/RAG engine tồn tại trên Windows, không chứng minh ChatGPT Plus web kết nối trực tiếp được vào MCP đó.

Workflow diagnostic tạm đã được hoàn tác về nguyên trạng; restore run `48583291074` PASS.

Lưu báo cáo: SAVED.
Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
