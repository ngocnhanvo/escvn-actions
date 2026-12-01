# ESC.vn — Latest response / direct Build Hub performance optimization

- Date: 2026-12-01 22:25 (Asia/Ho_Chi_Minh)
- Project: ESC.vn
- Source Astro: ngocnhanvo/escvn-astro@master 5dadcba4befc157f704714c96f112c3d91a7927b
- WordPress PHP: ngocnhanvo/escvn-php@master e6aad3c3de9afbd1d973778c9a26f551a87c6ebc
- Active controller deployed on VPS: webnvnesc/vps-buildweb@main 6132c31d65dbd09d42acba4a03bcfbbdd28b72b5 (later HEAD includes docs)
- Status: PARTIAL — production builds fully PASS; strict 30–60 seconds not achieved reliably.

## Answer

Đã tiếp tục từ checkpoint, kiểm tra commit/log và thực hiện tối ưu thực tế. Tắt Vite reportCompressedSize được đo không thấy cải thiện rõ (32s, 797/797 ảnh, 16/16 tests PASS) nên đã hoàn nguyên.

Đã áp dụng preflight FTP/signed unzip song song, bỏ preflight lặp sau build nhưng giữ signed FTPS/ZIP và smoke. Kiểm thử [#46675705873](https://github.com/webnvnesc/vps-buildweb/actions/runs/46675705873) PASS; controller trên VPS đồng bộ qua [#46675945984](https://github.com/webnvnesc/vps-buildweb/actions/runs/46675945984) PASS.

Đã tăng tốc hiển thị trạng thái WordPress Build Website: poll 1 giây khi đang build, 5 giây khi idle, giữ lock và one-request-at-a-time, asset version 1.2.4. Deploy PHP và byte readback [#46677632676](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46677632676) PASS.

Ba lượt WordPress → production QA thực tế: baseline 60,7 giây [#46669392900](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46669392900); sau tối ưu controller 61,2 giây [#46676076713](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46676076713); sau polling UI 67,7 giây [#46677871868](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46677871868). Cả ba đều deploy signed và QA_PASS. Journal VPS: build 41–43 giây, release 9–10 giây, smoke dao động 1–7 giây do readiness 503 tạm thời. Kết luận: tối ưu hiện tại an toàn và đã phát hành, nhưng mục tiêu <=60 giây chưa được chứng minh ổn định. Không bỏ smoke hay đổi kiến trúc PM2 để làm đẹp kết quả.

Checkpoint đầy đủ: [ESC-BUILD-LATENCY-30-60S-2026-12-01.md](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md), commit d25d315c1c2f7c6a2e49ad36c98cd6cadbd081c3. Nếu tiếp tục, cần profile compiler no-deploy và đánh giá riêng chiến lược activation không gián đoạn trước khi thay đổi kiến trúc.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
