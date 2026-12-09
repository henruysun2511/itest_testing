# iTEST Testing Repository

Repository kiểm thử độc lập cho hệ thống thi trực tuyến **iTEST** (Frontend Next.js, Backend NestJS, AI Face Service).

## Tài liệu chính
- [Kế hoạch triển khai kiểm thử](docs/Ke_hoach_trien_khai_kiem_thu_iTEST.md)
- [Hướng dẫn triển khai kiểm thử](docs/Huong_dan_trien_khai_kiem_thu_iTEST.md)

## Cấu trúc thư mục
- `.github/` — GitHub Actions workflows, templates báo lỗi và Pull Request
- `config/` — Cấu hình Jest, Playwright, Allure, k6, Lighthouse CI và môi trường
- `docs/` — Tài liệu kế hoạch, hướng dẫn, đặc tả và ma trận test case (00–08)
- `tests/` — Mã nguồn kiểm thử (`unit`, `integration`, `system`, `security`, `performance`, `regression`)
- `playwright/` — Page Object Model, Custom Fixtures và thiết lập xác thực theo vai trò
- `postman/` — Collections & Environments phục vụ kiểm thử API
- `fixtures/` & `mocks/` — Dữ liệu mẫu và giả lập thành phần phụ thuộc
- `helpers/` & `scripts/` — Tiện ích dùng chung và script vận hành kiểm thử
- `infrastructure/` — Docker Compose, PostgreSQL và Redis dành riêng cho môi trường test
- `reports/` & `coverage/` — Báo cáo kết quả, bằng chứng lỗi và độ bao phủ

## Workspace local (Windows/Linux)

Bốn Git repository riêng, đặt cùng cấp:

```text
iTEST/
├── itest_fe/       # GitHub: henruysun2511/itest
├── itest_backend/       # GitHub: henruysun2511/itest_backend
├── itest_ai/       # AI Face Service
└── itest_testing/
```

Xem [Developer Setup](docs/DEVELOPER_SETUP.md) để clone đúng tên, cài dependency và chạy dịch vụ. Từ itest_testing, chạy npm ci, npm run workspace:check, npm run env:setup. Dùng npm run workspace:versions để lưu SHA thực tế (không phải SHA giả định). Không đưa credential thật, storage state hoặc báo cáo có dữ liệu cá nhân lên GitHub.

- [Quản lý lỗi và Project](docs/DEFECT_MANAGEMENT.md)
- [CI và báo cáo](docs/CI_REPORTING.md)
- [Thiết lập môi trường](docs/ENVIRONMENT_SETUP.md)
