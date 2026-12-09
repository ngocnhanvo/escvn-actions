# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-09 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-astro + ngocnhanvo/escvn-actions + webnvnesc/vps-buildweb
- Branch: master + main
- Trạng thái: DONE

Đã xác nhận từ ảnh FileZilla: Quickconnect dùng trực tiếp `template.thegioihosting.io.vn`, TLS established và đăng nhập thành công. ESC trước đó sai ở chỗ tự thêm `ftp.`.

Đã sửa production: hostname FTPS mặc định giờ chính là domain/subdomain người dùng nhập; “Cấu hình nâng cao” chỉ dùng khi hosting cấp hostname khác.

Kiểm chứng:
- Astro master: `9b66115afbc9e6c7b3942127aa7183cab1dd615c`.
- Build-only `#48246889739`: PASS, 16/16 tests.
- Production Build Website `#48247083857`: PASS.
- Chromium live `#48247609673`: PASS; xác nhận `template.thegioihosting.io.vn` được dùng nguyên xi, không có tiền tố `ftp.`.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
