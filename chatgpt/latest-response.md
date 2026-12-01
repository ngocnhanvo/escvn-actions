# ESC.VN — Latest ChatGPT response

- Date: 2026-12-01 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions@main
- Status: PARTIAL — WordPress GitHub token still lacks permission to access private Build Hub.

## Final response

**Đã đồng bộ xong tên token thành `VCS_GH_ACTIONS_TOKEN`.**

- WordPress plugin và MU-plugin hiện chỉ đọc `VCS_GH_ACTIONS_TOKEN`, không fallback sang `VCS_GH_TOKEN`.
- Commit PHP: [e1791e7](https://github.com/ngocnhanvo/escvn-php/commit/e1791e7cf99d703a3e962192b1824389f04f0889).
- Đã triển khai PHP qua FTP, kiểm tra PASS: [run #46633109877](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46633109877).
- Đã test nút Build Website trên WordPress, nhưng [run #46633310089](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46633310089) thất bại do **GitHub HTTP 403**, trước khi gửi build vào repo private `webnvnesc/vps-buildweb`.
- Không có VPS production deploy mới từ lượt kiểm thử này.

**Cần kiểm tra quyền của GitHub token mới:** phải được cấp truy cập repo private `webnvnesc/vps-buildweb` với `Actions: Read`, `Contents: Read and write` (và Metadata: Read), không chỉ đổi tên biến. Không gửi token trong chat.

Checkpoint: `webnvnesc/vps-buildweb/docs/ESC-PRODUCTION-CUTOVER-CHECKPOINT.md`.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
