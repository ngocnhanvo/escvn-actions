# Phản hồi ChatGPT mới nhất — ESC.vn

Thời điểm: 2026-12-17 22:17 Asia/Ho_Chi_Minh
Project: esc.vn
Repository: ngocnhanvo/escvn-actions
Branch: main
Response status: SAVED
Task status: PARTIAL (source-level contract / WordPress live; Astro production Full and custom Mini renderer incomplete)

## Nguyên văn phản hồi dự định gửi (bản hợp nhất)

Đã triển khai **Dependency Contract tại nguồn API/ESC Table**, không đánh dấu từng Page.

**Đã ghi source và kiểm thử:**
- ESC Table/WordPress: thêm mục “Phụ thuộc Mini Build”, chọn WooCommerce Product hoặc WordPress Post theo ID, tất cả hoặc không xác định; phân biệt render build và client; API của ESC có thể đăng ký hợp đồng bằng PHP một lần. Metadata `meta.mini` được đưa vào REST cả bảng lẫn chi tiết; khi lưu thay đổi, dùng journal CAS TablePress để Full Build không bỏ qua metadata.
- Astro: nhận hợp đồng vào marker SSG, tự ghi quan hệ API → ESC Table → Page. Không thêm yêu cầu mạng hay quét source vào Full Build bình thường.
- VPS: tạo reverse index `product/post → API → ESC Table → Page`, kiểm thử một API được dùng ở nhiều Page. Hợp đồng không chứng minh khả năng dựng lại HTML nên worker **chuyển Full an toàn** nếu chưa có renderer được nghiệm thu.
- PHP CI [#50084691928](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50084691928), Astro QA [#50084432966](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50084432966), VPS QA [#50084751280](https://github.com/webnvnesc/vps-buildweb/actions/runs/50084751280) đều **PASS**.
- ESC Table **đã triển khai production**: [#50084984705](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50084984705) SUCCESS, REST status HTTP 200. REST live QA [#50085580394](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50085580394) PASS.
- Full Astro **build-only** [#50085717452](https://github.com/webnvnesc/vps-buildweb/actions/runs/50085717452) SUCCESS, source `fb90b0f1`, không phát hành vì `deploy_production=false`.

**Chưa hoàn tất:** Full Astro production chưa phát hành; yêu cầu qua private gateway [#50085221625](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50085221625) FAIL vì thiếu secret `BUILD_HUB_DISPATCH_TOKEN`. Không thay đường phát hành hay vượt chốt bảo vệ. Bộ worker làm mới API tùy chỉnh và thay HTML + Page JSON đồng bộ, ký và kiểm tra LIVE cũng chưa được nghiệm thu. Vì vậy **Mini tùy chỉnh chưa được bật**, các nguồn thiếu bằng chứng tiếp tục dùng Full Build.

Nguồn và checkpoint:
- [ESC Table source contracts](https://github.com/ngocnhanvo/escvn-php/blob/master/docs/esc-mini-dependency-contract.md)
- [Checkpoint và việc còn lại](https://github.com/ngocnhanvo/escvn-actions/blob/main/docs/checkpoints/ESC_MINI_DEPENDENCY_CONTRACT_2026-12-17.md)

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
