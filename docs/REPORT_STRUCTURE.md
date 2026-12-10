# Cấu trúc báo cáo kiểm thử iTEST

> **Tài liệu quy hoạch cấu trúc report** — Dựa trên phương án đã thống nhất trong trao đổi ngày 09/12/2026. Mốc mã nguồn được đối chiếu trong trao đổi: `7a9eb4e` trên nhánh `main` của `itest_testing`. Cấu trúc mục tiêu dưới đây bao gồm cả phần đã triển khai và phần cần hoàn thiện; không phải kết quả thực thi thực tế.

**Cập nhật 10/12/2026:** Git chỉ giữ `.gitkeep` ở chín thư mục report cấp chính; các thư mục phân hệ và evidence bên dưới là cấu trúc đầu ra được tạo khi cần. Không xóa report/evidence đang có trên máy.

## 1. Mục đích và nguyên tắc

- Tập trung báo cáo phát sinh trong `reports/`, tổ chức theo cấp độ kiểm thử, phân hệ hoặc loại kịch bản phù hợp.
- JSON dùng để lưu kết quả có cấu trúc, tổng hợp và truy vết; HTML dùng để trình bày trực quan; evidence dùng để chứng minh kết quả thực thi.
- Unit, Integration, System, Security và Automation có phạm vi phân hệ riêng. Performance tổ chức theo kịch bản tải và nhóm yêu cầu NFR-PERF. Regression tổ chức theo suite.
- Tái sử dụng script kiểm thử gốc và bằng chứng; Automation/Regression không sao chép mã kiểm thử hoặc cộng trùng ca gốc vào tổng số ca duy nhất.
- Không tạo README riêng trong từng thư mục report. Quản lý câu lệnh tập trung tại `docs/TEST_FUNCTION_CATALOG.md`.
- Không commit báo cáo thực thi, token, mật khẩu, cookie, ảnh khuôn mặt hay dữ liệu cá nhân vào Git. Báo cáo chỉ phát sinh khi chạy thật.
- Google Sheets là nơi quản lý trạng thái Test Case chính thức; RTM quản lý truy vết; GitHub Issues quản lý lỗi. Không tự cập nhật trạng thái dựa trên báo cáo thiếu bằng chứng.

## 2. Cấu trúc thư mục tổng thể (mục tiêu)

```text
itest_testing/
├── reports/
│   ├── unit/
│   │   ├── acc/
│   │   ├── qst/
│   │   ├── exm/
│   │   ├── ses/
│   │   ├── reg/
│   │   ├── rom/
│   │   ├── att/
│   │   ├── mon/
│   │   ├── res/
│   │   ├── nfr-sec/
│   │   ├── nfr-perf/
│   │   ├── unit-summary.json
│   │   └── coverage/
│   ├── integration/
│   │   ├── acc/
│   │   ├── qst/
│   │   ├── exm/
│   │   ├── ses/
│   │   ├── reg/
│   │   ├── rom/
│   │   ├── att/
│   │   ├── mon/
│   │   ├── res/
│   │   ├── nfr-sec/
│   │   ├── nfr-perf/
│   │   └── integration-summary.json
│   ├── system/
│   │   ├── acc/
│   │   ├── qst/
│   │   ├── exm/
│   │   ├── ses/
│   │   ├── reg/
│   │   ├── rom/
│   │   ├── att/
│   │   ├── mon/
│   │   ├── res/
│   │   ├── system-summary.json
│   │   ├── playwright-report/
│   │   └── test-results/
│   ├── security/
│   │   ├── acc/
│   │   ├── qst/
│   │   ├── exm/
│   │   ├── ses/
│   │   ├── reg/
│   │   ├── rom/
│   │   ├── att/
│   │   ├── mon/
│   │   ├── res/
│   │   ├── nfr-sec/
│   │   ├── security-summary.json
│   │   └── dashboard.html
│   ├── performance/
│   │   ├── k6/
│   │   ├── lighthouse/
│   │   ├── evidence/
│   │   ├── history/
│   │   ├── run-status.json
│   │   ├── performance-summary.json
│   │   └── dashboard.html
│   ├── automation/
│   │   ├── acc/
│   │   ├── qst/
│   │   ├── exm/
│   │   ├── ses/
│   │   ├── reg/
│   │   ├── rom/
│   │   ├── att/
│   │   ├── mon/
│   │   ├── res/
│   │   ├── nfr-sec/
│   │   ├── nfr-perf/
│   │   ├── history/
│   │   ├── ci-summary.json
│   │   ├── automation-summary.json
│   │   └── dashboard.html
│   ├── regression/
│   │   ├── smoke/
│   │   ├── critical/
│   │   ├── full/
│   │   └── regression-summary.json
│   ├── setup/
│   ├── summary/
│   ├── qa-summary.json
│   └── dashboard.html
├── allure-results/
└── allure-report/
```

Các thư mục phân hệ trong cây trên sử dụng cấu trúc chi tiết ở các mục tiếp theo. Chỉ tạo thư mục hoặc file khi có nhu cầu thực thi tương ứng; không tạo báo cáo rỗng để giả lập kết quả.

## 3. Unit Test

**Công cụ:** Jest, ts-jest, Istanbul Coverage. **Phạm vi:** 11 phân hệ.

```text
reports/unit/
├── <module>/
│   ├── jest-results.json
│   ├── execution.log
│   └── coverage/
│       ├── index.html
│       ├── lcov.info
│       └── coverage-summary.json
├── unit-summary.json
└── coverage/
    ├── index.html
    ├── lcov.info
    └── coverage-summary.json
```

| Thành phần | Nội dung |
|---|---|
| `jest-results.json` | Kết quả từng mã UT, thời gian và trạng thái thực thi. |
| `execution.log` | Nhật ký Jest. |
| `coverage/` | Báo cáo độ bao phủ mã nguồn dạng HTML, LCOV và JSON. Chỉ sinh khi bật coverage và cấu hình reporter phù hợp. |
| `unit-summary.json` | Tổng hợp các phân hệ, không cộng trùng ca. |

**Hiện trạng:** Jest đã hỗ trợ xuất JSON và coverage; cơ chế xuất tự động theo cấu trúc từng phân hệ và `unit-summary.json` là mục tiêu chuẩn hóa.

## 4. Integration Test

**Công cụ:** Jest, Supertest, Prisma, Redis. **Phạm vi:** 11 phân hệ.

```text
reports/integration/
├── <module>/
│   ├── jest-results.json
│   ├── execution.log
│   └── evidence/
└── integration-summary.json
```

| Thành phần | Nội dung |
|---|---|
| `jest-results.json` | Kết quả từng mã IT. |
| `execution.log` | Nhật ký chạy API Test. |
| `evidence/` | Bằng chứng HTTP, PostgreSQL, Redis, SSE theo ca nếu có. |
| `integration-summary.json` | Tổng hợp kết quả Integration Test. |

**Hiện trạng:** Các lệnh hiện tại sử dụng `reports/integration/<module>-results.json`. Cần chuẩn hóa sang `reports/integration/<module>/jest-results.json` và bổ sung thu thập evidence, tổng hợp tự động. Không mặc định mọi Integration Test đã sinh evidence riêng.

## 5. System Test

**Công cụ:** Playwright, Jest, Supertest, Allure. **Phạm vi hiện có:** 9 phân hệ, 44 mã tự động (41 Playwright, 3 Jest/Supertest) theo đối chiếu trước đó.

```text
reports/system/
├── <module>/
│   ├── playwright-results.json
│   ├── jest-results.json
│   ├── execution.log
│   └── evidence/
├── system-summary.json
├── playwright-report/
│   ├── index.html
│   └── data/
└── test-results/
    └── <test-execution>/
        ├── test-failed-1.png
        ├── video.webm
        └── trace.zip

allure-results/
├── *-result.json
├── *-container.json
└── *-attachment.*

allure-report/
├── index.html
├── data/
├── widgets/
└── history/
```

| Thành phần | Nội dung |
|---|---|
| `playwright-results.json` | Kết quả System UI; cần bổ sung JSON reporter theo phân hệ. |
| `jest-results.json` | Kết quả System API; chỉ cần cho phân hệ có ca Jest (hiện ACC, EXM). |
| `test-results/` | Screenshot, video, trace khi thất bại theo cấu hình Playwright. |
| `playwright-report/` | Báo cáo HTML Playwright. |
| `allure-results/` | Dữ liệu Allure và attachment. |
| `allure-report/` | Báo cáo HTML Allure. |
| `system-summary.json` | Tổng hợp System UI và API. |

**Hiện trạng:** Playwright đã cấu hình output tại `reports/system/test-results`, HTML tại `reports/system/playwright-report` và Allure ở thư mục gốc. Jest có thể xuất `reports/system/api-results.json`. Báo cáo JSON theo từng phân hệ và tổng hợp System là phần cần chuẩn hóa.

## 6. Security Test

**Công cụ:** Jest, Supertest, OWASP ZAP. **Phạm vi mục tiêu:** 10 phân hệ (9 chức năng và NFR-SEC). **Đã triển khai:** SES, REG, ROM với 11 ca tự động trên 37 ca thuộc phạm vi ba phân hệ.

```text
reports/security/
├── <module>/
│   ├── jest-results.json
│   ├── zap-report.json
│   ├── run-status.json
│   ├── evidence/
│   │   └── SEC-<case-id>-<uuid>.json
│   └── archive/
│       └── <previous-run>/
│           ├── jest-results.json
│           ├── zap-report.json
│           ├── run-status.json
│           └── evidence/
├── security-summary.json
└── dashboard.html
```

Ví dụ file evidence: `reports/security/ses/evidence/SEC-SES001-01-<uuid>.json`.

| Thành phần | Nội dung |
|---|---|
| `jest-results.json` | Kết quả từng mã SEC từ Jest. |
| `zap-report.json` | Tóm tắt cảnh báo quét thụ động ZAP đã lọc thông tin nhạy cảm. |
| `run-status.json` | Trạng thái thực thi pipeline, exit code Jest và trạng thái ZAP. |
| `evidence/` | Quan sát HTTP, phân quyền, DB, Redis, SSE tùy ca; không lưu token hay raw response nhạy cảm. |
| `archive/` | Báo cáo cũ được chuyển vào khi chạy lại pipeline kết hợp. |
| `security-summary.json` | Tổng hợp Security dạng JSON (đề xuất, chưa có script tạo riêng). |
| `dashboard.html` | Dashboard dùng chung, lọc theo phân hệ, mã ca, trạng thái, phương thức, mục tiêu và mức rủi ro ZAP. |

**Hiện trạng:** Các lệnh `security:report`, `security:zap`, `security:dashboard` đã có trên GitHub cho `ses`, `reg`, `rom`. ZAP hiện chỉ quét thụ động các GET endpoint local đã định nghĩa, không quét có xác thực, không active scan và không thay thế assertion nghiệp vụ. Khi ZAP bị chặn, `alerts=null`, không phải 0 cảnh báo. Các ca thủ công cần bằng chứng riêng. Chưa xác nhận thực thi thành công Jest/ZAP chỉ từ việc có mã nguồn.

## 7. Performance Test

**Công cụ:** Grafana k6, Lighthouse CI. Tổ chức theo loại kịch bản tải và nhóm yêu cầu NFR-PERF.

```text
reports/performance/
├── k6/
│   ├── smoke/
│   │   ├── summary.json
│   │   ├── metrics.jsonl
│   │   └── execution.log
│   ├── load/
│   │   ├── summary.json
│   │   ├── metrics.jsonl
│   │   └── execution.log
│   ├── stress/
│   ├── spike/
│   └── soak/
├── lighthouse/
│   ├── manifest.json
│   ├── *.json
│   └── *.html
├── evidence/
│   ├── PERF001/
│   ├── PERF002/
│   ├── PERF003/
│   ├── PERF004/
│   └── PERF005/
├── history/
├── run-status.json
├── performance-summary.json
└── dashboard.html
```

Mỗi kịch bản k6 có cấu trúc tương tự `smoke/` khi được triển khai. Các bằng chứng PERF001–PERF005 phải liên kết đúng yêu cầu/ca kiểm thử gốc, không suy diễn kết quả từ kịch bản không tương ứng.

| Thành phần | Nội dung |
|---|---|
| `summary.json` | Tổng hợp metric và threshold k6. |
| `metrics.jsonl` | Metric từng thời điểm; cần bật xuất dữ liệu phù hợp. |
| `execution.log` | Nhật ký thực thi. |
| `lighthouse/` | Manifest, JSON và HTML của Lighthouse CI. |
| `evidence/` | Bằng chứng theo nhóm yêu cầu hiệu năng. |
| `history/` | Lịch sử các lần đo. |
| `run-status.json` | Trạng thái pipeline hiệu năng. |
| `performance-summary.json` | Tổng hợp k6, Lighthouse và bằng chứng liên quan. |
| `dashboard.html` | Dashboard hiệu năng: p95/p99, throughput, error rate, VUs, requests, threshold, điểm Lighthouse. |

**Hiện trạng:** Có k6 Smoke Test (GET API chưa xác thực, kỳ vọng 401), cấu hình load cơ bản, Lighthouse CI trang đăng nhập và workflow Performance. K6 có thể xuất `reports/performance/k6-summary.json`; Lighthouse xuất vào `reports/performance/lighthouse/`. Load/stress/spike/soak nghiệp vụ, pipeline báo cáo và dashboard chưa triển khai. Không dùng smoke 401 làm bằng chứng tải nghiệp vụ hoặc p95 của thao tác thi thật.

## 8. Automation Test

**Công cụ:** Jest, Supertest, Playwright, k6, Lighthouse CI, runner tự động và GitHub Actions. Automation tổ chức theo 11 phân hệ, tương ứng với thiết kế Sheet 07 đã thảo luận; con số 257 mã AT là phạm vi kế hoạch đã nêu trong trao đổi, cần đối chiếu lại Sheet 07 khi triển khai manifest chính thức.

```text
reports/automation/
├── <module>/
│   ├── automation-results.json
│   ├── run-status.json
│   ├── execution.log
│   └── evidence/
├── history/
├── ci-summary.json
├── automation-summary.json
└── dashboard.html
```

| Thành phần | Nội dung |
|---|---|
| `automation-results.json` | Kết quả theo AT ID, mã ca gốc, cấp độ, framework, trạng thái và thời gian. |
| `run-status.json` | Trạng thái thực thi phân hệ. |
| `execution.log` | Nhật ký Automation Runner. |
| `evidence/` | Bằng chứng hoặc tham chiếu tới báo cáo của test gốc; ưu tiên tham chiếu để tránh trùng lặp. |
| `history/` | Lịch sử thực thi. |
| `ci-summary.json` | Tổng hợp CI/CD dựa trên các lần chạy thực tế. |
| `automation-summary.json` | Tổng hợp 11 phân hệ. |
| `dashboard.html` | Dashboard Automation theo phân hệ, cấp độ, trạng thái, lịch sử và CI. |

Ví dụ cấu trúc bản ghi (minh họa schema, không phải kết quả thật):

```json
{
  "automationCaseId": "<AT-ID>",
  "sourceTestCaseId": "UT-SES001-01",
  "module": "SES",
  "testLevel": "Unit",
  "framework": "Jest",
  "status": "NOT_RUN",
  "durationMs": null,
  "evidence": null
}
```

Kiến trúc code đề xuất: `tests/automation/<module>/manifest.json` ánh xạ AT ID tới ca gốc và điều kiện thực thi; `scripts/automation-runner.ts` chọn runner phù hợp; `scripts/automation-report.ts` tổng hợp. Không viết lại ca gốc nếu assertion đã đáp ứng thiết kế AT. Nếu chưa có script gốc hoặc chưa đủ điều kiện, ghi trạng thái tương ứng, không giả lập Pass.

**Hiện trạng:** Có các framework, workflow GitHub Actions và Regression Runner; chưa có Automation Manifest, Automation Runner chuyên biệt và Automation Dashboard theo phân hệ.

## 9. Regression Test

```text
reports/regression/
├── smoke/
│   ├── unit.json
│   └── run-status.json
├── critical/
│   ├── unit.json
│   ├── integration.json
│   └── run-status.json
├── full/
│   ├── unit.json
│   ├── integration.json
│   ├── system-api.json
│   ├── system-ui.json
│   ├── security.json
│   ├── run-status.json
│   └── evidence/
└── regression-summary.json
```

| Suite | Mục đích |
|---|---|
| Smoke | Kiểm tra chức năng cơ bản. |
| Critical | Kiểm tra chức năng quan trọng. |
| Full | Chạy toàn bộ phạm vi hồi quy đã cấu hình. |

**Hiện trạng:** Runner đã hỗ trợ `smoke`, `critical`, `full` và xuất Jest JSON theo suite; Playwright xuất theo cấu hình System. `full` hiện bao gồm toàn bộ 40 file System cùng một phần Unit/Integration SES, không bao gồm toàn bộ Security hoặc Performance. `system-ui.json`, `security.json`, `run-status.json` và `regression-summary.json` là phần mục tiêu cần mở rộng; chỉ tạo file cho nhóm thực sự chạy. Không tính các nhóm chưa chạy là Đạt.

## 10. Báo cáo tổng hợp và môi trường

```text
reports/
├── setup/
│   ├── backend.log
│   ├── frontend.log
│   └── environment.json
├── summary/
│   ├── jest-summary.json
│   ├── traceability-summary.json
│   └── defect-summary.json
├── qa-summary.json
└── dashboard.html
```

- `setup/`: nhật ký chuẩn bị môi trường và thông tin cấu hình không nhạy cảm.
- `jest-summary.json`: tổng hợp từng file kết quả Jest; script hiện tại có thể đếm các lần chạy trùng nhau, không phải số ca duy nhất.
- `traceability-summary.json`: tổng hợp truy vết Requirement → Test Condition → Test Case → Evidence/Defect, khi đã tích hợp nguồn RTM.
- `defect-summary.json`: tổng hợp lỗi từ nguồn đã xác minh (ví dụ GitHub Issues).
- `qa-summary.json`: tổng hợp các cấp độ, phân biệt số ca duy nhất với số lượt thực thi; Automation và Regression tham chiếu ca gốc.
- `dashboard.html`: QA Dashboard tổng thể, liên kết các báo cáo chuyên biệt.

**Hiện trạng:** `npm run reports:generate` đã tạo `reports/summary/jest-summary.json`. Các summary truy vết, defect, QA và dashboard tổng thể là mục tiêu bổ sung.

## 11. Hệ thống Dashboard

| Dashboard | Đường dẫn mục tiêu | Nội dung | Trạng thái triển khai |
|---|---|---|---|
| Coverage HTML | `reports/unit/coverage/index.html` | Độ bao phủ mã nguồn. | Jest hỗ trợ; cần thống nhất đường dẫn. |
| Playwright HTML | `reports/system/playwright-report/index.html` | Kết quả System UI và evidence. | Đã cấu hình. |
| Allure | `allure-report/index.html` | Báo cáo các test có dữ liệu Allure. | Đã hỗ trợ. |
| Security | `reports/security/dashboard.html` | Jest, ZAP, trạng thái và evidence. | Đã code SES/REG/ROM. |
| Performance | `reports/performance/dashboard.html` | k6, Lighthouse, threshold. | Đề xuất. |
| Automation | `reports/automation/dashboard.html` | AT theo 11 phân hệ và CI. | Đề xuất. |
| QA tổng thể | `reports/dashboard.html` | Tổng quan tất cả cấp độ, liên kết dashboard con. | Đề xuất. |

Sử dụng Allure và Playwright hiện có, không xây dựng lại giao diện đã đáp ứng yêu cầu. Ba dashboard chuyên biệt Security, Performance, Automation và một QA Dashboard tổng thể là cấu trúc mục tiêu.

## 12. Câu lệnh thực thi hiện có

Chạy từ thư mục gốc `itest_testing` bằng PowerShell, với môi trường test riêng đã chuẩn bị. Xem thêm `docs/TEST_FUNCTION_CATALOG.md`.

### 12.1. Cập nhật và kiểm tra

```powershell
git pull origin main
npm run env:check
npm run typecheck
```

### 12.2. Unit và Integration

Các lệnh dưới đây sử dụng đường dẫn đang hỗ trợ hoặc tùy chọn xuất JSON của Jest; không phụ thuộc runner mới.

```powershell
New-Item -ItemType Directory -Force reports/unit
npm run test:unit -- --runInBand --verbose --json --outputFile=reports/unit/jest-results.json

New-Item -ItemType Directory -Force reports/integration
npm run test:integration -- --runInBand --verbose tests/integration/ses --json --outputFile=reports/integration/ses-results.json
```

Ví dụ xuất Unit theo cấu trúc mục tiêu bằng tham số Jest (không phải `unit:report`):

```powershell
New-Item -ItemType Directory -Force reports/unit/ses
npm run test:unit -- --runInBand --verbose tests/unit/ses --json --outputFile=reports/unit/ses/jest-results.json --coverage --coverageDirectory=reports/unit/ses/coverage --coverageReporters=html --coverageReporters=lcov --coverageReporters=json-summary
```

### 12.3. System và Allure

```powershell
npm run test:system -- --workers=1
New-Item -ItemType Directory -Force reports/system
npm run test:system:api -- --runInBand --json --outputFile=reports/system/api-results.json
npm run allure:generate
npm run allure:open
Start-Process reports/system/playwright-report/index.html
```

### 12.4. Security

```powershell
npm run security:report -- ses
npm run security:report -- reg
npm run security:report -- rom
npm run security:dashboard
Start-Process reports/security/dashboard.html
```

Chạy ZAP riêng: `npm run security:zap -- ses` (hoặc `reg`, `rom`). Docker Desktop và backend test phải hoạt động. Nếu pipeline thất bại, xem exit code, `run-status.json` và báo cáo thực tế; không ghi Đạt chỉ vì dashboard xuất hiện.

### 12.5. Performance

```powershell
New-Item -ItemType Directory -Force reports/performance
k6 run --summary-export=reports/performance/k6-summary.json tests/performance/k6/smoke/smoke.js
npx --yes --package=@lhci/cli@0.16.1 lhci autorun --config=config/lighthouse/lighthouserc.cjs
```

Cần cài k6, Chrome/Chromium phù hợp và khởi động ứng dụng test. Lighthouse mặc định đo trang đăng nhập local. Không dùng môi trường production.

### 12.6. Regression và tổng hợp hiện có

```powershell
npm run test:regression -- smoke
npm run test:regression -- critical
npm run test:regression -- full
npm run reports:generate
```

## 13. Quy hoạch npm script mục tiêu

| Câu lệnh | Mục đích | Trạng thái tại mốc trao đổi |
|---|---|---|
| `npm run unit:report -- ses` | Unit theo phân hệ, JSON và coverage. | Chưa code |
| `npm run integration:report -- ses` | Integration theo phân hệ, JSON/evidence. | Chưa code |
| `npm run system:report -- ses` | System UI/API theo phân hệ. | Chưa code |
| `npm run security:report -- ses` | Jest, ZAP, evidence, dashboard. | Đã code SES/REG/ROM |
| `npm run security:zap -- ses` | Chạy ZAP riêng. | Đã code SES/REG/ROM |
| `npm run security:dashboard` | Tạo lại Security Dashboard. | Đã code |
| `npm run performance:report -- all` | Chạy các kịch bản hiệu năng đã triển khai. | Chưa code |
| `npm run performance:dashboard` | Tạo Performance Dashboard. | Chưa code |
| `npm run automation:report -- ses` | Chạy Automation theo phân hệ. | Chưa code |
| `npm run automation:report -- all` | Chạy toàn bộ manifest đã triển khai. | Chưa code |
| `npm run automation:dashboard` | Tạo Automation Dashboard. | Chưa code |
| `npm run test:regression -- full` | Chạy phạm vi full hiện cấu hình. | Đã code |
| `npm run allure:generate` | Tạo Allure HTML. | Đã code |
| `npm run reports:generate` | Tổng hợp Jest JSON. | Đã code, phạm vi hạn chế |
| `npm run reports:dashboard` | Tạo QA Dashboard tổng thể. | Chưa code |

Không chạy các lệnh ghi "Chưa code" trước khi bổ sung script tương ứng vào `package.json` và nghiệm thu.

## 14. Quy ước trạng thái, evidence và lưu trữ

| Trạng thái | Ý nghĩa |
|---|---|
| Đạt (PASSED) | Ca đã thực thi, tất cả assertion cần thiết đạt. |
| Không đạt (FAILED) | Ca đã thực thi và có assertion hoặc kết quả sai kỳ vọng. |
| Bị chặn (BLOCKED) | Không thể hoàn tất vì thiếu điều kiện, tài nguyên hoặc bị skip do điều kiện. |
| Chưa chạy (NOT_RUN) | Chưa thực thi ca. |

Lỗi runner/setup phải được ghi riêng, không biến thành Pass. Thiếu báo cáo thủ công không đủ cơ sở kết luận trạng thái chính thức của Sheet. Các alert ZAP cần được xác minh trước khi ghi thành defect. Các metric Performance chỉ được so sánh khi cùng phạm vi, điều kiện và threshold phù hợp.

Lưu kết quả lần chạy hiện tại tách khỏi lịch sử; khi tổng hợp chỉ chọn nguồn tương ứng, không cộng tất cả bản archive thành số ca duy nhất. Dùng mã ca gốc để truy vết, AT ID để báo cáo Automation, suite/run ID để báo cáo Regression. Evidence nên dùng đường dẫn tương đối hoặc tham chiếu ổn định tới lần thực thi; không sao chép bí mật vào JSON, log, screenshot, trace hay artifact CI. Kiểm tra `.gitignore` để loại bỏ report phát sinh; chỉ commit mã nguồn, tài liệu và cấu hình.

## 15. Lộ trình hoàn thiện

| Hạng mục | Phạm vi còn lại |
|---|---|
| Unit/Integration/System | Chuẩn hóa đường dẫn theo phân hệ, JSON, evidence và summary; giữ tương thích với báo cáo hiện có. |
| Security | Hoàn thiện các phân hệ còn lại, kiểm thử runtime, mở rộng `security-summary.json`. |
| Performance | Code theo Sheet 06, xuất metric và dashboard, nghiệm thu ngưỡng hiệu năng. |
| Automation | Đối chiếu Sheet 07, tạo manifest 11 phân hệ, runner và dashboard. |
| Regression | Mở rộng phạm vi đã duyệt, xuất trạng thái và summary, liên kết evidence. |
| QA tổng | Tổng hợp có truy vết, khử trùng lặp, liên kết dashboard con. |
| Catalog/CI | Cập nhật câu lệnh, đường dẫn artifact và cấu hình workflow cùng mỗi thay đổi. |

**Kết luận:** Cấu trúc trên là quy hoạch thống nhất cho toàn bộ báo cáo iTEST. File này mô tả kiến trúc và cách vận hành, không tạo hoặc sửa mã nguồn GitHub và không xác nhận bất kỳ ca nào đã chạy Đạt.
