# ESC.vn — Checkpoint 2026-12-02 (Asia/Ho_Chi_Minh)

## Đã triển khai và đo lại tối ưu prerender

Mình đã tiếp tục từ checkpoint `7612eef0`, chạy đầy đủ A/B NO DEPLOY mức prerender concurrency 1/2/3/4 với so sánh output và SSR. **Production hiện chạy Astro master `b5d3f2ee38ef81c7ac87bfa1d1b27c4ed4e64c59`, cấu hình `build.concurrency=2`.**

| Mốc | WordPress -> VPS QA |
|---|---:|
| Trước lượt tiếp tục | 48,5 giây |
| Production concurrency 2, lần đầu | 47,9 giây |
| Production concurrency 4 | 48,4 giây |
| Final production concurrency 2 | **46,0 giây** |

**A/B baseline 1 vs 2:** 26,25 → 23,99 giây, giảm 2,26s trong thử nghiệm [#46781246892](https://github.com/webnvnesc/vps-buildweb/actions/runs/46781246892) PASS. **2 vs 4:** 25,60 → 24,39s A/B [#46784531659](https://github.com/webnvnesc/vps-buildweb/actions/runs/46784531659) PASS nhưng production 48,4s, không cải thiện, nên rollback về 2. **2 vs 3:** 25,51 → 25,60s [#46786080367](https://github.com/webnvnesc/vps-buildweb/actions/runs/46786080367) PASS parity nhưng chậm hơn 0,09s, không deploy.

Mọi bài A/B được kiểm tra 1.989 output file, 8 CSS, 4 SSR route thật bao gồm 404, 797 ảnh TablePress; build không deploy và khôi phục source cô lập.

Bản source cuối `b5d3f2ee38ef81c7ac87bfa1d1b27c4ed4e64c59` đã QA NO DEPLOY [#46785516460](https://github.com/webnvnesc/vps-buildweb/actions/runs/46785516460) PASS, 19/19 tests. Phát hành qua đúng nút Build Website WordPress [#46785683057](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46785683057) SUCCESS, **`WORDPRESS_DIRECT_QA_PASS duration_seconds=46.0`**. Root VPS read-only [#46785958850](https://github.com/webnvnesc/vps-buildweb/actions/runs/46785958850) PASS: SHA khớp, VPS total **43s**, site build 32s (setup 6, compile 12, prerender 8, asset finalize 2, validation 4), signed release 8, preflight/smoke/result mỗi phần 1; không có WP retry, vẫn signed FTPS, rollback, QA.

**Kết luận:** Đã phát hành thay đổi an toàn, giảm 2,5 giây giữa hai lượt production được so sánh (48,5 → 46,0s), nhưng đây không phải bằng chứng ổn định thống kê. Mục tiêu kỳ vọng 40–43 giây **toàn tuyến WordPress→QA chưa đạt** (43 giây chỉ là VPS portion), nên không tự nhận DONE; các hướng tăng concurrency hoặc đổi SSR/ZIP không có bằng chứng đủ tốt để thay production. Không tạo thêm build giả hoặc bỏ gate để ép kết quả.

Checkpoint đầy đủ: [VPS Build Hub latency report](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md) commit `bccf6ff21dd812b7277aee3335ce02568437159d`.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
