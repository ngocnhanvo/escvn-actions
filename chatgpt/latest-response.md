# ChatGPT Latest Response

- Thời điểm: 2026-12-11 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main

Đúng, nếu đi theo hướng **ESC Plugin được publish trong Plugin Directory + OAuth đăng nhập ESC**, thì **không bắt buộc mỗi nhân viên phải có ChatGPT Business**.

Phân biệt:
- Nếu nhân viên phải tự vào ChatGPT và **Add custom MCP server** bằng URL ESC thì hiện tính năng custom MCP đầy đủ dành cho Business và Enterprise/Edu.
- Nếu ESC làm thành **plugin chính thức/public** trong Plugin Directory, Plugin Directory có trên các gói ChatGPT; việc cài một plugin cụ thể vẫn phụ thuộc plan/workspace/region. Vì vậy Plus có thể dùng plugin nếu plugin đó được OpenAI phân phối cho plan đó.

Kiến trúc mong muốn cho ESC là hướng thứ hai:
ChatGPT cá nhân/Plus của nhân viên → cài ESC Plugin → Connect ESC → OAuth vào admin.esc.vn → thao tác bằng quyền WordPress của chính nhân viên.

Như vậy Business không phải điều kiện kiến trúc. Tuy nhiên trước khi triển khai production, cần xác minh ESC Plugin sau khi publish thực sự được bật cho Plus/Free/Go mà công ty muốn hỗ trợ; OpenAI không cam kết mọi plugin đều có trên mọi plan.

Lưu báo cáo: SAVED.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
