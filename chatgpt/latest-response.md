# ESC.vn — 02/12/2026 (Asia/Ho_Chi_Minh)

## Đã triển khai một tối ưu Astro, nhưng toàn tuyến chưa nhanh hơn

Sau khi đối chiếu Knowledge, các SHA và checkpoint, mình đã làm 4 A/B NO DEPLOY trên VPS, sau đó áp dụng **duy nhất thay đổi vượt qua QA và có lợi ích đo được**.

| Hướng | Kết quả | Production |
|---|---|---|
| Bỏ error overlay chỉ dùng cho Vite dev khỏi production build | Bốn lượt A/B: 26,54 → 25,02 giây, giảm trung bình 1,52 giây; 1.989 output parity, 4 SSR routes và 797 ảnh PASS | **Đã phát hành** |
| Thu hẹp Tailwind scan | 24,39 → 25,11 giây, chậm hơn 0,72 giây | Không áp dụng |
| ZIP nén -1 thay -6 | Delta proxy tiết kiệm ~0,5 giây nhưng tăng ~0,725 MB tải FTPS | Không áp dụng |
| Rolldown lazyBarrel | 14 SSR chunk thay đổi, không đạt parity nghiêm ngặt | Không áp dụng |

Astro production master commit `10273cdfee19c6857347ef86794bc7a64eda3ef7` chỉ đổi `vite.plugins`: giữ nguyên overlay khi phát triển và không đăng ký nó lúc production build. Isolated source QA [#46778713089](https://github.com/webnvnesc/vps-buildweb/actions/runs/46778713089) SUCCESS, Astro build 22s, TablePress và 19/19 tests PASS.

Phát hành production thật qua WordPress Build Website [#46779410608](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46779410608) SUCCESS: `WORDPRESS_DIRECT_QA_PASS duration_seconds=48.5`. Kiểm tra VPS độc lập [#46779780852](https://github.com/webnvnesc/vps-buildweb/actions/runs/46779780852) PASS, source SHA khớp, Astro 28s, site build + validation 36s, signed release 7s, smoke 1s, tổng VPS 46s. Không có retries, Products 0,2s, TablePress 0,75s.

**Kết luận:** một cải tiến source an toàn đã triển khai và được QA độc lập, nhưng tổng 48,5s vẫn kém 0,4s so với lần 48,1s trước đó. Mục tiêu mới 40–43s chưa đạt, không được tuyên bố thành công về tốc độ toàn tuyến. Cần ưu tiên profiling 9s setup, 13s compile, 9s prerender và 4s validation trên các lần thay đổi thực tiếp theo. Không cần deploy thêm để benchmark nếu chưa có tối ưu mới vượt A/B.

- Checkpoint VPS: [tài liệu latency](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md), commit `7612eef094434c0c1ca11cae66da17d5f0830111`.
- A/B overlay [#46777938164](https://github.com/webnvnesc/vps-buildweb/actions/runs/46777938164); Tailwind [#46777367744](https://github.com/webnvnesc/vps-buildweb/actions/runs/46777367744); ZIP [#46777206597](https://github.com/webnvnesc/vps-buildweb/actions/runs/46777206597); Rolldown [#46778795184](https://github.com/webnvnesc/vps-buildweb/actions/runs/46778795184).

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
