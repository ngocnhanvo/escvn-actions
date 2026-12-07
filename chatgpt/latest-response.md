# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-07 12:31 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-astro + ngocnhanvo/escvn-actions + webnvnesc/vps-buildweb
- Branch: `master` + `main`
- Trạng thái: DONE

Đã bổ sung **layout ngang** cho ESC AI Agent nhúng trên Member, giữ tương thích với layout dọc hiện tại.

Cấu hình mới:
```html
<script
  src="https://esc.vn/agent/embed.js"
  data-state="bubble"
  data-menu-layout="horizontal"
></script>
```

Hành vi:
- Không khai báo `data-menu-layout` → vẫn dùng `vertical` như cũ.
- `data-menu-layout="horizontal"` → khi bấm bong bóng, ba hành động **Chat với AI Agent / Gọi điện / Zalo** bung theo một hàng ngang.
- Bubble, chat popup, markdown, history, cart, domain check và drag header giữ nguyên.
- Có hỗ trợ alias `data-layout="horizontal"`, nhưng nên dùng `data-menu-layout` để cấu hình rõ nghĩa.
- Layout ngang đã kiểm tra desktop 1280px và mobile 390px, không tràn viewport.
- Whitelist `member.esc.vn` và `id.esc.vn` giữ nguyên.

Source Astro `master`: `b0ef6bc6d084c6573a69bf9dae0ee7cac524c51f`.

Kiểm thử / production:
- Source contract QA `47756239192`: SUCCESS.
- Production request `47756294790`: completed/success.
- Production build/deploy `47756310131`: SUCCESS; `BUILD_SUCCESS=PASS`, `DEPLOY_READY=PASS`, `ESC_PRODUCTION_QA_PASS=PASS`.
- Browser QA layout `47756640462`: SUCCESS; vertical backward compatibility PASS, horizontal desktop 1280px PASS, horizontal mobile 390px PASS.
- Production Agent QA `47756756015`: SUCCESS.
- Workflow browser QA tạm đã được dọn sau nghiệm thu.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
