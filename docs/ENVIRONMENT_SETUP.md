# Thiết lập môi trường kiểm thử

- Cấu hình biến môi trường từ `.env.example` sang `.env.test` (hoặc `.env`).
- Khởi chạy hạ tầng test bằng `infrastructure/docker-compose.test.yml`.
- Kiểm tra kết nối bằng `scripts/check-environment.ts` và nạp dữ liệu bằng `scripts/seed-database.ts`.
