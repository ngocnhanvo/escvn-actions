# ESC.vn — 2026-12-02 (Asia/Ho_Chi_Minh)

## Đã sửa xong lỗi bộ đếm trên WordPress

**Production QA PASS.** Người dùng cung cấp hai ảnh sau khi build thành công nhưng tổng thời gian vẫn tăng từ 1 phút 09 giây lên 1 phút 59 giây. Nguyên nhân nằm ở WordPress API + JavaScript: backend tính thời gian theo đồng hồ hiện tại cả khi terminal, frontend cộng `performance.now()` và render lại thông báo khi polling.

Đã sửa và deploy `ngocnhanvo/escvn-php@master` SHA `6758eb2503c17dfea191c87e04598e70ba8dfac0`:
- Giữ `finished_at_gmt` hoặc timestamp signed direct result làm mốc kết thúc ổn định; có fallback cho completion direct cũ.
- Frontend đóng băng bộ đếm sau SUCCESS/FAILURE, không lặp toast mỗi 5 giây, reset cho build tiếp theo.
- Bump asset script version `1.2.5` để bust cache.

### Bằng chứng
- PHP regression và browser fixture [#46768527625](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46768527625) SUCCESS: 46 giây giữ cố định qua 3 lượt idle polling, build kế tiếp 9 giây cũng ổn định.
- Deploy runtime PHP bằng workflow FTP hiện có [#46768761436](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46768761436) SUCCESS; 4 file upload/readback byte-for-byte.
- Playwright authenticated trên admin.esc.vn [#46768939948](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46768939948) SUCCESS: `ESC_COMPLETED_TIMER_LIVE_QA_PASS=PASS`, backend trả 47 giây cố định qua >6 giây, giao diện không đổi, `ESC_LATENCY_ADMIN_QA_PASS=PASS`.
- Không build Astro mới, không chỉnh dữ liệu CMS. Đây là lỗi hiển thị, không phải bằng chứng thời gian VPS tăng sau khi build.
- Checkpoint [Build Hub report](https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md), commit `0a181f3aea6337e143bba9bf7bd220a1a508615a`.

Việc sửa UI timer: **DONE**. Việc chứng minh P95 <=60 giây qua >=20 lượt production thường vẫn là công việc thống kê riêng, đang theo dõi tự động và chưa đủ mẫu.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
