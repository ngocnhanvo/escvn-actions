# ChatGPT Latest Response

- Thời điểm: 2026-12-11 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main

“Giữ Actions ở backend” nghĩa là nhân viên không dùng GitHub. GitHub chỉ còn là hạ tầng kỹ thuật của ESC.

Luồng chuyển tiếp:
`Nhân viên → ChatGPT → đăng nhập ESC/WordPress → ESC bridge → GitHub kỹ thuật của ESC → escvn-actions → admin.esc.vn`

Nhân viên chỉ làm hai việc: dùng ChatGPT và đăng nhập tài khoản ESC/WordPress của mình. Một GitHub App/service account do ESC quản lý sẽ tự tạo request mã hóa trong `escvn-actions`; nhân viên không cần GitHub account và không cần quyền repo.

Tuy nhiên, sau khi nhìn lại mục tiêu thì đây chỉ là phương án chuyển tiếp để tận dụng bridge vừa làm. Kiến trúc sạch hơn là:

`ChatGPT → đăng nhập ESC bằng OAuth → admin.esc.vn`

WordPress nhận diện đúng user và kiểm tra quyền trực tiếp. `escvn-actions` vẫn giữ cho deploy, QA, automation, nhưng không nằm trong đường đăng bài.

Tui nghiêng về kiến trúc trực tiếp này vì ít tầng hơn, ít lỗi hơn và giải triệt để cả hai vấn đề GitHub.

Lưu báo cáo: SAVED.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
