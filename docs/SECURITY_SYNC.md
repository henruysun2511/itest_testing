# Đối chiếu mã nguồn Security Test

Nguồn danh mục: workbook dự án 05_Security_Test_Cases_Template.xlsx, không thay đổi phân loại Tự động/Thủ công của workbook.

## Lệnh chạy

- `npm run test:security -- tests/security/res`: hai ca RES tự động bằng Jest/Supertest.
- `npm run security:report -- res`: chạy RES, thu thập evidence JSON và ZAP thụ động; cập nhật dashboard. ZAP thụ động không thay thế kiểm thử phân quyền.
- `npm run test:security -- --runInBand --json --outputFile=reports/security/jest-results.json`: toàn bộ các ca Jest hiện có.
- `npm run test:security:browser`: các ca Playwright; cần Frontend, Backend local và Chromium.
- `npm run security:dashboard`: báo cáo tổng hợp 10 phân hệ, đọc Jest/Playwright reports.
- `npm run test:security:sync`: đối chiếu mã ca với manifest, lưu reports/security/sync-audit.json. Exit 1 nếu thiếu mã tự động, có mã ngoài kế hoạch, trùng hoặc sai phân hệ; không phải kết quả thực thi.

Chỉ chạy trên PostgreSQL itest_test:5433, Redis:6380 và Backend:3000/api/v1 của môi trường test riêng. Không chạy đồng thời với Integration, System hoặc Performance. Các nhóm Cloud và payload lớn chỉ bật khi đủ điều kiện và được phép.

## Kết quả rà soát tĩnh tại thời điểm bổ sung RES

233 ca thiết kế: 51 tự động, 182 thủ công. 43/51 mã tự động đã có khai báo test; không có mã trùng chính xác. 40 file spec (39 Jest + 1 Playwright). 25 ca được phân loại thủ công trong QST/EXM có test API/parser bổ trợ, không tự đổi phân loại hoặc coi là hoàn thành thao tác thủ công. SEC-QST003-02-large là biến thể bổ trợ ngoài mã gốc; cần thống nhất mã hoặc khai báo quan hệ với SEC-QST003-02.

Còn thiếu:
- SEC-MON001-01, SEC-MON002-01, SEC-MON003-01, SEC-MON004-01.
- SEC-SEC003-03 (HSTS qua HTTPS); SEC-SEC004-04 (stored XSS qua giao diện); SEC-SEC004-07 (headers/cookie); SEC-SEC007-01 (đồng ý sinh trắc học trước camera).

RES có 17 ca thiết kế, 2 tự động đã bổ sung, 15 thủ công giữ nguyên. SEC-RES002-01 thử hai vai trò với hai thao tác, đối chứng Admin trên fixture độc lập, so sánh dữ liệu trước/sau. SEC-RES004-01 dùng 20 resultId thật thuộc sinh viên khác, kiểm tra danh sách, chi tiết, đối chứng cá nhân/Admin và DB không đổi. Chấp nhận 404 che giấu tài nguyên ở IDOR, không chấp nhận 500 là Pass.

Các điểm cần kiểm tra thực thi: QST Cloudinary cần QST_CLOUDINARY_SECURITY=yes; EXM storage cần EXM_STORAGE_SECURITY=yes và fixture riêng; biến thể lớn cần QST_SECURITY_LARGE_PAYLOAD=yes. SEC-SEC002-05 phụ thuộc cấu hình giới hạn tần suất. Các test bổ trợ EXM/QST cần đối chiếu nội dung từng bước trước khi công nhận bao phủ đầy đủ ca thủ công. Chưa chạy Docker/Jest/Playwright; không đánh dấu kết quả Pass. Backend RES cần kiểm chứng các guard phân quyền và so sánh định danh chủ sở hữu; các lỗi phát hiện phải sửa ở sản phẩm, không nới assertion.
