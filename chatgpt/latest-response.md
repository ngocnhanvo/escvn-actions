# Phản hồi ChatGPT mới nhất — ESC.VN
- Ngày: 2026-12-06 02:04 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-php + ngocnhanvo/escvn-actions
- Branch: `master` + `main`
- Trạng thái: DONE

Đã hoàn tất nâng cấp Chatbox Agent/RAG ESC từ tra cứu đơn lẻ sang hội thoại nhiều lượt và truy hồi nội dung chuyên sâu, vẫn giữ kiến trúc local BM25 không embedding/vector DB.

- PHP `582f5e8a53abde732aee75095560176c830d6805` (`feat(agent): make local RAG conversation-aware`): RAG nhận ngữ cảnh hội thoại, retry KnowledgeSearch rỗng bằng local RAG, bổ sung RAG cho câu hỏi phân tích/khắc phục, synthesis dùng lịch sử chỉ để hiểu tham chiếu nhưng Skill/RAG vẫn là nguồn sự thật.
- PHP `1ad9946c9714aa5f054976f5f345818641378483` (`feat(agent): deepen local RAG retrieval`): câu hỏi phân tích lấy thêm chunk liền kề cùng nguồn để tránh trả lời đúng nhưng nông; keyword Planner chỉ dùng làm query hint khi lexical search yếu, không được dùng làm bằng chứng.
- Regression cuối: PASS `deep adjacent context, planner rescue, contextual follow-up, analytical augmentation, domain fee table, BM25, locale, no DB, unpublish`.
- Deploy production lần cuối `47557110541`: PASS FTPS checksum/rollback; chỉ publish `RagIndex.php` và `esc-zz-agent-rag.php`; WordPress smoke HTTP 302 PASS.
- Index production giữ nguyên schema, không cần rebuild: `1834` documents / `6384` Vietnamese chunks.
- Live QA production cuối `47557347488`: PASS giá có nguồn, `.on.vn/.ad.vn/.ap.vn` có nguồn, follow-up mơ hồ giữ đúng chủ đề + ý nghĩa, cleanup session PASS.
- QA đã được sửa để phân biệt giá bán ESC hiện hành với lệ phí pháp lý tham khảo; không ép `50.000/100.000` thành giá bán hiện tại. Lượt live hiện trả giá `.ad.vn` có nguồn từ bảng giá ESC.
- Một thử nghiệm cache index trong cùng PHP request đã bị regression chặn vì có thể giữ index cũ sau khi file đổi; tối ưu đó đã được loại bỏ trước commit cuối, không có mặt trên production.

Không thay đổi dữ liệu CMS, không thêm embedding/vector DB, không phát sinh truy vấn WordPress SQL trên đường search index và không cần rebuild index.

Chế độ code: auto-build
Cổng ghi source: source-commit-actions (chưa có giá trị)
Trạng thái: DONE — hoàn tất
