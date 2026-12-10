# Đồng bộ Security Test iTEST

## Phạm vi và đối chiếu tĩnh

Nguồn: 05_Security_Test_Cases_Template.xlsx và Test Conditions của dự án.
233 ca thiết kế (51 tự động, 182 thủ công). Đã đối chiếu 47 file spec (44 Jest, 3 Playwright): có đủ 51 mã tự động, không có mã trùng hoặc mã ngoài danh mục chưa khai báo. 25 ca thủ công QST/EXM có kiểm thử bổ trợ; SEC-QST003-02a là biến thể đã khai báo của SEC-QST003-02, không tính vào 51 ca. Đây là kết quả kiểm tra mã nguồn, không phải kết quả thực thi.

| Phân hệ | Tự động | Có mã |
|---|---:|---:|
| ACC | 5 | 5 |
| QST | 3 | 3 |
| EXM | 1 | 1 |
| SES | 4 | 4 |
| REG | 4 | 4 |
| ROM | 3 | 3 |
| ATT | 4 | 4 |
| MON | 4 | 4 |
| NFR-SEC | 21 | 21 |
| RES | 2 | 2 |

## Cách chạy

Chỉ dùng môi trường test riêng: Backend 3000/api/v1, Frontend 3001, PostgreSQL 5433/itest_test, Redis 6380. Không chạy đồng thời Integration/System/Performance.
- npm run test:security:sync: đối chiếu danh mục; reports/security/sync-audit.json.
- npm run test:security -- tests/security/mon: 4 ca MON.
- npm run test:security -- tests/security/nfr-sec: các ca Jest NFR-SEC.
- npm run test:security -- tests/security/res: 2 ca RES.
- npm run test:security:browser: Playwright Security.
- npm run test:security:all: chạy Jest và Playwright tuần tự, đối chiếu đúng 51 mã tự động; exit 0 khi tất cả đạt, 1 nếu runner/ca lỗi, 2 nếu còn BLOCKED.
- npm run security:report -- res (hoặc mon, nfr-sec...): chạy riêng phân hệ, ZAP thụ động và dashboard.
- npm run security:dashboard: cập nhật reports/security/dashboard.html.

Runner toàn bộ lưu summary.json, jest-results.json, browser-results.json trong reports/security/runs/<timestamp-pid>/; đồng thời cập nhật báo cáo mới nhất. Evidence HTTP dùng trường cho phép, không lưu raw body/JWT/ảnh. Raw Jest/Playwright report có thể chứa chi tiết lỗi; giữ local, không chia sẻ công khai.

## Điều kiện bổ sung

- MON002: INTEGRATION_ALLOW_FACE_FIXTURES=yes và ảnh JPEG được phép sử dụng ở MON_FACE_OTHER hoặc fixtures/face/face_other.jpg. Tạm dừng queue test để kiểm tra không có job trái quyền, quan sát DB sau 10 giây, xóa job đối chứng và phục hồi queue. Không khẳng định đã chạy nhánh worker AI thật trong ca này.
- HTTPS: SECURITY_HTTPS_SCAN=yes, SECURITY_HTTPS_FE_URL=https://localhost:<port>/auth/login, SECURITY_HTTPS_API_URL=https://localhost:<port>/api/v1/profiles (hoặc endpoint hiện hữu). Cần reverse proxy HTTPS test riêng cho cả hai, chứng chỉ test được Node tin cậy qua NODE_EXTRA_CA_CERTS, Docker/ZAP truy cập được các proxy qua host.docker.internal. Không vô hiệu xác minh TLS; không quét production. Ca HSTS và headers ghi evidence riêng, đối chiếu ZAP baseline và phản hồi HTTPS thực tế.
- Local HTTPS profile: trên Windows, chạy `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/setup-security-https.ps1` một lần để tạo CA/chứng chỉ cục bộ trong thư mục ignored `fixtures/security-https/.local/`. Sau đó `npm run test:security:https` khởi proxy TLS loopback tới FE/API, truyền CA cho Node và nhập CA vào truststore tạm của ZAP. Proxy áp dụng header policy tại TLS edge và thêm thuộc tính `Secure` cho cookie; hai ca xác minh cấu hình edge test này. ZAP chỉ chạy baseline passive trên `host.docker.internal`, không active scan.
- XSS: ca SEC-SEC004-04 tạo đề bằng API teacher, duyệt qua Admin, kiểm tra màn làm bài và detail API; cần SECURITY_EXAM_DETAIL_PATH_TEMPLATE cho màn chi tiết parsed-question thật của Admin (path nội bộ chứa {examId}). FE hiện chỉ có trình xem PDF ở danh sách Admin; nếu chưa có màn render tương ứng, ca chưa thể xác nhận đủ workbook và báo skip sau các kiểm tra đã thực hiện. Canary vô hại; chặn kết nối test, không đọc cookie.
- SEC-SEC007-01: kiểm tra notice và thời điểm gọi camera/file chooser, không thu ảnh thật. FE hiện có dấu hiệu gọi getUserMedia tự động, có thể FAIL đúng thiết kế.
- QST_CLOUDINARY_SECURITY=yes và EXM_STORAGE_SECURITY=yes chỉ bật khi có cloud test riêng và fixture được duyệt. QST_SECURITY_LARGE_PAYLOAD=yes là biến thể bổ trợ, không tính vào 51 ca chính.

## Các vấn đề chưa xác nhận bằng runtime

Backend verifyFacePeriodically hiện bắt lỗi sai chủ sở hữu và return, có khả năng trả 2xx thay vì từ chối. Không nới assertion MON002. Các guard RES, HTTPS headers, UI consent và parsed-question detail cần xác minh/sửa sản phẩm nếu thất bại. Chưa chạy Docker/Jest/Playwright/ZAP hoặc build TypeScript đầy đủ trong phiên này. Không tự đánh dấu Pass hoặc cập nhật kết quả nghiệm thu.
