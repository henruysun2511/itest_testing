# GitHub Actions và báo cáo CI

Workflow nằm trong `.github/workflows/`. Các workflow chạy trong môi trường CI test dùng riêng; không quét hoặc ghi dữ liệu vào production.

## Workflow đang chạy

| Workflow | Khi chạy | Công việc |
|---|---|---|
| `unit.yml` | Push `main`/`unit-*`, Pull Request vào `main`, hoặc chạy thủ công | Checkout backend, cài dependencies, tạo Prisma Client, chạy Jest Unit và lưu coverage/Jest JSON. |
| `integration.yml` | Push `main`/`unit-*`, Pull Request vào `main`, hoặc chạy thủ công | Khởi động PostgreSQL/Redis test, đồng bộ schema Prisma, seed test data, chạy backend và Jest/Supertest. |
| `system.yml` | Push `main`/`unit-*`, Pull Request vào `main`, chạy thủ công, hoặc mỗi ngày | Chuẩn bị PostgreSQL/Redis/backend/frontend, cài Chromium, chạy Playwright và sinh Allure HTML. |
| `security.yml` | Pull Request vào `main`, chạy thủ công, hoặc mỗi tuần | Chạy test security Jest nếu có, `npm audit` cho test/backend/frontend và OWASP ZAP Baseline trên backend CI local. |
| `performance.yml` | Chạy thủ công hoặc mỗi tuần | Đo API bằng k6 và trang login bằng Lighthouse CI. |
| `regression.yml` | Pull Request/push vào `main` chạy smoke; chạy thủ công chọn `smoke`, `critical`, `full` | Chạy lại các file test được ánh xạ trong `tests/regression/*.json`. |

## Cấu hình GitHub cần thiết

- Nếu repository backend hoặc frontend là private, tạo repository secret `ITEST_REPOSITORIES_TOKEN` bằng fine-grained token chỉ có quyền **Contents: read** cho hai repository đó. Nếu chúng public, workflow có thể dùng `GITHUB_TOKEN`.
- Có thể tạo repository variables `ITEST_BACKEND_REF` và `ITEST_FRONTEND_REF` để chọn branch, tag hoặc SHA dùng làm dependency. Mặc định cả hai là `main`.
- Không cần credential production. Workflow tạo `.env` test tạm thời với database, Redis và tài khoản seed giả lập trong runner, rồi runner bị hủy sau job.

Vì FE/BE/Testing là các repository riêng, push/PR ở FE hoặc BE không tự kích hoạt workflow trong repo này. Chạy workflow thủ công hoặc tạo cơ chế dispatch liên repo riêng nếu nhóm muốn trigger tự động từ các repo đó.

## Hạ tầng CI

Job integration trở lên dùng PostgreSQL 16 và Redis 7 trên runner. Backend schema được tạo bằng `prisma db push` vì repo backend hiện chưa có migration SQL; lệnh này chỉ chạy trên database CI rỗng. Seed data dùng các hằng số trong `helpers/database/seed.constants.ts`.

Composite action `.github/actions/setup-test-app` cài dependencies, checkout BE/FE theo ref đã chọn, tạo liên kết thư mục sibling mà Jest hiện dùng, chuẩn bị schema/seed và khởi động ứng dụng theo nhu cầu của workflow. AI API không được khởi động vì các test hiện có không gọi endpoint AI.

## Báo cáo

- Unit: Jest JSON và coverage tại `reports/unit/`.
- Integration: Jest JSON và log khởi động tại `reports/integration/`, `reports/setup/`.
- System: `allure-results/`, `allure-report/`, Playwright trace/screenshot/video và log setup.
- Security: Jest JSON, kết quả `npm audit`, báo cáo ZAP JSON/HTML.
- Performance: summary k6 và kết quả Lighthouse.
- Regression: Jest JSON theo suite, Playwright evidence/Allure nếu suite có System.

Workflow upload artifact bằng `actions/upload-artifact` kể cả khi test thất bại. Lỗi test vẫn làm job thất bại; việc lưu báo cáo không làm xanh lại job.

## Phạm vi test hiện có

Unit, integration và system hiện có test SES. Bộ security chưa có file Jest test; bước Jest dùng `--passWithNoTests` nhưng kiểm tra dependency và ZAP vẫn chạy. Performance có kịch bản k6 smoke API và Lighthouse login page. Các suite regression hiện ánh xạ file SES đã có; thêm test mới cần cập nhật manifest suite tương ứng.

Test thủ công không được GitHub Actions thực thi. Không đưa token, mật khẩu thật, dữ liệu cá nhân, ảnh mặt thật hoặc báo cáo chứa thông tin nhạy cảm vào artifact.
