# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-07 12:53 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-astro + ngocnhanvo/escvn-actions + webnvnesc/vps-buildweb
- Branch: `master` + `main`
- Trạng thái: DONE

Đã tìm ra đúng nguyên nhân vì sao kéo Agent trên **esc.vn nặng hơn id.esc.vn**.

Đo trực tiếp trước khi sửa:
- `esc.vn`: khi kéo vẫn còn `transition-duration: 0.2s` từ `transition-all duration-200`.
- `id.esc.vn`: khi kéo là `0s`.
- Vì vậy khung native ESC luôn bị ease/đuổi theo con trỏ khoảng 200ms, tạo cảm giác nặng dù engine đã dùng `requestAnimationFrame + translate3d`.

Đã sửa drag engine dùng chung:
- Khi bắt đầu kéo, ép inline `transition: none`.
- Trong lúc kéo vẫn dùng `translate3d()`, `will-change: transform`, rAF batching.
- Khi thả, chốt vị trí rồi mới khôi phục transition gốc ở frame kế tiếp, nên animation mở/đóng chat vẫn giữ như cũ.
- Engine nâng lên version 3.
- Không còn phụ thuộc vào class `transition-none` động của Tailwind (class này trước đó không được generate nên không có tác dụng trên ESC native).

Source Astro `master`: `ddd497b681ce492a3f2e6a6e5b37ac2bd53e5674`.

Bằng chứng:
- QA so sánh trước sửa `47758499951`: ESC native `0.2s`, id.esc.vn `0s`.
- Source QA `47758653167`: SUCCESS.
- Production build/deploy `47758745504`: SUCCESS; `BUILD_SUCCESS=PASS`, `DEPLOY_READY=PASS`, `ESC_PRODUCTION_QA_PASS=PASS`.
- Browser diagnostic sau sửa `47759300598`: ESC native khi pointerdown chuyển sang `transition-duration: 0s`, `inline transition: none`, class `esc-window-dragging`.
- Production Agent QA cố định `47759475473`: SUCCESS.
- Workflow chẩn đoán tạm đã được dọn sau nghiệm thu.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
