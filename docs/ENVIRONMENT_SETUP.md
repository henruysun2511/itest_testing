# Thiết lập môi trường kiểm thử

- Cấu hình biến môi trường từ `.env.example` sang `.env.test` (hoặc `.env`).
- Khởi chạy hạ tầng test bằng `infrastructure/docker-compose.test.yml`.
- Kiểm tra kết nối bằng `scripts/check-environment.ts` và nạp dữ liệu bằng `scripts/seed-database.ts`.

## Quy ước workspace

Các repo cùng cấp: itest_fe, itest_be, itest_ai, itest_testing. Xem [DEVELOPER_SETUP.md](DEVELOPER_SETUP.md). Chạy npm run workspace:check trước khi khởi động Docker Compose đầy đủ. Backend cần DATABASE_URL và DIRECT_URL cùng trỏ database test độc lập; không dùng database production. Chỉ chạy reset trên database local tên itest_test, NODE_ENV=test, với CONFIRM_RESET=yes.
