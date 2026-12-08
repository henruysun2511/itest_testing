# Hướng dẫn kiểm thử tự động (Automation Guide)

- **Unit & Integration & Security API:** Jest / ts-jest / Supertest (`config/jest/`).
- **System UI:** Playwright (`config/playwright/playwright.config.ts`), POM đặt tại `playwright/pages/`.
- **Performance:** Grafana k6 (`config/k6/`) và Lighthouse CI (`config/lighthouse/`).
- **Regression:** Định nghĩa danh sách suite tại `tests/regression/*.json`.
