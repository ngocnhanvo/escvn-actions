# Phản hồi ChatGPT mới nhất — Hộ kinh doanh
Cập nhật: 22/12/2026 (Asia/Ho_Chi_Minh)
Project: Hộ kinh doanh / ESC.vn
Repository: ngocnhanvo/escvn-actions
Branch: main
Task status: PARTIAL — code/build/QA mô phỏng PASS; chờ REST API Key để bật và kiểm thử Goong thật

Đã triển khai tự focus bản đồ đăng ký và cập nhật HKD theo địa chỉ trên production https://esc.vn/ban-do-ho-kinh-doanh/#register . Nhập đủ địa chỉ/tỉnh/phường và hoàn tất nhập, zoom theo kết quả gợi ý (địa chỉ/đường/phường), ghim gợi ý chưa phải tọa độ xác nhận; chỉ cho phép xác nhận gợi ý ở mức địa chỉ; giữ tất cả thao tác thủ công, không đè tọa độ đã chọn. Chỉ gọi khi hoàn tất nhập (blur/change), tránh trùng, xác thực địa phương, bỏ response cũ, giới hạn 300 upstream call/ngày UTC mặc định (ESC_HKD_GOONG_DAILY_LIMIT), 20 tra cứu/IP/giờ, cache hash 10 phút; REST key phía PHP không trả về browser.

Evidence:
- PHP master 670fda90930ee111a9dab5f486f26cb951bc0195; deploy, syntax, deterministic matching tests, REST guard and WP admin field PASS: https://github.com/ngocnhanvo/escvn-actions/actions/runs/50989354895
- Astro master deb3f5a6a52481d02bad5a1714d59f14b4aa60d1; đúng source SHA, production activation/smoke PASS, duration 58.6s: https://github.com/ngocnhanvo/escvn-actions/actions/runs/50989914838
- Playwright production PASS desktop/mobile, map tiles and filters, simulated Geocode response center/zoom, explicit confirmation, no overwrite, ward fallback, input/coordinate picker preserved, no registration POST: https://github.com/ngocnhanvo/escvn-actions/actions/runs/50990271139
- Actual Geocode V2: config geocodeEnabled=false, route fails safely 503 hkd_geocode_not_configured; no paid request. Await user entering REST key (distinct from Maptiles) in WP Admin https://admin.esc.vn/wp-admin/admin.php?page=esc-hkd-goong → Tra cứu địa chỉ (Geocode V2) → Lưu REST API Key. No rebuild necessary; reload and rerun production QA after key update. Do not request key in chat.
- Architecture CI unrelated existing failure: https://github.com/ngocnhanvo/escvn-actions/actions/runs/50989349810 — Private escvn-php must not contain active GitHub Actions workflows. No unrelated scope change.
- No customer data changed, no actual registrations sent; tests did not incur Goong geocoding charges. User should confirm desired quota if different.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
