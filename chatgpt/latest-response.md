# ESC.vn — tiếp tục checkpoint, 2026-12-01 23:54 ICT

Đã đọc Knowledge và xác minh HEAD tại đúng các repo ESC. Chẩn đoán tiếp nguyên nhân build production 67,2 giây mà không chạy lại production.

- VPS Build Hub `main`: cập nhật nhật ký chẩn đoán ở `6aa2c809` và `f920b2ef`, chạy read-only workflows [#46696358139](https://github.com/webnvnesc/vps-buildweb/actions/runs/46696358139) và [#46696470850](https://github.com/webnvnesc/vps-buildweb/actions/runs/46696470850), cả hai SUCCESS.
- Kết quả: `processed-cache`, 0 Products thay đổi, 0 fetch retries; nhưng Products mất 10,276 giây. TablePress 120 HIT/0 rebuild mất 1,148 giây. API Product logs độc lập chỉ mất 1,234–1,448 giây. Chưa đủ dữ kiện kết luận nguyên nhân độ trễ trong lúc build song song.
- Đã lưu checkpoint tại [tài liệu latency](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md), commit `375ea1f5`.
- Không sửa Astro/PHP, không ghi CMS, không build/upload FTPS hoặc triển khai production mới. Lượt signed production gần nhất QA PASS nhưng tổng 67,2 giây; mục tiêu ổn định dưới 60 giây chưa đạt.
- Bước tiếp: instrument tách riêng response headers/body/JSON Product logs với xử lý processed cache trong A/B NO DEPLOY, rồi kiểm tra parity SSR/ảnh trước khi cân nhắc thay đổi.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
