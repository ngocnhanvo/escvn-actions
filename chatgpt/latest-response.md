# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-09 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-astro + ngocnhanvo/escvn-actions + webnvnesc/vps-buildweb
- Branch: master + main
- Trạng thái: DONE

Đã cải tiến xong và đưa lên production rồi ông.

Với case như `template.thegioihosting.io.vn`:
- Subdomain vẫn được chấp nhận bình thường.
- ESC vẫn thử FTPS tự động là `ftp.template.thegioihosting.io.vn`.
- Nếu hostname FTPS tự động đó không resolve ra IPv4 public, hệ thống không còn báo kiểu khiến người dùng tưởng subdomain bị cấm.
- Thay vào đó sẽ báo rõ: tên miền/subdomain công khai vẫn hợp lệ, không cần đổi tên miền CV; chỉ cần nhập hostname FTPS do hosting cấp.
- Phần **“Máy chủ FTPS khác? Cấu hình nâng cao”** tự mở để người dùng nhập ngay.
- Nếu người dùng nhập hostname FTPS thủ công mà vẫn sai DNS thì thông báo cũng tách rõ lỗi FTPS khỏi domain công khai.

Security giữ nguyên: vẫn bắt hostname hợp lệ, IPv4 public và chứng chỉ TLS; không nới SSRF protection, không cho IP/private host.

Đã kiểm chứng:
- Source Astro master: `6d229d5f9a90e07151c6546a0d26a7d62a0c0ea6`.
- Build-only VPS `#48243663426`: PASS đúng SHA trên.
- Production Build Website `#48243882197`: WordPress direct VPS production build PASS.
- Production Chromium QA `#48244701692`: PASS, gồm đúng case `esc_cv_cert_dns` của subdomain và toàn bộ flow FTPS mock an toàn.

Hai lượt QA trước đó fail do assertion/selector cũ của chính bộ test, không phải lỗi production; tui đã sửa test theo UI hiện hành rồi lượt cuối PASS.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
