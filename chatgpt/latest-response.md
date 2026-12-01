# ESC.vn — checkpoint 2026-12-02, tiếp tục giám sát P95

## ESC.vn — đã chuyển phần còn lại sang giám sát tự động

Mình đã kiểm tra lại checkpoint `66b674b4`, các repository và GitHub Actions. **Không có lượt build production mới** sau lần đạt 48,1 giây.

- Production gần nhất: **48,1 giây — PASS**.
- Kiểm thử hệ thống giám sát: **20/20 PASS**.
- P95 dưới 60 giây: **chưa đủ dữ liệu**.
- Đã kích hoạt tác vụ theo dõi có điều kiện **ESC Build Hub P95** (`6b0f0e4272ec819189c304e09235112f`), hằng ngày lúc 11:00 Asia/Ho_Chi_Minh, sau GitHub Actions audit lúc 09:17. Chỉ thông báo khi phát hiện build thật >60 giây, khi P95 từ >=20 mẫu kết luận PASS/FAIL, hoặc khi giám sát lỗi lặp lại; không tạo build, đổi CMS hay deploy.
- Checkpoint đầy đủ: [Build Hub latency report](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md), commit `67ddfde910192ddb8ee19e37b134adfd76d5ae22`. Không có source Astro/PHP production thay đổi trong lượt này.
- Việc kỹ thuật và giám sát đã hoàn tất; việc xác nhận **P95 <=60 giây của 20 lượt build production thật** còn chờ 0/20 mẫu mới, không thể hợp thức hóa bằng dữ liệu giả hoặc build dư thừa.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
