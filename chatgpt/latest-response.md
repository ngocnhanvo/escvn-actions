# ChatGPT Latest Response

- Thời điểm: 2026-12-11 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main
- Trạng thái lưu: SAVED

Được ông, và tui **đã chốt nó thành phương án mặc định rồi**.

Từ giờ, khi ông nói kiểu **“vào máy tui qua selfhost”**, đường mặc định sẽ là:

**GitHub Actions → self-hosted Windows runner → Windows UI Automation → đúng app/tab cần thao tác.**

Tui sẽ **không dò CDP/9222, relay 17761/17762 hay local runtime trước nữa**. Chỉ khi công việc thật sự cần chúng và một health-check nhanh cho thấy đang sống thì mới dùng thêm. Nếu UIA chưa thấy control, tui sẽ đào sâu cây UIA/bounds/pattern ngay trong cùng cơ chế, thay vì nhảy qua nhiều phương án.

Tui đã ghi quy tắc này vào:
- `knowledge/AGENTS.md` — commit `30614d1a5f7a1857a0c09328801668a77bd70c88`
- `windows-ai-bridge/docs/SELFHOST_UI_AUTOMATION.md` — commit `dfdd2bc31d5ec2cd44238ccfb1e8f27483c612d1`
- README của Windows AI Bridge cũng đã trỏ thẳng tới runbook — commit `7c713ebf2e2cd7c59e4f2b29e69ae1300e019a60`

Đã đọc lại và xác nhận rule/runbook có mặt trên `main`. Nghĩa là lần sau không chỉ “tui nhớ”, mà agent đọc Knowledge cũng sẽ thấy ngay đường này.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
