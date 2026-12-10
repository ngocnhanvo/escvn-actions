# ChatGPT Latest Response

- Thời điểm: 2026-12-11 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main

ChatGPT không đăng nhập WordPress bằng cách tự gõ username/password. Cách đúng là OAuth.

Luồng thực tế:
1. Nhân viên cài plugin ESC trong ChatGPT.
2. Lần đầu gọi tool cần quyền ghi, ESC MCP trả về yêu cầu OAuth.
3. ChatGPT hiện nút Connect ESC.
4. Nhân viên bấm Connect, trình duyệt mở trang authorize trên admin.esc.vn.
5. Nếu chưa đăng nhập WordPress, nhân viên đăng nhập như bình thường; nếu đã có session thì chỉ cần xác nhận cấp quyền.
6. ESC redirect về callback của ChatGPT bằng authorization code một lần.
7. ChatGPT đổi code lấy access token và dùng Bearer token cho các lần gọi tool sau.
8. ESC đọc token, map sub → WordPress user ID và vẫn kiểm tra current_user_can() cho draft/update/publish.

Mật khẩu WordPress không đi qua ChatGPT/GitHub. ChatGPT chỉ giữ token được cấp sau khi user đồng ý.

Để làm được, ESC cần một MCP/plugin endpoint và OAuth 2.1 server: protected-resource metadata, OAuth discovery metadata, authorize/token endpoints, PKCE S256 và các scope như posts:write/posts:publish. ChatGPT chỉ hiện UI đăng nhập khi server khai báo oauth2 và trả challenge phù hợp.

Cần đính chính thông tin trước: hệ Plugin Directory hiện tại có trên các gói ChatGPT; khả năng cài từng plugin còn phụ thuộc plan/workspace/region. Vì vậy hướng ESC Plugin + OAuth khả thi hơn việc bắt nhân viên có GitHub.

Kiến trúc đích:
ChatGPT → ESC Plugin/MCP → OAuth đăng nhập admin.esc.vn → WordPress user → thao tác bài viết.
GitHub Actions không cần nằm trong đường runtime đăng bài.

Lưu báo cáo: SAVED.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
