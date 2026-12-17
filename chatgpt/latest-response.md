# ChatGPT Latest Response
- Date: 2026-12-17 11:20:28 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-astro
- Branch: master
- Status: DONE

## Response

Đã chuyển ảnh nền header Seasonal Theme sang picture/source srcset giống logo. Dùng lại đúng các phiên bản WebP Astro đã tạo, sizes="100vw"; trình duyệt chọn theo viewport và DPR. Ảnh nằm tuyệt đối dưới nội dung, object-fit:cover/object-position:center, không còn CSS background tải thêm bản 2560w. Nguồn ảnh gốc, upload, chế độ tắt, lịch kích hoạt, cành thông và Frosted giữ nguyên; Preview draft vẫn dùng URL gốc và khôi phục đúng markup. Không sửa PHP hoặc dữ liệu WordPress.

### Kết quả thực tế production
| Viewport/DPR | Ảnh | Dung lượng | Giảm so với 2560w | Request ảnh nền |
|---|---:|---:|---:|---:|
| 390px / 1x | 768w | 5.50 KB | 77% | 1 |
| 390px / 2x | 1024w | 8.73 KB | 63% | 1 |
| 390px / 3x | 1536w | 15.20 KB | 36% | 1 |
| 828px / 1x | 1024w | 8.73 KB | 63% | 1 |
| 1440px / 1x | 1536w | 15.20 KB | 36% | 1 |
| 1440px / 2x | 2560w | 23.83 KB | 0% | 1 |

- Unit test Seasonal Theme 92/92 PASS; fixture Playwright 6 viewport/DPR PASS, click, Off, Draft apply/clear/recovery PASS. Fixture cùng bytes: mobile pixel-identical, desktop có sai khác raster nhỏ (mean absolute channel difference 1.60/255) nhưng bố cục/crop không đổi.
- Live QA 6/6 PASS: currentSrc đúng, HTTP 200 WebP, một request, cover/center, header height 97px và ảnh 96px, menu mobile mở/đóng, quà khuyến mãi, cành thông, mũ và Frosted. Kiểm tra trực quan trang thật và sticky header PASS.
- Chưa đo lại Lighthouse; bản ảnh nhỏ có thể khác độ sắc nét đôi chút do kích thước/nén. Không đo pixel parity live trước/sau.

Commit: https://github.com/ngocnhanvo/escvn-astro/commit/e4fb788d43ff2dfd61f934bd85d275c2b0f5157a
Build chính thức qua WordPress với SHA đúng, production smoke PASS: https://github.com/ngocnhanvo/escvn-actions/actions/runs/49974402483
Live QA: https://github.com/ngocnhanvo/escvn-actions/actions/runs/49974685049

Lưu báo cáo: SAVED.

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
