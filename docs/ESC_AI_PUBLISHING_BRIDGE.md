# ESC AI Publishing Bridge

## Mục tiêu

Cho phép nhân viên dùng ChatGPT web với GitHub đã kết nối để tạo/sửa/đăng bài trên `admin.esc.vn` bằng **chính quyền WordPress của họ**, không dùng tài khoản WordPress chung và không ghi plaintext bài viết hay credential vào repository public.

Luồng chuẩn:

`ChatGPT web → GitHub encrypted request → GitHub-hosted Actions OIDC → admin.esc.vn → WordPress user đã ghép nối`

## Ghép nối lần đầu

1. Nhân viên đăng nhập WordPress bằng tài khoản của mình.
2. Vào **Công cụ → Kết nối AI GitHub**.
3. Chọn **Tạo mã ghép nối 10 phút**.
4. Gửi mã một lần đó cho ChatGPT trong cuộc trò chuyện riêng.
5. ChatGPT tạo lệnh `pair`, mã hóa bằng public key hiện hành trong `config/esc-ai-bridge-key.json`, rồi commit **duy nhất một file** `requests/esc-ai-publish/<request_id>.json`.
6. Workflow `ESC AI Publishing Bridge` xác thực GitHub OIDC và WordPress ánh xạ GitHub actor sang đúng WordPress user. Mã ghép nối bị xóa ngay sau khi dùng.

Không dán Application Password vào GitHub, issue, commit hay log.

## Cách ChatGPT tạo request

ChatGPT phải đọc public key snapshot từ `config/esc-ai-bridge-key.json`. Nếu có môi trường Python, dùng logic trong `scripts/esc-ai-bridge-encrypt.py`; Node tương đương nằm ở `scripts/esc-ai-bridge-encrypt.mjs`.

Plaintext chỉ được đưa vào stdin/bộ nhớ của phiên mã hóa. Chỉ envelope gồm `encrypted_key`, `iv`, `tag`, `ciphertext` được ghi vào GitHub.

Mỗi commit request phải thay đổi đúng **một** file request. Không gộp tài liệu, source hoặc request khác vào cùng commit vì workflow sẽ từ chối.

## Operations được phép

- `pair`
- `whoami`
- `create_post_draft`
- `update_post`
- `set_taxonomy_seo`
- `upload_media`
- `publish_post`

`create_post_draft` luôn tạo Draft với tác giả là WordPress user đã ghép nối. `publish_post` vẫn kiểm tra capability `publish_posts`; bridge không nâng quyền.

## Mẫu plaintext trước khi mã hóa

```json
{"operation":"create_post_draft","arguments":{"title":"Tiêu đề","content":"<p>Nội dung</p>"}}
```

Không commit mẫu plaintext đã điền nội dung thật.

## Public key

Workflow `ESC AI Bridge Public Key Sync` chỉ đồng bộ **public key** và fingerprint `kid` từ `admin.esc.vn` vào `config/esc-ai-bridge-key.json`. File này không chứa private key hay credential.

Nếu server xoay key, chạy lại workflow sync trước khi tạo request mới. Request mã hóa bằng key cũ sẽ bị từ chối an toàn.

## Bảo mật và truy vết

- OIDC khóa theo repository ID, owner ID, branch, workflow ref, workflow content hash và GitHub-hosted runner.
- WordPress kiểm tra request file đúng commit SHA đã kích hoạt workflow.
- AES-256-GCM bảo vệ nội dung; AES key được bọc bằng RSA-OAEP.
- Request có TTL, lock chống xử lý đồng thời và cache kết quả chống replay.
- Audit được ghi theo WordPress user và GitHub actor đã ghép nối.
- Repository public chỉ lưu ciphertext; private key được giữ ở WordPress và mã hóa khi lưu.
