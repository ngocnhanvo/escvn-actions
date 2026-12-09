# ESC Microsoft Licenses — Giai đoạn 3 (2026-12-09)

## Phạm vi

- Source WordPress: `47204` / `ban-quyen-microsoft` / ACF locale `vi`.
- Target WordPress: `47206` / `microsoft-licenses` / ACF locale `en`.
- FAQ VI: `banquyenmicrosoft_00` (5 câu). FAQ EN đích: `banquyenmicrosoft_00_en`.
- Chỉ sửa EN Page và EN FAQ; giữ VI, ảnh, CSS, CTA/SKU/giá nguồn. Không build Giai đoạn 4 trong lượt này.

## Đã chuẩn bị

- Bản dịch HTML: `scripts/data/microsoft-licenses-en-stage3.html`, SHA-256 `073e980df120e037a141d4eca127e52781b98f7c588927e8537de761ea178c1d`.
- FAQ EN: `scripts/data/microsoft-licenses-faq-en-stage3.json`.
- Writer có kiểm soát: `scripts/wordpress-microsoft-licenses-stage3.py` (kiểm tra Page/FAQ, sao lưu, import table EN, đọc lại); `scripts/wordpress-microsoft-licenses-stage3.mjs` (WordPress editor native Insert Code, lưu Page EN qua REST, readback).
- Workflow `.github/workflows/microsoft-licenses-stage3.yml`; request `requests/microsoft-licenses-stage3.json` hiện có `mode=plan`, chưa chuyển `apply`.
- Đã kiểm tra cú pháp script & checksum payload; PASS.

## Kiểm thử preflight: BLOCKED tại xác thực

- Run: https://github.com/ngocnhanvo/escvn-actions/actions/runs/48259311382
- Giai đoạn `Validate stage, scope and pinned source hashes`: SUCCESS.
- Giai đoạn `Preflight and scoped public backup`: FAIL với `NEEDS_MANUAL_AUTH: CAPTCHA/challenge/second factor detected; no attempt made` lúc đăng nhập WordPress.
- Các bước ghi TablePress, Page và kiểm chứng CMS chưa chạy (skipped). Không ghi dữ liệu WordPress, không chạy build production.

## Bước kế tiếp

1. Khôi phục xác thực WordPress chính thức cho runner hoặc kết nối ứng dụng WordPress được cấp quyền với admin. Không bypass CAPTCHA, MFA hay thay credential/endpoint không được phê duyệt.
2. Chạy lại `mode=plan` sau khi chính thức xác thực được; xác minh hash nguồn VI/Page EN và quyền TablePress.
3. Sau khi preflight PASS, đổi `requests/microsoft-licenses-stage3.json` sang `mode=apply` với request ID mới để kích hoạt đúng workflow và theo dõi full run + readback. Nếu nội dung đã khác bản snapshot, dừng và cập nhật bản dịch theo nguồn mới.
4. Cần rà soát thông tin FAQ Office 2021 (mốc hỗ trợ) và VAT 0% trước công bố rộng. Không âm thầm tự sửa trang VI.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: PARTIAL — chưa hoàn tất
