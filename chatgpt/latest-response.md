# Phản hồi ChatGPT mới nhất — ESC.VN

- Ngày: 2026-12-10 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main

Đúng, vẫn dùng `ngocnhanvo/escvn-actions` làm lớp command bridge/Actions cho ESC.

Kiến trúc:
`ChatGPT web → escvn-actions → GitHub-hosted runner → admin.esc.vn MCP/API → WordPress`

Không cần tạo repo Actions mới và không cần self-hosted runner trên hosting WordPress. Nên bổ sung workflow/script riêng trong `escvn-actions` cho AI publishing, giữ tách biệt với các workflow deploy/build hiện có nhưng vẫn trong cùng repo.

Quyền thật, mapping user và kiểm tra capability vẫn nằm ở `admin.esc.vn`; `escvn-actions` chỉ làm transport/orchestration.

Lưu báo cáo: SAVED.
Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
