# ESC.vn — tiếp tục từ checkpoint mới nhất

- Date: 2026-12-01 22:36 (Asia/Ho_Chi_Minh)
- Project: ESC.vn
- Source Astro: ngocnhanvo/escvn-astro@master 5dadcba4befc157f704714c96f112c3d91a7927b
- WordPress PHP: ngocnhanvo/escvn-php@master e6aad3c3de9afbd1d973778c9a26f551a87c6ebc
- Build Hub: webnvnesc/vps-buildweb@main dd0279b2de8e0c6c74c8328e677130c330455e72
- State: PARTIAL (signed production path PASS; repeatable <=60 seconds not proven)

## Answer

Đã đọc Knowledge, checkpoint, commit và GitHub Actions. WordPress → VPS direct worker → signed FTPS production đã hoàn tất và PASS: E2E các lần 60,7 s, 61,2 s, 67,7 s; strict <=60 s chưa ổn định. Phân đoạn journal VPS: source/build/validation 41–43 s, signed release 9–10 s, smoke 1–7 s.

Tiếp tục phần dở bằng workflow CPU profiler **độc lập, NO DEPLOY** trong `webnvnesc/vps-buildweb`. Sau khi khắc phục lỗi CLI của tool diagnostic, [run #46680783162](https://github.com/webnvnesc/vps-buildweb/actions/runs/46680783162) SUCCESS: Astro instrumented build 34 s ở SHA 5dadcba4, TablePress 797/797 ảnh, 16/16 regression tests, WebNext/Member/SEO checks PASS; không upload FTP hoặc thay production. CPU sample: Tailwind CSS 10,5%, Rolldown 4,8%, PostCSS 2,7%, cpSyncCopyDir ~4,7%, idle/runtime đáng kể. Các tỷ lệ là CPU samples, không phải số giây tối ưu cam kết.

Đã ghi checkpoint [ESC-BUILD-LATENCY-30-60S-2026-12-01.md](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md) tại `dd0279b2de8e`.

Bước tiếp theo: A/B no-deploy chính xác phần Tailwind, hook copy ảnh và build SSR với kiểm tra SSR standalone, cache/SEO/TablePress parity. Không thay kiến trúc PM2 hoặc bỏ smoke chỉ để đạt con số. Không kích hoạt thêm production build khi chưa có release thực cần phát hành.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
