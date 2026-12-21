# FTPS optimization — ESC VPS source snapshot (reference only)

**Ngày sao chép:** 2026-12-21. **Nguồn:** \`webnvnesc/vps-buildweb@main/scripts\`. Đây là bản sao **nguyên văn** 3 script để người khác tham khảo, **không phải một pipeline được cấu hình sẵn**.

**Quan trọng:** repo \`ngocnhanvo/escvn-actions\` là public, trong khi VPS repo private. Không có giá trị credential hay \`.env\` trong snapshot. Các script là code production-oriented: **không chạy với credential/host ESC**; phải port cấu hình và server protocol sang dự án mới, trên môi trường thử nghiệm riêng. Không có GitHub workflow được thêm và **không đổi đường build / FTPS production ESC.vn**.

## 3 file chính

1. [\`esc-delta-package.py\`](./esc-delta-package.py) — lấy manifest asset từ WordPress qua API có HMAC, đồng thời tính SHA-256 asset build mới bằng thread riêng. Chỉ loại khỏi ZIP những asset **trùng cả kích thước và SHA-256** với production. Luôn giữ \`server/\` và \`client/index.html\`. Ghi \`esc-delta-manifest.json\` để phía nhận phục hồi asset trước activation.
2. [\`esc-ftps-upload.py\`](./esc-ftps-upload.py) — FTPS với chứng chỉ TLS được xác thực, kênh dữ liệu \`PROT P\`, truyền nhị phân theo block 256 KiB. Archive tạm đặt tên theo SHA-256. Nếu upload trước bị ngắt, so kích thước trên server để tiếp tục bằng \`REST\`; nếu file tạm lớn hơn nguồn thì xóa và tải lại. Kiểm tra size trước/sau rename. **SHA-256 thực tế của file trên hosting do bước signed PHP xác minh**, không được coi chỉ kiểm tra size là đủ.
3. [\`esc-signed-unzip.py\`](./esc-signed-unzip.py) — kiểm tra ZIP CRC/marker nguồn và đích, tính SHA-256 và gửi yêu cầu signed \`manifest\` / \`unpack\` tới WordPress/PHP; phản hồi phải khớp SHA. Đây là **một nửa client của protocol**, phía WordPress phải triển khai API tương thích mới có thể dùng.

Để nhìn toàn bộ chuỗi bản production mà không cấp quyền VPS, chủ repo có thể đối chiếu thêm \`webnvnesc/vps-buildweb/scripts/esc-production-release.py\` — gói release sử dụng **hardlink nội bộ khi cùng filesystem**, fallback copy khi khác filesystem, và chạy upload ZIP cùng upload runtime env theo nhánh song song trước activation. **Không copy nguyên script release** vào đây vì chứa chính sách production, địa chỉ nguồn/đích và quyền upload ESC.

## Luồng tối ưu upload, từ build tới activation

~~~text
Astro build → dist/
   ├── stage client/ & server/ bằng hardlink/copy → staging
   ├── tải manifest production (HMAC) ╮
   └── hash client mới song song ──────╯
        so {size,sha256} từng asset
        ↓
   bỏ bản trùng khỏi staging, giữ nguyên file thật trong dist/
   tạo esc-delta-manifest.json chứa {files,reuse}
        ↓
   đóng gói ZIP delta + marker source/target → kiểm tra CRC
        ↓
   FTPS TLS verify; .<prefix>-stage-<sha>.zip
   reuse partial upload với REST + kiểm tra size
        ↓
   rename sang archive được PHP chấp nhận
   signed PHP unpack: verify SHA-256, khôi phục asset reuse,
   kiểm tra toàn vẹn, staging → activation + rollback
        ↓
   live QA / receipt
~~~

**Các chốt không được bỏ khi port:** server manifest phải **được xác thực**, không suy file cũ từ danh sách FTP hoặc trình duyệt; nếu manifest lỗi thì **fail closed**, không âm thầm bỏ asset. Trong trường hợp cần full, chủ động chọn \`ESC_DELTA_MODE=full\`. Số byte tiết kiệm ở delta là khối lượng asset không đóng gói/upload, **không phải thời gian FTPS đã đo**.

## Điều cần sửa khi dùng cho dự án đồng nghiệp

- Chuyển các hằng số / nhãn mang tên ESC, host/target allowlist, tên ZIP \`escvn.zip\`, \`esc-mini.zip\`, tên marker và HMAC protocol thành **hợp đồng riêng** với WordPress/backend của dự án đó; tuyệt đối không sử dụng backend hoặc secret ESC. File copy là **source snapshot**, không phải thư viện tổng quát.
- Dùng đúng tên/giá trị env được đặt trong secrets **của dự án mới**; không commit hoặc log \`SOURCE_REPO_PAT\`, FTP credentials, \`ENV_FILE\`, khóa ký.
- Triển khai server PHP xử lý \`manifest\`, \`unpack\`, \`reuse\` theo SHA-256 và rollback trước khi bật delta. Script client độc lập không thể bảo đảm triển khai thành công nếu phía server chưa có protocol tương ứng.
- Cần kiểm thử **partial upload với REST trên FTPS server thực tế**; một số server không hỗ trợ hoặc có cách xử lý khác. Chỉ dùng resume với file tạm gắn nội dung checksum, xác minh phía nhận trước khi activate.
- So sánh **full và delta** với cùng SHA/build: manifest server, danh sách file, hash đầu ra sau reconstruct, assets/SSR, SEO file luôn mới, live QA, rollback.
- Không dùng snapshot này để thực hiện production deploy ESC từ GitHub Actions. Các flow GitHub Actions hiện tại hoàn toàn độc lập.

## Bằng chứng phạm vi đã sao chép

| File | SHA Git blob nguồn lúc copy |
|---|---|
| \`esc-delta-package.py\` | \`0104c79df6e0d01103c589bd5cb5bf32f0f3146e\` |
| \`esc-ftps-upload.py\` | \`a3589fef224ed333e1afc4c0b9eb4461ad8dec76\` |
| \`esc-signed-unzip.py\` | \`e2e2fb5f3e2343b08bdaec29558502ef4b00f982\` |

Tham khảo thiết kế và số liệu lịch sử trong [tài liệu tối ưu build chung](../README.md). Không coi việc copy là đã chạy benchmark hoặc upload FTPS thành công trên server mới.
