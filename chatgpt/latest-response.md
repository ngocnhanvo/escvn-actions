# Phản hồi ChatGPT mới nhất — ESC.VN

- Ngày: 2026-12-10 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main
- Trạng thái công việc: DONE — hoàn tất phần phân tích/đề xuất kiến trúc kết nối AI theo từng tài khoản WordPress

Được ông. Tui nghĩ ESC nên làm theo mô hình **“AI dùng danh tính WordPress của chính nhân viên”**, tuyệt đối không có tài khoản bot/admin dùng chung.

Tui đã kiểm source `escvn-php`: WordPress đang là **7.1.2**, core có sẵn luồng Application Password, còn plugin **MCP Adapter** hiện chưa thấy trong source. WordPress hỗ trợ Application Password theo từng user, dùng cho API, có thể thu hồi riêng từng ứng dụng và không phải đưa mật khẩu đăng nhập thật cho AI. MCP Adapter chính thức của WordPress biến các “Abilities” thành tool cho AI; khi kết nối, AI hoạt động dưới đúng user WordPress và quyền của user đó.

Kiến trúc tui chọn:

1. **Cài MCP Adapter chính thức** và viết thêm MU-plugin `ESC AI Connector`. Chỉ expose các tool cần thiết như `whoami`, `create_post_draft`, `update_post`, `upload_media`, `set_category/seo`, và `publish_post` nếu được phép.
2. Trong admin tạo mục **“Kết nối AI”**. Nhân viên đang đăng nhập tài khoản nào thì kết nối được tạo cho đúng `user_id` đó. Credential cho AI là credential riêng, có tên như “ChatGPT – Nguyễn A”, có thể revoke độc lập.
3. Mỗi tool phải kiểm tra capability như `edit_posts`, `upload_files`, `publish_posts`; server **ép `post_author = get_current_user_id()`**, không cho AI tự truyền author khác. Log thêm `user_id + app/token id + post_id + action + timestamp` để biết chính xác ai/AI nào đã làm gì.
4. Mặc định AI **tạo Draft**, còn `publish_post` là tool riêng. Nhân viên nào có quyền publish mới gọi được. Nếu ESC muốn AI đăng thẳng thì vẫn giữ đúng tài khoản và audit trail của người đó.

Có một điểm quan trọng: **không nên đưa thẳng Application Password của tài khoản Administrator cho AI rồi cho gọi toàn bộ `/wp-json/wp/v2/*`**. Application Password gắn với user và về thực tế thừa hưởng quyền của user; nếu nhân viên là Administrator thì credential đó khá mạnh. Bản production tốt nhất là **token AI riêng, gắn với user WordPress nhưng scope chỉ cho MCP/ESC AI tools**. Như vậy vẫn đúng yêu cầu “dùng tài khoản quản trị của họ”, nhưng AI chỉ được quyền đăng bài/media chứ không được đụng plugin, user, cấu hình hệ thống.

Luồng cuối cùng sẽ là:

`AI của nhân viên → token riêng của nhân viên → admin.esc.vn MCP → ESC AI Connector → WordPress current user → Post/Media`

Tui chọn phương án **MCP Adapter + ESC AI Connector + token theo từng user + scope hẹp** làm chuẩn cho ESC. Nó vừa dùng được nhiều AI khác nhau, vừa truy ra đúng nhân viên, vừa thu hồi từng kết nối mà không đổi mật khẩu tài khoản.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất