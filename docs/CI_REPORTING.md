# CI/CD và Báo cáo (CI & Reporting)

- Workflows GitHub Actions nằm tại `.github/workflows/` (`unit.yml`, `integration.yml`, `system.yml`, `security.yml`, `performance.yml`, `regression.yml`).
- Kết quả Playwright xuất ra `allure-results/` và sinh HTML tại `allure-report/` theo cấu hình `config/allure/categories.json`.
