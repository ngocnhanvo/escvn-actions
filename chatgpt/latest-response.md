# Phản hồi ChatGPT mới nhất — ESC.VN

- Ngày: 2026-12-10 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main
- Trạng thái công việc: DONE — hoàn tất phần phân tích/đề xuất kiến trúc kết nối AI theo từng tài khoản WordPress

Được ông. Tui nghĩ ESC nên làm theo mô hình **“AI dùng danh tính WordPress của chính nhân viên”**, tuyệt đối không có tài khoản bot/admin dùng chung.

Tui đã kiểm source `escvn-php`: WordPress đang là **7.1.2**, core có sẵn luồng Application Password, còn **MCP Adapter** hiện chưa thấy trong source. WordPress Application Password gắn với từng user, dùng cho API, có thể thu hồi riêng từng ứng dụng và không cần đưa mật khẩu đăng nhập thật cho AI. citeturn817671search0turn817671search2 MCP Adapter chính thức của WordPress cho phép biến các “Abilities” thành tool cho AI; khi kết nối bằng user + Application Password, mọi thao tác chạy dưới role/quyền của đúng user đó. citeturn817671search1turn817671search3

Kiến trúc tui chọn:

1. **Cài MCP Adapter chính thức** và viết thêm MU-plugin `ESC AI Connector`. Chỉ expose các tool cần thiết như `whoami`, `create_post_draft`, `update_post`, `upload_media`, `set_category/seo`, và `publish_post` nếu được phép.
2. Trong admin tạo mục **“Kết nối AI”**. Nhân viên đang đăng nhập tài khoản nào thì kết nối được tạo cho đúng `user_id` đó. Credential cho AI là credential riêng, có tên kiểu “ChatGPT – Nguyễn A”, có thể revoke độc lập.
3. Mỗi tool kiểm tra capability như `edit_posts`, `upload_files`, `publish_posts`; server **ép `post_author = get_current_user_id()`**, không cho AI tự truyền author khác. Log thêm `user_id + token/app id + post_id + action + timestamp` để truy ra chính xác ai/AI nào đã làm gì.
4. Mặc định AI **tạo Draft**; `publish_post` là tool riêng. Nhân viên nào có quyền publish mới gọi được. WordPress MCP Adapter hỗ trợ permission check theo từng ability, nên mô hình này đúng với cách WordPress đang thiết kế tích hợp AI. citeturn817671search1turn817671search6

Có một điểm quan trọng: **không nên đưa thẳng Application Password của tài khoản Administrator cho AI rồi mở toàn bộ `/wp-json/wp/v2/*`**. Credential đó gắn với user và AI hoạt động theo quyền của user; nếu nhân viên là Administrator thì phạm vi rất rộng. citeturn817671search3turn817671search6 Bản production tốt nhất theo tui là **token AI riêng, vẫn gắn với user WordPress nhưng scope chỉ cho MCP/ESC AI tools**. Như vậy vẫn đúng yêu cầu “dùng tài khoản quản trị của họ”, nhưng AI chỉ được đăng bài/media chứ không được đụng plugin, user hay cấu hình hệ thống.

Luồng cuối cùng:

`AI của nhân viên → token riêng → admin.esc.vn MCP → ESC AI Connector → WordPress current user → Post/Media`

Tui chọn **MCP Adapter + ESC AI Connector + token theo từng user + scope hẹp** làm chuẩn cho ESC. Nó dùng được với nhiều AI hỗ trợ MCP, truy vết đúng nhân viên và thu hồi từng kết nối độc lập. Endpoint HTTP mặc định của MCP Adapter là `/wp-json/mcp/mcp-adapter-default-server`. citeturn817671search1turn817671search3

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất