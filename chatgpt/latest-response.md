# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-07 11:56 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-astro + webnvnesc/vps-buildweb + ngocnhanvo/escvn-actions
- Branch: `master` + `main`
- Trạng thái: DONE

Đã thêm nút **Back to Top / Lên đầu trang** cho toàn bộ ESC.vn theo vị trí mẫu trên Member:

- Nút tròn màu xanh, mũi tên trắng.
- Cố định **chính giữa theo chiều ngang**, cách đáy viewport **16 px**.
- Ẩn khi đang ở đầu trang; chỉ hiện sau khi cuộn xuống.
- Bấm vào sẽ cuộn mượt về đầu trang; tôn trọng `prefers-reduced-motion`.
- Có nhãn accessibility VI/EN.
- Dùng chung trong `Layout`, nên áp dụng toàn site.

Source Astro `master` hiện ở commit `70db21e140d750a4bc4ffc3ae666e38d294d2ee4`.

Production:
- Production request run `47752339467`: SUCCESS.
- Production build/deploy run `47752352717`: SUCCESS.
- `BUILD_SUCCESS=PASS`, `DEPLOY_READY=PASS`, release-marker đúng SHA và `ESC_PRODUCTION_QA_PASS=PASS`.

Browser QA production run `47752573025` PASS:
- Desktop 1600×900: center delta = 0 px, bottom gap = 16 px, size = 56 px.
- Mobile 390×844: center delta = 0 px, bottom gap = 16 px, size = 56 px.
- Nút ẩn/non-interactive khi ở đầu trang, hiện đúng sau khi cuộn và bấm về `scrollY < 5`.
- Workflow QA tạm đã được dọn sau khi kiểm thử xong.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
