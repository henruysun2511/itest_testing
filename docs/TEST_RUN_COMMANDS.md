# Lệnh chạy test

Chạy các lệnh từ PowerShell trong `F:\Project\ITEST\itest_testing`. Dùng `.env.test` và các dịch vụ local dành riêng cho test. Không chạy Integration, System và Performance cùng lúc vì chúng dùng chung DB/Redis.

Đối chiếu điều kiện, phạm vi và vị trí bàn giao trong `docs/REPORT_STRUCTURE.md` và `docs/TEST_FUNCTION_CATALOG.md`. Lệnh dưới đây chạy test thật hoặc tạo fixture; chỉ chạy profile cloud, fault, scan và tải trên môi trường test được phép. Giữ evidence cũ trước các lệnh ghi đè đường dẫn cố định. Mã thoát PowerShell của chương trình native xem bằng `$LASTEXITCODE` ngay sau lệnh.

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

## Unit

```powershell
npm run test:unit -- --runInBand
npm run test:unit -- --runInBand --runTestsByPath tests/unit/ses/ses004.spec.ts

# JSON và coverage cho cả bộ, các đường dẫn này được ghi đè ở lần chạy sau
New-Item -ItemType Directory -Force reports/unit | Out-Null
npm run test:unit -- --runInBand --coverage --coverageDirectory=reports/unit/coverage --coverageReporters=html --coverageReporters=lcov --coverageReporters=json-summary --coverageReporters=text --json --outputFile=reports/unit/jest-results.json
```

Xem `reports/unit/jest-results.json` và `reports/unit/coverage/index.html`. Cách xuất log, từng module và `unit-summary.json` xem `REPORT_STRUCTURE.md` mục 3; số test Jest không mặc định bằng số ID trong workbook.

## Integration

```powershell
# Chạy bộ mặc định và toàn bộ profile fault, cloud, load, evidence, harness
npm run test:integration:preflight
node scripts/run-integration.cjs all

# Chạy riêng một nhóm hoặc một job; các tên job hợp lệ nằm trong bảng bên dưới
node scripts/run-integration.cjs all --only=postgres
node scripts/run-integration.cjs all --only=storage-pdf
node scripts/run-integration.cjs all --only=gemini-small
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

`--only` nhận tên **job**, không nhận tên nhóm; dùng `node scripts/run-integration.cjs storage` hoặc `node scripts/run-integration.cjs gemini` để chọn nhóm. Kiểm tra danh sách hiện hành bằng `node scripts/run-integration.cjs all --list` và preflight trước khi chạy. Output là `reports/integration/runs/<run-id>/summary.json` cùng JSON job; job thiếu điều kiện có thể bị BLOCKED.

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

# Chỉ chạy một ca System và lưu JSON vào đường dẫn riêng
$env:PLAYWRIGHT_JSON_OUTPUT_FILE = 'reports/system/ses004-retest.json'
npx.cmd playwright test --config config/playwright/playwright.config.ts --workers=1 --reporter=list,json --output reports/system/ses004-retest-artifacts tests/system/ses/ses004.spec.ts
Remove-Item Env:PLAYWRIGHT_JSON_OUTPUT_FILE
```

Runner extended ghi JSON và artifact theo `reports/system/runs/<run-id>/`, không sinh HTML/Allure cho cùng lượt. `npm run test:system` dùng reporter HTML và Allure trong config; vị trí HTML được runner in ra và có thể resolve tương đối theo config. Ca focus và external mặc định có thể bị skip; chạy profile tương ứng và đối chiếu theo ID, không cộng trùng lượt.

```powershell
# Chỉ tổng hợp Allure từ allure-results của lượt đã bật allure-playwright.
# Lưu trữ hoặc chuyển kết quả cũ trước lượt mới để tránh trộn lịch sử.
npm run allure:generate
npm run allure:open
```

`allure:generate` không tự chạy test. Không trình bày Allure cũ như evidence của runner extended vừa chạy.

`SYSTEM_ALLOW_EXTERNAL=yes` mở các ca PDF/Gemini, storage và Cloudinary với bucket test đã cấu hình. `SYSTEM_REAL_FOCUS=yes` mở ca chuyển focus; cần Chromium headed và desktop thật có thể chuyển sang `about:blank` rồi quay lại khi test yêu cầu. Nếu hệ điều hành không phát sinh visibility/focus event, ca này sẽ fail; không bỏ qua bằng cách giả lập kết quả.

Khi chạy `focus`, giữ màn hình test hiển thị. Tại lời nhắc `[focus]`, chuyển sang tab `about:blank`, đợi khoảng 3 giây rồi quay lại tab thi. Hai ca focus không thể chạy thành công trên máy không có desktop tương tác đang hoạt động.

Hai ca focus tự bỏ qua nếu Chromium chạy headless, kể cả khi `SYSTEM_REAL_FOCUS=yes`; dùng `npm run test:system:focus` để chạy headed. Trạng thái bỏ qua không chứng minh ca đã pass.

## Security

```powershell
# Kiểm tra đồng bộ mã ca và readiness
npm run test:security:sync
npm run test:security:all -- --preflight

# Local profile; extended bật Cloudinary và large payload khi cờ tương ứng là yes
npm run test:security:all
npm run test:security:extended

# HTTPS/ZAP qua proxy và CA local
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/setup-security-https.ps1
npm run test:security:https

# Rate-limit luôn chạy độc lập sau khi xác nhận counter test đã sạch
$env:SECURITY_RATE_LIMIT_INTEGRATION = 'yes'
$env:AUTOMATION_RATE_LIMIT_READY = 'yes'
node node_modules/jest/bin/jest.js --config config/jest/jest.security.config.ts --runInBand --runTestsByPath tests/security/nfr-sec/sec002.spec.ts --testNamePattern='SEC-SEC002-05'
Remove-Item Env:SECURITY_RATE_LIMIT_INTEGRATION, Env:AUTOMATION_RATE_LIMIT_READY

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

`test:security:https` cần Docker/ZAP, backend/frontend đang chạy và fixture CA/proxy tạo bởi lệnh setup; lệnh setup tạo khóa test cục bộ. Kết quả rate-limit/HTTPS chạy riêng không được runner extended tự gộp; giữ evidence và đối chiếu từng ID. Không coi kết quả thiếu evidence hoặc skip là pass.

```powershell
# Chạy tương ứng các bước Jest, browser và audit trong Security CI
npm run test:security -- --runInBand --json --outputFile=reports/security/jest-results.json
npm run test:security:browser
npm audit --audit-level=high --json | Set-Content -Encoding UTF8 reports/security/npm-audit-testing.json
Push-Location ../itest_be
npm audit --audit-level=high --json | Set-Content -Encoding UTF8 ../itest_testing/reports/security/npm-audit-backend.json
Pop-Location
Push-Location ../itest_fe
npm audit --audit-level=high --json | Set-Content -Encoding UTF8 ../itest_testing/reports/security/npm-audit-frontend.json
Pop-Location

# Tạo report theo module hoặc dashboard từ evidence đã có
npm run security:zap -- ses
npm run security:report -- ses
npm run security:dashboard
```

Ba lệnh audit có thể trả mã khác 0 khi phát hiện lỗ hổng theo ngưỡng; kiểm tra `$LASTEXITCODE` ngay sau từng pipeline. Scan `security:zap` theo module dùng runner local, không đồng nhất với ZAP baseline trong `.github/workflows/security.yml`; xem workflow để đối chiếu chính xác điều kiện CI. Dashboard không thay cho kiểm tra manual và xác minh cảnh báo ZAP.

## Performance

```powershell
npm run test:performance -- --list
npm run test:performance:config
# Sau khi chuẩn bị workload, profile, dữ liệu, metrics và môi trường tải riêng:
npm run test:performance -- --case PT-PERF001-01
npm run performance:dashboard
```

Runner chọn một PT ID mỗi lượt; chuẩn bị k6, dịch vụ và generator theo workload trong catalog. Evidence nằm dưới `reports/performance/<run-id>-<PT-ID>/`; so sánh số đo với ngưỡng và điều kiện tải. `REVIEW_REQUIRED` không phải PASSED. Thực hiện cleanup theo workload và hướng dẫn tương ứng; không chạy load đồng thời với các bộ dùng chung DB/Redis.

## Automation

```powershell
npm run test:automation:check
npm run test:automation -- all --list
npm run test:automation -- all --suite=smoke --preflight
npm run test:automation -- all --suite=smoke
npm run test:automation -- all --suite=critical
npm run test:automation -- all --suite=regression
npm run test:automation -- all --suite=full
# Chạy lại phạm vi all dựa trên latest.json của chính scope đó
npm run test:automation -- all --last-failed
npm run test:automation -- all --last-blocked
npm run automation:report -- all
```

Thay `all` bằng module hoặc danh sách module theo manifest. Các profile riêng cần cờ CLI và fixture tương ứng; xem kết quả `--list`, preflight và catalog trước khi thêm `--allow-harness`, `--allow-external`, `--allow-face`, `--allow-focus`, `--allow-security` hoặc `--allow-load`. Kết quả ở `reports/automation/<scope>/`; `automation:report` chỉ dựng lại dashboard/CSV từ dữ liệu có sẵn, không chạy test. Không cộng ID automation với ca nghiệp vụ gốc.

## Regression và retest

```powershell
npm run test:regression -- smoke
npm run test:regression -- critical
npm run test:regression -- full
# Retest ca UI cụ thể: dùng lệnh ses004-retest ở mục System và thay file cần chạy
```

Phạm vi suite lấy từ `tests/regression/{smoke,critical,full}.json`. Runner dừng ở nhóm đầu tiên thất bại; nhóm sau là chưa chạy, không coi là pass. Smoke/critical/full có thể trùng ca, không cộng tổng. Jest ghi JSON tại `reports/regression/<suite>/`; Playwright dùng reporter System và đường dẫn mặc định, có thể ghi đè. Sao lưu trước khi chạy; lưu kết quả ban đầu, retest, issue và evidence riêng dưới `reports/regression/retest-results/`, rồi tổng hợp `regression-summary.json` theo `REPORT_STRUCTURE.md`.

## Đối chiếu CI

```powershell
gh run list --limit 20
gh run view <RUN_ID> --json url,headSha,jobs
gh run view <RUN_ID> --log-failed
```

Thay `<RUN_ID>` bằng số thực, cần GitHub CLI đăng nhập và quyền đọc repo. Các bước Security CI dùng `continue-on-error` để thu report, sau đó bước cuối kiểm tra `outcome`; đọc log hoặc artifact, không chỉ nhìn dấu xanh của từng bước. CI dùng checkout, môi trường và cờ riêng, nên kết quả local không tự chứng minh CI đã pass.

## Kết quả

Xem JSON mới nhất dưới `reports/integration/runs`, `reports/system/runs` và `reports/security/runs`. Trạng thái `BLOCKED` hoặc `SKIPPED` không phải `PASSED`; đọc `reason`/danh sách deferred trong report để biết fixture hoặc thao tác còn thiếu.
