# ChatGPT Latest Response

- Thời điểm: 2026-12-11 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main

Đúng. Tui đề xuất **bỏ GitHub hoàn toàn khỏi phía nhân viên**, nhưng vẫn có thể giữ `escvn-actions` làm hạ tầng nội bộ.

Luồng mới nên là:

`ChatGPT nhân viên → ESC Plugin → đăng nhập admin.esc.vn → WordPress user`

Nếu vẫn muốn giữ Actions:

`ESC Plugin → ESC bridge → GitHub App kỹ thuật của ESC → escvn-actions → WordPress`

Như vậy giải cùng lúc hai việc:
1. Nhân viên **không cần tài khoản GitHub**.
2. Nhân viên **không cần được mời/cấp Write vào repo**.
3. Danh tính/quyền lấy trực tiếp từ tài khoản WordPress của họ; GitHub App chỉ là tài khoản máy của ESC, không đại diện nhân viên.

Điểm cần lưu ý với ChatGPT: custom MCP riêng hiện được OpenAI hỗ trợ cho Business/Enterprise/Edu. Nếu nhân viên dùng tài khoản cá nhân/Plus, hướng phù hợp hơn là **ESC Plugin được publish lên Plugin Directory**, rồi bắt buộc đăng nhập ESC bằng OAuth. Plugin có thể nhìn thấy công khai nhưng người ngoài không có tài khoản ESC thì không làm được gì.

Tui chọn phương án **giữ Actions ở backend trước**, vì tận dụng bridge vừa làm và thay ít kiến trúc nhất. Bước kiến trúc cần đổi là bỏ `GitHub actor ↔ WordPress user`, thay bằng `ChatGPT plugin OAuth ↔ WordPress user`; GitHub chỉ còn vai trò transport kỹ thuật.

Lưu báo cáo: SAVED.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
