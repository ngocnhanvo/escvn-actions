# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-05 15:46 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main
- Trạng thái: DIAGNOSIS_DONE

Kiểm tra rồi ông: thông báo này **do ESC.vn tự tạo ở frontend**, không phải lỗi Member trả về.

- Nằm trong `ngocnhanvo/escvn-astro@master`, file `src/lib/memberCart/registerNow.ts`.
- `registrationSelection()` đọc chu kỳ đang chọn; nếu `cycle !== 12` thì tự `throw new Error("Chu kỳ ... chưa được Member hỗ trợ...")`.
- Lệnh này chạy **trước** `addMemberService(...)`, nên lúc hiện thông báo đó thì request tới Member `/api/cart/add.php` **chưa được gọi**.
- Test `registerNow.test.ts` còn cố ý xác nhận chu kỳ 24/36 tháng phải bị chặn.

Vì vậy đây là **rule của ESC**, không phải bằng chứng rằng Member thật sự không hỗ trợ 36 tháng. Muốn biết Member có hỗ trợ 24/36 tháng hay không thì cần kiểm tra API Member riêng.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
