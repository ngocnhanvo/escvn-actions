# ESC.vn — continued performance optimization checkpoint

- Date: 2026-12-01 22:46 (Asia/Ho_Chi_Minh)
- Project: ESC.vn
- Source Astro: ngocnhanvo/escvn-astro@master 5dadcba4befc157f704714c96f112c3d91a7927b
- PHP: ngocnhanvo/escvn-php@master e6aad3c3de9afbd1d973778c9a26f551a87c6ebc
- VPS Build Hub: webnvnesc/vps-buildweb@main 7bf2ca583b5b0894628ef16c05b86077d5e2c926
- Status: PARTIAL; production release PASS, repeatable strict <=60 seconds not yet measured.

## Answer

Tiếp tục đúng checkpoint. Đo benchmark ảnh cache thực trên VPS, 2266 tệp: fs.cpSync median 276,4ms, hardlink 76,2ms, tiết kiệm 200ms. [Run #46682460928](https://github.com/webnvnesc/vps-buildweb/actions/runs/46682460928) SUCCESS. Không triển khai hardlink vào Astro vì lợi ích quá nhỏ, rủi ro thay đổi cache gốc.

Đã cải thiện smoke readiness 503: các lần thử lại 0,5/0,5/1/1/1/2/2/3/4 giây, tổng thời gian nghỉ tối đa vẫn 15 giây; HTTP 404 và nội dung sai fail-fast. Bốn kịch bản offline PASS cùng transport preflight [#46682670192](https://github.com/webnvnesc/vps-buildweb/actions/runs/46682670192). Controller VPS được cập nhật an toàn, không restart, không build/deploy [#46682812368](https://github.com/webnvnesc/vps-buildweb/actions/runs/46682812368), controller SHA 18db2f1323446d6573b1b52b9ff7ddb5c0cbc5e2.

Đã lưu checkpoint kỹ thuật [ESC-BUILD-LATENCY-30-60S-2026-12-01.md](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md).

Thời gian sản xuất gần nhất 60,7/61,2/67,7 giây vẫn là bằng chứng E2E mới nhất; chưa có production release sau thay đổi smoke để đo mức tiết kiệm. Build/validation 41–43s là nút thắt. Các thay đổi SSR bundling và kiến trúc PM2 cần test và review riêng; không làm yếu signed FTPS, cache, QA để đạt số giây.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
