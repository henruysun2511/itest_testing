# iTEST — Automation regression

Nguồn chính: Google Sheets 07_Automation_Cases_Template, danh mục chọn lọc 139 AT (138 thuộc hồi quy, 1 chạy tải mở rộng), 118 ca lưu trữ. Manifest config/automation/automation-plan.json ánh xạ 139 mã AT với FR/CT và ca nguồn. Chỉ SES (14 ca) đã có bộ điều phối AT; các phân hệ còn lại có lệnh tham chiếu ca nguồn và điều kiện riêng, không phải runner đã triển khai.

## SES
- 3 Unit, 3 Integration, 4 System, 4 Security. Không sao chép assertions.
- npm run test:automation:check: unit test runner và manifest.
- npm run test:automation -- ses --list
- npm run test:automation -- ses --preflight
- npm run test:automation -- ses --suite=smoke (5), --suite=critical (các ca ưu tiên Cao), mặc định full (14).
- npm run test:automation -- ses --only=AT-SES004-04 (hoặc nhiều mã cách nhau bằng dấu phẩy).
- npm run test:automation -- ses --last-failed: FAILED/ERROR trong lần chạy mới nhất; chạy full lại để xác nhận tất cả.
- npm run automation:report -- ses
- start reports/automation/ses/dashboard.html (Windows).

Cần sibling itest_be/itest_fe, Node dependencies, Prisma generated client, .env.test và môi trường PostgreSQL itest_test:5433, Redis:6380, Backend:3000, FE:3001, Chromium. Không chạy đồng thời với các test dùng chung database. Runner chạy riêng từng mức tuần tự, lọc chính xác ID, giữ report JSON/log, trace/screenshot/video Playwright khi lỗi theo config gốc, và ghi summary + per-AT evidence. Chỉ PASSED nếu có bản ghi tương ứng và tất cả assertion bắt buộc đạt; thiếu bản ghi ERROR, thiếu điều kiện BLOCKED, skip SKIPPED. Exit 0 pass, 1 failed/error, 2 blocked. Nếu nhóm stateful lỗi, các nhóm sau bị chặn để tránh sử dụng DB chưa dọn; xác minh cleanup rồi chạy lại. Lock cục bộ chống hai runner AT SES; không thay thế việc điều phối các runner khác.

Reports lưu trong reports/automation/ses/runs/<run-id>/. Evidence per AT chứa đường dẫn log/report/trace của đúng lần chạy; security observations được allowlist. Raw reports, logs và traces có thể chứa dữ liệu kiểm thử, chỉ giữ local, không commit; CI upload summary/dashboard/metadata và evidence đã thu gọn. CI dùng composite setup-test-app, smoke trên push, critical trên PR và full chạy thủ công. Phiên bản checkout Git được ghi lại, không khẳng định là phiên bản tiến trình đang chạy.

Các ca Cloud, OAuth, real focus, HTTPS, Performance phải được kiểm tra điều kiện và chạy riêng theo sourceCommand; không tự bật opt-in. PT cần đánh giá thresholds và evidence toàn bộ workbook. Các dòng Automation không tự nhận trạng thái từ kết quả ca gốc của một lần chạy trước. Chưa xác minh runtime 14 ca SES/CI trên máy local trong phiên cập nhật.
