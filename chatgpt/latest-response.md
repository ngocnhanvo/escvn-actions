# Phản hồi ChatGPT mới nhất

- Thời điểm: 2026-12-02 11:10:00 (Asia/Ho_Chi_Minh)
- Project: ESC.VN
- Repository: ngocnhanvo/escvn-actions
- Branch: main
- Trạng thái: DONE — hoàn tất đối chiếu giá niêm yết công khai.
- Bằng chứng: [Playwright run 46807836554](https://github.com/ngocnhanvo/escvn-actions/actions/runs/46807836554), HTTP 200, 37 giá.
- Commit audit: e4b948288c704458518940e0c9b65fe100e51c2d. Thêm workflow đọc-only, không ghi CMS, không sửa giá, không triển khai.

# Báo cáo đối chiếu giá dịch vụ SSL – ESC

Ngày rà soát: 02/12/2026. So sánh website esc.vn và https://member.esc.vn/domain/sslsearch.php, giá niêm yết VNĐ/năm. Chưa xác nhận VAT, giá thanh toán, giá gia hạn hay ưu đãi.

## 1. Tổng quan giá trên esc.vn

33 sản phẩm trên 4 trang hãng, thấp nhất 219.000 (Sectigo PositiveSSL DV), cao nhất 40.950.000 (DigiCert Secure Site Pro with EV).
| Hãng | Số gói | Thấp nhất | Cao nhất |
|---|---:|---:|---:|
| Sectigo | 12 | 219.000 | 10.350.000 |
| GeoTrust | 7 | 550.000 | 11.950.000 |
| GlobalSign | 7 | 499.000 | 24.674.000 |
| DigiCert | 7 | 6.100.000 | 40.950.000 |

## 2. Kết quả đối chiếu

Member 37 gói, esc.vn 33 gói; 32 ghép được, 13 bằng giá, 19 lệch (59,38%); esc.vn rẻ hơn 12, đắt hơn 7.
| Hãng | esc.vn | Member | Trùng giá | Lệch giá |
|---|---:|---:|---:|---:|
| Sectigo | 12 | 12 | 11 | 0 |
| GeoTrust | 7 | 7 | 0 | 7 |
| GlobalSign | 7 | 8 | 2 | 5 |
| DigiCert | 7 | 7 | 0 | 7 |
| SPAC / Email | 0 | 3 | 0 | 0 |
| Tổng | 33 | 37 | 13 | 19 |

## 3. Chi tiết

Chênh lệch = esc.vn - Member. Đơn vị VNĐ/năm.
| Hãng | Sản phẩm | esc.vn | Member | Chênh lệch |
|---|---|---:|---:|---:|
| Sectigo | PositiveSSL DV | 219.000 | 219.000 | 0 |
| Sectigo | PositiveSSL Multi-Domain DV | 1.150.000 | 1.150.000 | 0 |
| Sectigo | SSL DV | 1.380.000 | 1.380.000 | 0 |
| Sectigo | PositiveSSL Wildcard DV | 1.395.000 | 1.395.000 | 0 |
| Sectigo | PremiumSSL OV | 1.650.000 | 1.650.000 | 0 |
| Sectigo | Positive EV SSL | 2.200.000 | 2.200.000 | 0 |
| Sectigo | Essential Wildcard DV | 2.230.000 | 2.230.000 | 0 |
| Sectigo | Multi-Domain SSL OV | 3.220.000 | 3.220.000 | 0 |
| Sectigo | PremiumSSL Wildcard OV | 3.800.000 | 3.800.000 | 0 |
| Sectigo | EV SSL | 4.580.000 | 4.580.000 | 0 |
| Sectigo | EV Multi-Domain SSL (3 domains) | 10.350.000 | 10.350.000 | 0 |
| Sectigo | PositiveSSL Multi-Domain EV | 7.910.000 | — | Thiếu gói |
| Sectigo | Code Signing | — | 4.580.000 | Thiếu gói |
| GeoTrust | RapidSSL | 550.000 | 510.000 | 40.000 |
| GeoTrust | QuickSSL Premium | 1.470.000 | 2.690.000 | -1.220.000 |
| GeoTrust | RapidSSL Wildcard | 2.790.000 | 4.990.000 | -2.200.000 |
| GeoTrust | True BusinessID | 2.890.000 | 3.170.000 | -280.000 |
| GeoTrust | True BusinessID with EV | 5.250.000 | 5.750.000 | -500.000 |
| GeoTrust | QuickSSL Premium Wildcard | 6.800.000 | 7.130.000 | -330.000 |
| GeoTrust | True BusinessID Wildcard | 11.950.000 | 11.960.000 | -10.000 |
| GlobalSign | AlphaSSL | 499.000 | 499.000 | 0 |
| GlobalSign | Alpha Wildcard SSL | 3.200.000 | 3.200.000 | 0 |
| GlobalSign | DV SSL | 6.474.000 | 4.580.000 | 1.894.000 |
| GlobalSign | OV SSL | 9.074.000 | 6.880.000 | 2.194.000 |
| GlobalSign | Wildcard DV SSL | 22.074.000 | 17.230.000 | 4.844.000 |
| GlobalSign | EV SSL | 23.374.000 | 21.590.000 | 1.784.000 |
| GlobalSign | OV Wildcard SSL | 24.674.000 | 19.530.000 | 5.144.000 |
| GlobalSign | SANs SSL (1 domain) | — | 4.580.000 | Thiếu gói |
| DigiCert | Basic OV SSL | 6.100.000 | 7.790.000 | -1.690.000 |
| DigiCert | Basic OV SSL Wildcard | 23.580.000 | 28.152.000 | -4.572.000 |
| DigiCert | Basic EV SSL | 10.950.000 | 11.990.000 | -1.040.000 |
| DigiCert | Secure Site | 14.904.000 | 12.690.000 | 2.214.000 |
| DigiCert | Secure Site Pro | 27.400.000 | 32.990.000 | -5.590.000 |
| DigiCert | Secure Site with EV | 27.250.000 | 29.890.000 | -2.640.000 |
| DigiCert | Secure Site Pro with EV | 40.950.000 | 46.850.000 | -5.900.000 |
| SPAC / Email | SPACBasic | — | 405.000 | Thiếu gói |
| SPAC / Email | SPACPro | — | 850.000 | Thiếu gói |
| SPAC / Email | SPACEnterprise | — | 1.240.000 | Thiếu gói |

Nguồn: https://esc.vn/chung-chi-so-sectigo ; https://esc.vn/chung-chi-so-geotrust ; https://esc.vn/chung-chi-so-globalsign ; https://esc.vn/chung-chi-so-digicert-2 ; https://github.com/ngocnhanvo/escvn-actions/actions/runs/46807836554 .

## 4. Chênh lệch lớn nhất

DigiCert Secure Site Pro with EV 5.900.000; DigiCert Secure Site Pro 5.590.000; GlobalSign OV Wildcard 5.144.000; GlobalSign Wildcard DV 4.844.000; DigiCert Basic OV Wildcard 4.572.000. GeoTrust QuickSSL Premium web thấp hơn 45,35%, RapidSSL Wildcard thấp hơn 44,09% so với Member.

## 5. Chưa đồng bộ

Một gói chỉ thấy trên bốn trang hãng esc.vn: PositiveSSL Multi-Domain EV 7.910.000. Năm gói chỉ thấy trên Member trong phạm vi so sánh: Code Signing 4.580.000; GlobalSign SANs SSL 4.580.000; SPACBasic 405.000; SPACPro 850.000; SPACEnterprise 1.240.000. Không khẳng định không tồn tại ở danh mục khác.

## 6. Đề xuất

Xác nhận cơ sở VAT, kỳ hạn, giá đăng ký/gia hạn và nguồn giá chuẩn với nghiệp vụ trước khi sửa. Nếu Member là nguồn giá chính thức, đồng bộ 19 gói trên esc.vn (7 GeoTrust, 5 GlobalSign, 7 DigiCert); rà soát 6 gói chưa đồng bộ, tránh tự thêm Code Signing/Email vào nhóm SSL website. Kiểm tra giá trên danh mục, chi tiết, giỏ hàng/đăng ký sau cập nhật. Chỉ kiểm tra giá công khai 1 năm, chưa thực hiện đơn hàng hoặc xác nhận thuế/gia hạn. Không thay đổi giá, dữ liệu sản phẩm hay giao diện. Tạo workflow đọc-only trong escvn-actions để truy cập Member vì web không đọc được trực tiếp. 

Chế độ code: auto-build
Cổng ghi source: bypass
Trạng thái: DONE — hoàn tất
