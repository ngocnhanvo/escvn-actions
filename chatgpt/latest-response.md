# ESC.VN — Latest ChatGPT response

- Date (Asia/Ho_Chi_Minh): 2026-12-01
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main
- Work: migrate WordPress Build Website to direct VPS Build Hub
- Status: PARTIAL — private Hub GitHub credential access needed; VPS production not deployed.

## Final response

**Đã triển khai phần chuyển đổi source và WordPress**, nhưng chưa hoàn tất build/deploy VPS production.

- WordPress plugin và MU-plugin đã trỏ trực tiếp tới `webnvnesc/vps-buildweb`, không dùng `escvn-actions` làm relay.
- Source PHP: `306767ba937b13ecf448b38a4669fe8f05337505` và `ec3b5b063a8af4ca5dc0d3e1e437a84be11323c7`.
- PHP upload qua FTP: plugin chính PASS run #46626594604; MU-plugin FTP upload/readback PASS trong run #46627225412, nhưng bước ghi report của run này lỗi push do commit đồng thời.
- VPS `projects/esc-production.json` đã bật; signed FTPS preflight PASS run #46626921012.
- Legacy deploy chỉ còn manual rollback; CI architecture PASS run #46627503385.
- WordPress Build Website E2E run #46627515088 FAILED trước dispatch: WordPress GitHub token bị **HTTP 404** khi truy cập workflow của repo private `webnvnesc/vps-buildweb`. Chưa có VPS production run hay deploy thành công.

**Cần bổ sung một quyền:** tạo/cấp GitHub credential chỉ cho `webnvnesc/vps-buildweb` (Actions: read; Contents: write để `repository_dispatch`), lưu bảo mật vào `VCS_GH_ACTIONS_TOKEN` của WordPress. Không gửi token trong chat. Sau đó kích Build Website, theo dõi đúng run và smoke live tới `production_qa_pass: true`.

Checkpoint: `webnvnesc/vps-buildweb/docs/ESC-PRODUCTION-CUTOVER-CHECKPOINT.md`.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
