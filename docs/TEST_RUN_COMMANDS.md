# Lệnh chạy test

Chạy các lệnh từ PowerShell trong thư mục `F:\Project\ITEST\itest_testing`. Dùng môi trường test riêng đã cấu hình trong `.env.test`. Không chạy Integration, System và Performance đồng thời vì các nhóm dùng chung DB/Redis.

## Integration

```powershell
# Kiểm tra DB, Redis và Backend trước khi chạy
npm run test:integration:preflight

# Chạy các ca integration thông thường và tổng hợp kết quả
npm run test:integration:all

# Chạy các nhóm có điều kiện riêng
npm run test:integration:ai
npm run test:integration:storage
npm run test:integration:cloudinary
npm run test:integration:fault
npm run test:integration:browser
```

Chạy một file Jest cụ thể:

```powershell
node node_modules/jest/bin/jest.js --config config/jest/jest.integration.config.ts --runInBand --runTestsByPath tests/integration/acc/acc001.spec.ts
```

Runner `test:integration:all` có thể chọn một job riêng bằng `--only`, ví dụ:

```powershell
npm run test:integration:all -- --only=postgres
```

Job AI, storage, Cloudinary, fault injection và browser cần đúng biến môi trường/fixture. Xem `docs/AUTOMATION_GUIDE.md` và báo cáo preflight; thiếu điều kiện sẽ được ghi `BLOCKED`.

## System

```powershell
# Chạy system test thông thường
npm run test:system

# Chạy profile mở rộng, gồm focus và external nếu đủ điều kiện
npm run test:system:all

# Chạy riêng profile headed focus hoặc nhóm external
npm run test:system:focus
npm run test:system:external
```

Chạy một test theo mã:

```powershell
npx playwright test --config config/playwright/playwright.config.ts --grep 'ST-ACC001-01'
```

`test:system:focus` cần browser headed. Nhóm external cần tài khoản dịch vụ và fixture riêng như Cloudinary, storage hoặc PDF. Nếu cần chuẩn bị dữ liệu bootstrap:

```powershell
npm run test:bootstrap:system
```

## Security

```powershell
# Kiểm tra đồng bộ danh mục và readiness của profile local
npm run test:security:sync
npm run test:security:all -- --preflight

# Chạy profile security mặc định hoặc extended
npm run test:security:all
npm run test:security:extended

# Chạy hai ca HTTPS/ZAP qua proxy local đã cấu hình
npm run test:security:https
```

Chạy một file Jest cụ thể:

```powershell
node node_modules/jest/bin/jest.js --config config/jest/jest.security.config.ts --runInBand --runTestsByPath tests/security/acc/acc008.spec.ts
```

Chạy riêng các ca security cần profile đặc biệt:

```powershell
# Rate limit; chạy riêng sau khi xác nhận counter test đã sạch
node node_modules/jest/bin/jest.js --config config/jest/jest.security.config.ts --runInBand --runTestsByPath tests/security/nfr-sec/sec002.spec.ts --testNamePattern='SEC-SEC002-05'

# Cloudinary; dùng tài khoản test cấu hình trong Backend
node node_modules/jest/bin/jest.js --config config/jest/jest.security.config.ts --runInBand --runTestsByPath tests/security/qst/qst004.spec.ts --testNamePattern='SEC-QST004-01'
```

`npm run test:security:https` dùng CA và reverse proxy loopback trong `fixtures/security-https/.local/`. Tạo chứng chỉ lần đầu bằng:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/setup-security-https.ps1
```

Hai ca HTTPS/ZAP chỉ chạy baseline passive. `test:security:all` mặc định không bật mọi profile đặc biệt; xem `BLOCKED` trong báo cáo và chạy profile tương ứng khi đã chuẩn bị đủ điều kiện.

## Kết quả các ca Security đã mở profile

Các ca dưới đây đã được chạy riêng và passed:

- `SEC-SEC002-05` — giới hạn tần suất đăng nhập.
- `SEC-QST004-01` — quyền upload/xóa media Cloudinary.
- `SEC-SEC003-03` — HSTS trên HTTPS FE/API.
- `SEC-SEC004-07` — security headers và thuộc tính cookie.
