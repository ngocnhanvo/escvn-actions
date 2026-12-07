# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-07 12:39 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-astro + ngocnhanvo/escvn-actions + webnvnesc/vps-buildweb
- Branch: `master` + `main`
- Trạng thái: DONE

Đúng, cảm giác kéo khung chat ESC bị nặng có nguyên nhân kỹ thuật trong drag engine cũ.

Nguyên nhân:
- Mỗi `pointermove` đều đọc `panel.offsetWidth/offsetHeight`.
- Sau đó ghi lại `left/top` ngay trong cùng event.
- Đây là chuỗi layout read → layout write lặp liên tục, dễ gây forced reflow/repaint khi rê chuột nhanh.

Đã tối ưu drag engine dùng chung cho ESC native và Agent embed:
- Cache kích thước panel một lần khi bắt đầu kéo.
- Gom nhiều `pointermove` theo `requestAnimationFrame`.
- Trong lúc kéo chỉ dùng GPU-friendly `translate3d()` + `will-change: transform`.
- Khi thả chuột mới chốt `left/top` một lần và xóa compositor state.
- Giữ pointer capture, giới hạn viewport, drag header và ignore các nút header như cũ.
- Drag engine nâng lên version 2.

Source Astro `master`: `579d441050c8167192bc178d4db1a26ccc0851d2`.

Production:
- Build/deploy run `47757462731`: SUCCESS.
- `BUILD_SUCCESS=PASS`, `DEPLOY_READY=PASS`, release marker đúng SHA, `ESC_PRODUCTION_QA_PASS=PASS`.
- Source contract QA `47757379058`: SUCCESS.
- Browser drag QA production `47757626079`: SUCCESS.
  - Kéo thật: p95 frame = `16.67ms`, max = `16.67ms`.
  - Panel di chuyển đúng và cleanup transform/will-change sau khi thả.
  - Stress 500 `pointermove`: chỉ tạo `2` requestAnimationFrame callbacks, chứng minh event được coalesced thay vì cập nhật DOM 500 lần.
- Production Agent QA cố định `47757755876`: SUCCESS.
- Workflow browser QA tạm đã được dọn sau nghiệm thu.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
