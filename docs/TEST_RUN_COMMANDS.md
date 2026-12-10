# Lệnh chạy test

Chạy các lệnh từ PowerShell trong `F:\Project\ITEST\itest_testing`. Dùng `.env.test` và các dịch vụ local dành riêng cho test. Không chạy Integration, System và Performance cùng lúc vì chúng dùng chung DB/Redis.

## Chuẩn bị một lần

```powershell
# Khởi động PostgreSQL itest_test (5433), Redis test (6380), Backend (3000) và Frontend (3001)
npm run test:integration:preflight

# Tạo PDF synthetic dùng cho storage/Gemini/System
node scripts/prepare-integration-fixtures.cjs --pdf

# Tạo PDF synthetic, URL lỗi Gemini có kiểm soát, signed URLs và kết quả Gemini thật
node scripts/prepare-integration-cloud.cjs

# Ảnh khuôn mặt phải là fixture synthetic/được phép; tạo embedding bằng AI local thật
node scripts/prepare-integration-fixtures.cjs --face
```

Cloud setup tạo object có UUID và ghi danh sách chính xác vào `fixtures/integration/.local/cloud-state.json`. Dọn chỉ các object đó bằng `node scripts/prepare-integration-cloud.cjs --cleanup` sau khi test kết thúc.

Ca hết hạn signed URL cần `SUPABASE_SIGNED_URL_EXPIRES_IN=60` ở cả `itest_testing/.env.test` và `itest_be/.env`, rồi khởi động lại Backend. Chạy xong phải khôi phục giá trị Backend về `3600` và khởi động lại. Không dùng bucket production.

## Integration

```powershell
# Chạy bộ mặc định và toàn bộ profile fault, cloud, load, evidence, harness
npm run test:integration:preflight
node scripts/run-integration.cjs all

# Chạy riêng một nhóm hoặc một job; các tên job hợp lệ nằm trong bảng bên dưới
node scripts/run-integration.cjs all --only=postgres
node scripts/run-integration.cjs all --only=storage
node scripts/run-integration.cjs all --only=gemini
node scripts/run-integration.cjs all --only=cloudinary
node scripts/run-integration.cjs all --only=face-join
node scripts/run-integration.cjs all --only=evidence-draft

# Chạy riêng các job mở rộng đã được bật trong .env.test
node scripts/run-integration.cjs all --only=redis
node scripts/run-integration.cjs all --only=redis-draft-log
node scripts/run-integration.cjs all --only=redis-room
node scripts/run-integration.cjs all --only=transaction
node scripts/run-integration.cjs all --only=face-att-join
node scripts/run-integration.cjs all --only=face-mismatch
node scripts/run-integration.cjs all --only=face-retention
node scripts/run-integration.cjs all --only=face-ai-500
node scripts/run-integration.cjs all --only=storage-security-pdf
node scripts/run-integration.cjs all --only=storage-validation
node scripts/run-integration.cjs all --only=storage-expiry
node scripts/run-integration.cjs all --only=storage-missing
node scripts/run-integration.cjs all --only=gemini-small
node scripts/run-integration.cjs all --only=gemini-long
node scripts/run-integration.cjs all --only=gemini-expired
node scripts/run-integration.cjs all --only=gemini-fault
node scripts/run-integration.cjs all --only=gemini-save
node scripts/run-integration.cjs all --only=cloudinary-fault
node scripts/run-integration.cjs all --only=load-room
node scripts/run-integration.cjs all --only=load-bulk
node scripts/run-integration.cjs all --only=load-close
node scripts/run-integration.cjs all --only=evidence-submit
node scripts/run-integration.cjs all --only=oauth
node scripts/run-integration.cjs all --only=count-failure
node scripts/run-integration.cjs all --only=sse-browser
node scripts/run-integration.cjs all --only=registered-only

# Chạy một file Jest
node node_modules/jest/bin/jest.js --config config/jest/jest.integration.config.ts --runInBand --runTestsByPath tests/integration/acc/acc001.spec.ts
```

Trong `.env.test` đặt `INTEGRATION_ALLOW_EXTERNAL=yes`, `INTEGRATION_ALLOW_FAULT=yes`, `INTEGRATION_ALLOW_LOAD=yes`, `INTEGRATION_ALLOW_EVIDENCE=yes`, `INTEGRATION_ALLOW_FACE_FIXTURES=yes`, `INTEGRATION_GENERATE_K6_EVIDENCE=yes` và `PERF_ALLOW_LOAD=YES` để mở các profile tương ứng. Cloud/security cần các cờ riêng `QST_CLOUDINARY_SECURITY=yes`, `QST_SECURITY_LARGE_PAYLOAD=yes`, `EXM_STORAGE_SECURITY=yes`; system dùng `SYSTEM_ALLOW_EXTERNAL=yes`, `SYSTEM_REAL_FOCUS=yes`. Chỉ bật trên DB/Redis và bucket test riêng. Runner cô lập fault/load theo job; chạy tuần tự vì các job có thể dừng dịch vụ hoặc tạo dữ liệu lớn. Các URL/file do cloud setup sinh ra nằm trong `fixtures/integration/.local/fixtures.env`.

Face test cần ảnh consent/synthetic và AI local tại `localhost:8000`; không tự tạo embedding mẫu. `face-ai-500` là fault riêng, cần khởi chạy `node scripts/face-ai-stub.cjs`, tạm đổi `API_PY=http://localhost:8001` trong `itest_be/.env`, khởi động lại Backend, rồi chạy:

```powershell
$env:INTEGRATION_AI_MODE='stub-500'
$env:INTEGRATION_AI_STUB_CONFIRMED='yes'
node scripts/run-integration.cjs all --only=face-ai-500
```

Sau đó dừng stub, bỏ override `API_PY`, khởi động lại Backend. Chạy fault này riêng, không cùng lúc với các ca face cần AI thật tại cổng 8000. Hai outcome của face retention cần chạy riêng với `SEC_FACE_OUTCOME=completed`/`INTEGRATION_AI_MODE=real` và `SEC_FACE_OUTCOME=failed`/`INTEGRATION_AI_MODE=stub-500`.

## System

```powershell
# Chạy mặc định, focus headed và external cloud/storage/media
node scripts/run-system-extended.cjs all

# Chạy từng phần
node scripts/run-system-extended.cjs focus
node scripts/run-system-extended.cjs external

# Chạy suite UI mặc định hoặc API
npm run test:system
npm run test:system:api
```

`SYSTEM_ALLOW_EXTERNAL=yes` mở các ca PDF/Gemini, storage và Cloudinary với bucket test đã cấu hình. `SYSTEM_REAL_FOCUS=yes` mở ca chuyển focus; cần Chromium headed và desktop thật có thể chuyển sang `about:blank` rồi quay lại khi test yêu cầu. Nếu hệ điều hành không phát sinh visibility/focus event, ca này sẽ fail; không bỏ qua bằng cách giả lập kết quả.

Khi chạy `focus`, giữ màn hình test hiển thị. Tại lời nhắc `[focus]`, chuyển sang tab `about:blank`, đợi khoảng 3 giây rồi quay lại tab thi. Hai ca focus không thể chạy thành công trên máy không có desktop tương tác đang hoạt động.

## Security

```powershell
# Kiểm tra đồng bộ mã ca và readiness
npm run test:security:sync
npm run test:security:all -- --preflight

# Local profile; extended bật Cloudinary và large payload khi cờ tương ứng là yes
npm run test:security:all
npm run test:security:extended

# HTTPS/ZAP qua proxy và CA local
npm run test:security:https

# Rate-limit luôn chạy độc lập sau khi xác nhận counter test đã sạch
node node_modules/jest/bin/jest.js --config config/jest/jest.security.config.ts --runInBand --runTestsByPath tests/security/nfr-sec/sec002.spec.ts --testNamePattern='SEC-SEC002-05'

# Chạy một file security
node node_modules/jest/bin/jest.js --config config/jest/jest.security.config.ts --runInBand --runTestsByPath tests/security/acc/acc008.spec.ts
```

Các cờ `QST_CLOUDINARY_SECURITY=yes`, `QST_SECURITY_LARGE_PAYLOAD=yes` và `EXM_STORAGE_SECURITY=yes` bật các profile tương ứng. Storage security cần `EXM_SECURITY_DISPOSABLE_FILE_PATH` trỏ tới đúng một object synthetic trong bucket test. HTTPS runner tự bật cấu hình HTTPS trong tiến trình con; không đặt `SECURITY_HTTPS_SCAN=yes` thường trực khi chưa chạy proxy.

Sau khi chạy cloud setup, Jest Security tự lấy object PDF đã ghi trong `fixtures/integration/.local/cloud-state.json` và `fixtures.env`, kể cả khi chạy trực tiếp một file Jest. Nếu fixture đã bị cleanup hoặc chưa tạo, chạy lại `node scripts/prepare-integration-cloud.cjs`. Biến `EXM_SECURITY_DISPOSABLE_FILE_PATH` đặt rõ trong môi trường hoặc `.env.test` được ưu tiên; chỉ trỏ tới object test dùng riêng.

Sau bước cloud setup, đặt đường dẫn disposable object và chạy extended trong cùng cửa sổ PowerShell:

```powershell
$fixture = @{}
Get-Content fixtures/integration/.local/fixtures.env | ForEach-Object {
  if ($_ -match '^([^#=]+)=(.*)$') { $fixture[$Matches[1]] = $Matches[2].Trim('"') }
}
$env:EXM_SECURITY_DISPOSABLE_FILE_PATH = $fixture['EXM_PARSED_OBJECT_KEY']
node scripts/run-security.cjs --profile=extended
```

`security:extended` vẫn để riêng rate-limit vì suite đăng nhập có thể làm bẩn counter. Ca face queue chỉ chạy khi ảnh local/embedding sẵn sàng. Ca manual cần thao tác người dùng không được tính là passed chỉ nhờ đặt cờ.

## Kết quả

Xem JSON mới nhất dưới `reports/integration/runs`, `reports/system/runs` và `reports/security/runs`. Trạng thái `BLOCKED` hoặc `SKIPPED` không phải `PASSED`; đọc `reason`/danh sách deferred trong report để biết fixture hoặc thao tác còn thiếu.
