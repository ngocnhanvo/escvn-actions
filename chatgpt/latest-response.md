# Phản hồi ChatGPT mới nhất

- Ngày 2026-12-02, ESC.VN, ngocnhanvo/escvn-actions@main.
- Yêu cầu lượt này: kiểm tra lại giá 19 sản phẩm; không ghi giá hoặc kích hoạt build mới.
- Kiểm tra trực tiếp 3 danh mục public: https://esc.vn/chung-chi-so-geotrust (7/7 sai), https://esc.vn/chung-chi-so-globalsign (5/5 sai), https://esc.vn/chung-chi-so-digicert-2 (7/7 sai). Tổng 0/19 khớp. Giá Member từ log workflow lần 2 xác thực trực tiếp; công cụ web không truy cập được Member.
- Giá ESC -> Member (VNĐ/năm): RapidSSL 550000->510000; RapidSSL Wildcard 2790000->4990000; QuickSSL Premium 1470000->2690000; QuickSSL Premium Wildcard 6800000->7130000; True BusinessID 2890000->3170000; True BusinessID Wildcard 11950000->11960000; True BusinessID with EV 5250000->5750000; GlobalSign DV 6474000->4580000; Wildcard DV 22074000->17230000; OV 9074000->6880000; OV Wildcard 24674000->19530000; EV 23374000->21590000; DigiCert Basic OV 6100000->7790000; Basic OV Wildcard 23580000->28152000; Basic EV 10950000->11990000; Secure Site 14904000->12690000; Secure Site Pro 27400000->32990000; Secure Site with EV 27250000->29890000; Secure Site Pro with EV 40950000->46850000.
- Run lần 2 https://github.com/ngocnhanvo/escvn-actions/actions/runs/46810570729, job 143219433301: FAIL Protected Woo fields changed 763 fields=prices,yoast_head,yoast_head_json; rollback errors=[]; build và public QA skipped.
- Nguyên nhân: các trường giá tổng hợp và SEO tự sinh thay đổi sau cập nhật giá, bị phép bảo vệ xem là thay đổi ngoài phạm vi; cần kiểm chứng cụ thể field dẫn xuất, giữ bảo vệ trường nội dung và giá, khi được giao sửa tiếp.
- Lượt kiểm tra hoàn thành; công việc đồng bộ chưa hoàn thành. Chưa kiểm tra riêng 19 trang chi tiết trong lượt này; không sửa giá hay build lại.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
