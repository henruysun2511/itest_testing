# KẾ HOẠCH TRIỂN KHAI KIỂM THỬ HỆ THỐNG iTEST

## 1. Công nghệ và công cụ kiểm thử

| Bộ kiểm thử | Công nghệ / Công cụ | Viết code | Mục đích |
|---|---|---|---|
| 02 – Unit | Jest, ts-jest, Mock/Stub | Có | Kiểm thử độc lập Service, DTO, Guard, Helper và các hàm xử lý nghiệp vụ. |
| 03 – Integration | Jest, Supertest | Có | Kiểm thử sự phối hợp giữa API, Service, PostgreSQL, Redis và các dịch vụ liên quan. |
| 03 – Integration | Postman, Newman | Tùy ca | Kiểm thử API thủ công hoặc tự động. |
| 04 – System | Google Chrome | Không | Kiểm thử thủ công các luồng nghiệp vụ trên giao diện. |
| 04 – System | Playwright | Có | Tự động hóa các luồng nghiệp vụ trên trình duyệt. |
| 05 – Security | Postman, Burp Suite, OWASP ZAP | Tùy ca | Kiểm thử xác thực, phân quyền, phiên làm việc và lỗ hổng bảo mật trên môi trường được phép kiểm thử. |
| 05 – Security | Supertest, Jest | Có | Tự động hóa kiểm thử bảo mật API. |
| 06 – Performance | Grafana k6 | Có | Kiểm thử tải, khả năng chịu tải và độ ổn định. |
| 06 – Performance | Lighthouse CI | Có script/cấu hình | Đánh giá hiệu năng giao diện web. |
| 07 – Automation | Tái sử dụng các công cụ trên | Có | Tổ chức kiểm thử tự động và kiểm thử hồi quy. |
| Quản lý mã nguồn | Git, GitHub | — | Quản lý code kiểm thử và phiên bản. |
| Quản lý tiến độ | GitHub Projects | Không | Phân công, theo dõi trạng thái, mức ưu tiên của nhiệm vụ kiểm thử và xử lý lỗi. |
| Quản lý lỗi | GitHub Issues | Không | Ghi nhận lỗi, bằng chứng, liên kết ca kiểm thử, commit và Pull Request; theo dõi đến khi kiểm thử lại thành công. |
| CI/CD | GitHub Actions | Có cấu hình YAML | Điều phối thực thi tự động, kiểm thử hồi quy và lưu artifact. |
| Báo cáo kiểm thử tự động | Allure Report, allure-playwright | Có cấu hình reporter | Thu thập và trực quan hóa kết quả Playwright; truy vết ca kiểm thử và bằng chứng. |

Căn cứ: Kế hoạch kiểm thử iTEST, mục 1.4, Bảng 6 – Mức, loại kiểm thử và công cụ; tài liệu `iTest Testing.docx`, mục 1.4.1, 1.4.2.5 và 1.4.5. Các công cụ và quy trình là kế hoạch dự kiến, không phải kết quả đã triển khai.

## 2. Số lượng test case cần triển khai

| Bộ kiểm thử | Tổng số ca | Tự động | Thủ công |
|---|---:|---:|---:|
| 02 – Unit | 371 | 371 | 0 |
| 03 – Integration | 245 | 229 | 16 |
| 04 – System | 760 | 44 | 716 |
| 05 – Security | 233 | 51 | 182 |
| 06 – Performance | 28 | 28 | 0 |
| **Tổng cộng** | **1.637** | **723** | **914** |

File 07 gồm 257 mục tự động hóa tham chiếu ca gốc, không cộng thêm vào tổng số test case nghiệp vụ.

**Lưu ý:** 723 ca tự động và 914 ca thủ công là số lượng theo phương thức triển khai dự kiến đã thống nhất, không phải số ca đã implement hoặc đã thực thi. Không bắt buộc mỗi ca tự động tương ứng với một đoạn code độc lập; có thể sử dụng kiểm thử tham số hóa và tái sử dụng script nếu bảo đảm truy vết từng mã ca.

## 3. Quy trình triển khai code kiểm thử

| Bước | Giai đoạn | Nội dung thực hiện |
|---|---|---|
| 01 | Chuẩn bị môi trường | Chuẩn bị Frontend, Backend, AI Service, PostgreSQL, Redis, dữ liệu Seed và GitHub Projects để phân công. |
| 02 | Unit Testing | Viết code Jest, sử dụng Mock/Stub, kiểm tra nhánh xử lý và đo Coverage. |
| 03 | Integration Testing | Viết Jest + Supertest, kiểm tra API và tương tác giữa các thành phần; thực hiện các ca API thủ công theo phân công. |
| 04 | System Testing | Kiểm thử thủ công trên Chrome và viết Playwright cho các ca tự động. |
| 05 | Security Testing | Kiểm thử bằng Postman, Burp Suite, OWASP ZAP và Supertest trên môi trường được phép kiểm thử. |
| 06 | Performance Testing | Viết script k6, cấu hình Lighthouse CI và đo hiệu năng. |
| 07 | Automation & Regression | Tái sử dụng script, tổ chức bộ hồi quy, tích hợp GitHub Actions và allure-playwright. |
| 08 | Tổng hợp kết quả | Xuất Allure Report và artifact chuyên biệt; cập nhật Excel, RTM, GitHub Issues, GitHub Projects và báo cáo Chương 3. |

**Thứ tự triển khai:**

```mermaid
flowchart TD
    A[Chuẩn bị môi trường] --> B[Unit Testing]
    B --> C[Integration Testing]
    C --> D[System Testing]
    D --> E[Security Testing]
    E --> F[Performance Testing]
    F --> G[Automation và Regression]
    G --> H[Tổng hợp kết quả và báo cáo]
```

Automation là phương thức kiểm thử được áp dụng xuyên suốt các giai đoạn, không phải một bộ nghiệp vụ độc lập. Bước 07 tập trung tổ chức và tái sử dụng các kịch bản tự động, chạy hồi quy và tổng hợp báo cáo.

## 4. Kiến trúc repository kiểm thử độc lập

Tách toàn bộ mã nguồn kiểm thử, cấu hình, dữ liệu mẫu và công cụ thực thi vào repository `itest_testing`, đặt cùng cấp với repository Frontend và Backend. Đây là cấu trúc đề xuất, chưa phải cấu trúc đã triển khai hoặc xác minh trong mã nguồn thực tế.

```text
iTEST/
├── itest_fe/                      # Frontend – Next.js
├── itest_backend/                      # Backend – NestJS
├── itest_ai/                      # AI Face Service
└── itest_testing/                 # Repository kiểm thử độc lập
```

| Bộ kiểm thử | Cách thực hiện từ repository riêng |
|---|---|
| 02 – Unit | Import trực tiếp các hàm, lớp và Service của FE/BE; cấu hình Jest, TypeScript, dependency và Mock/Stub. |
| 03 – Integration | Gọi API qua HTTP hoặc khởi tạo ứng dụng NestJS bằng Supertest; đối chiếu dữ liệu giữa các thành phần. |
| 04 – System | Kiểm thử thủ công trên Chrome; Playwright truy cập Frontend qua URL đối với ca tự động. |
| 05 – Security | Kiểm tra API và giao diện qua HTTP bằng công cụ bảo mật trên môi trường được phép. |
| 06 – Performance | k6 gửi request đến hệ thống đang chạy; Lighthouse CI đo hiệu năng giao diện. |
| 07 – Automation | Tổ chức các bộ test tự động, tái sử dụng script của ca gốc và chạy hồi quy tập trung. |

## 5. Cấu trúc thư mục chi tiết

```text
itest_testing/
│
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   └── bug_report.yml
│   ├── pull_request_template.md
│   └── workflows/
│       ├── unit.yml
│       ├── integration.yml
│       ├── system.yml
│       ├── security.yml
│       ├── performance.yml
│       └── regression.yml
│
├── config/
│   ├── jest/
│   │   ├── jest.base.config.ts
│   │   ├── jest.unit.config.ts
│   │   ├── jest.integration.config.ts
│   │   ├── jest.security.config.ts
│   │   └── jest.setup.ts
│   ├── playwright/
│   │   └── playwright.config.ts
│   ├── allure/
│   │   └── categories.json
│   ├── k6/
│   │   ├── thresholds.js
│   │   └── scenarios.js
│   ├── lighthouse/
│   │   └── lighthouserc.cjs
│   ├── environment.ts
│   └── versions.json
│
├── docs/
│   ├── TEST_PLAN.md
│   ├── TEST_GUIDELINES.md
│   ├── ENVIRONMENT_SETUP.md
│   ├── NAMING_CONVENTION.md
│   ├── MANUAL_TESTING.md
│   ├── AUTOMATION_GUIDE.md
│   ├── DEFECT_MANAGEMENT.md
│   ├── CI_REPORTING.md
│   ├── specifications/
│   │   ├── iTest_SRS.docx
│   │   └── iTest_SAD.docx
│   └── test-cases/
│       ├── 00_Requirements.xlsx
│       ├── 01_Test_Conditions.xlsx
│       ├── 02_Unit_Test_Cases.xlsx
│       ├── 03_Integration_Test_Cases.xlsx
│       ├── 04_System_Test_Cases.xlsx
│       ├── 05_Security_Test_Cases.xlsx
│       ├── 06_Performance_Test_Cases.xlsx
│       ├── 07_Automation_Cases.xlsx
│       └── 08_RTM.xlsx
│
├── tests/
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
│   │   └── nfr-perf/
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
│   │   └── nfr-perf/
│   ├── system/
│   │   ├── acc/
│   │   ├── qst/
│   │   ├── exm/
│   │   ├── ses/
│   │   ├── reg/
│   │   ├── rom/
│   │   ├── att/
│   │   ├── mon/
│   │   └── res/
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
│   │   └── zap/
│   ├── performance/
│   │   ├── k6/
│   │   │   ├── load/
│   │   │   ├── stress/
│   │   │   ├── spike/
│   │   │   ├── soak/
│   │   │   └── smoke/
│   │   └── lighthouse/
│   └── regression/
│       ├── smoke.json
│       ├── critical.json
│       ├── full.json
│       └── regression-runner.ts
│
├── playwright/
│   ├── pages/                     # Page Object Model
│   ├── fixtures/                  # Custom Fixtures
│   ├── auth/                      # Setup xác thực theo vai trò
│   └── .auth/                     # Storage state sinh ra, không commit
│
├── postman/
│   ├── collections/
│   │   ├── integration/
│   │   └── security/
│   └── environments/
│       ├── local.postman_environment.json
│       └── test.postman_environment.json
│
├── fixtures/
│   ├── accounts/
│   ├── questions/
│   ├── exam-sets/
│   ├── exams/
│   ├── sessions/
│   ├── registrations/
│   ├── attempts/
│   ├── results/
│   ├── images/
│   ├── pdf/
│   └── invalid-files/
│
├── mocks/
│   ├── prisma.mock.ts
│   ├── redis.mock.ts
│   ├── jwt.mock.ts
│   ├── gemini.mock.ts
│   ├── cloudinary.mock.ts
│   ├── supabase.mock.ts
│   └── face-verification.mock.ts
│
├── helpers/
│   ├── auth/
│   │   ├── login.helper.ts
│   │   └── token.helper.ts
│   ├── database/
│   │   ├── prisma.helper.ts
│   │   ├── seed.helper.ts
│   │   └── cleanup.helper.ts
│   ├── api/
│   │   ├── api-client.ts
│   │   └── response.helper.ts
│   ├── browser/
│   │   ├── login.helper.ts
│   │   └── browser.helper.ts
│   ├── assertions/
│   ├── factories/
│   └── utilities/
│
├── scripts/
│   ├── setup-workspace.ts
│   ├── setup-environment.ts
│   ├── check-environment.ts
│   ├── seed-database.ts
│   ├── reset-database.ts
│   ├── run-regression.ts
│   ├── generate-report.ts
│   ├── generate-allure-report.ts
│   └── validate-test-cases.ts
│
├── infrastructure/
│   ├── docker-compose.test.yml
│   ├── postgres/
│   │   └── init.sql
│   └── redis/
│       └── redis.conf
│
├── reports/
│   ├── unit/
│   ├── integration/
│   ├── system/
│   ├── security/
│   ├── performance/
│   ├── regression/
│   ├── evidence/
│   ├── defects/
│   └── summary/
│
├── allure-results/                # Dữ liệu Playwright sinh ra
├── allure-report/                 # Báo cáo HTML sinh ra
│
├── coverage/
│   ├── frontend/
│   └── backend/
│
├── .env.example
├── .env.test
├── .gitignore
├── package.json
├── package-lock.json
├── tsconfig.json
└── README.md
```

### 5.1. Ý nghĩa các thư mục chính

| Thư mục | Chức năng |
|---|---|
| `.github/` | Workflow GitHub Actions, mẫu báo lỗi và Pull Request. |
| `config/` | Cấu hình tập trung các công cụ kiểm thử và phiên bản FE/BE. |
| `docs/` | Kế hoạch, SRS, SAD, test case và tài liệu hướng dẫn. |
| `tests/` | Toàn bộ mã nguồn kiểm thử tự động. |
| `playwright/` | Page Object Model, Custom Fixtures và thiết lập xác thực theo vai trò; không commit storage state. |
| `allure-results/`, `allure-report/` | Dữ liệu thô và báo cáo HTML Allure của Playwright, sinh khi chạy test. |
| `postman/` | Collection và Environment phục vụ kiểm thử API. |
| `fixtures/` | Dữ liệu đầu vào và tài nguyên kiểm thử. |
| `mocks/` | Giả lập các thành phần phụ thuộc. |
| `helpers/` | Hàm hỗ trợ dùng chung giữa các test case. |
| `scripts/` | Script chuẩn bị môi trường, thực thi và tổng hợp kết quả. |
| `infrastructure/` | Cấu hình cơ sở dữ liệu và Redis dành riêng cho kiểm thử. |
| `reports/` | Báo cáo, bằng chứng và lỗi phát hiện. |
| `coverage/` | Kết quả đo độ bao phủ mã nguồn. |

### 5.2. Quy ước phân hệ

| Mã thư mục | Phân hệ |
|---|---|
| `acc` | Quản lý tài khoản và phân quyền |
| `qst` | Quản lý ngân hàng câu hỏi |
| `exm` | Quản lý bộ đề và đề thi |
| `ses` | Quản lý ca thi |
| `reg` | Quản lý đăng ký thi và phân công giám thị |
| `rom` | Quản lý phòng thi trực tuyến |
| `att` | Quản lý lượt làm bài |
| `mon` | Giám sát quá trình thi và xử lý vi phạm |
| `res` | Chấm điểm và quản lý kết quả thi |
| `nfr-sec` | Yêu cầu phi chức năng về bảo mật |
| `nfr-perf` | Yêu cầu phi chức năng về hiệu năng |

### 5.3. Ví dụ chi tiết cho QST và EXM

Tổ chức file theo mã yêu cầu chức năng (FR), thay vì tạo một file riêng cho mỗi test case.

```text
tests/
├── unit/
│   ├── qst/
│   │   ├── qst001.spec.ts
│   │   ├── qst002.spec.ts
│   │   ├── qst003.spec.ts
│   │   └── qst004.spec.ts
│   └── exm/
│       ├── exm001.spec.ts
│       ├── exm002.spec.ts
│       ├── exm003.spec.ts
│       └── exm004.spec.ts
├── integration/
│   ├── qst/
│   │   ├── qst001.integration.spec.ts
│   │   ├── qst002.integration.spec.ts
│   │   ├── qst003.integration.spec.ts
│   │   └── qst004.integration.spec.ts
│   └── exm/
│       ├── exm001.integration.spec.ts
│       ├── exm002.integration.spec.ts
│       ├── exm003.integration.spec.ts
│       └── exm004.integration.spec.ts
├── system/
│   ├── qst/
│   │   ├── qst001.e2e.spec.ts
│   │   ├── qst002.e2e.spec.ts
│   │   ├── qst003.e2e.spec.ts
│   │   └── qst004.e2e.spec.ts
│   └── exm/
│       ├── exm001.e2e.spec.ts
│       ├── exm002.e2e.spec.ts
│       ├── exm003.e2e.spec.ts
│       └── exm004.e2e.spec.ts
└── security/
    ├── qst/
    │   ├── qst001.security.spec.ts
    │   ├── qst002.security.spec.ts
    │   ├── qst003.security.spec.ts
    │   └── qst004.security.spec.ts
    └── exm/
        ├── exm001.security.spec.ts
        ├── exm002.security.spec.ts
        ├── exm003.security.spec.ts
        └── exm004.security.spec.ts
```

Chỉ tạo file khi thực sự có ca tự động cần triển khai. Các ca thủ công tiếp tục được quản lý trong Excel. Cây thư mục trên là mẫu tổ chức, không khẳng định mọi FR đều có ca tự động.

## 6. Ánh xạ test case với thư mục code

| File test case | Thư mục triển khai | Công cụ |
|---|---|---|
| 02 – Unit | `tests/unit/` | Jest, ts-jest |
| 03 – Integration | `tests/integration/`, `postman/` | Jest, Supertest, Newman |
| 04 – System | `tests/system/` | Playwright; Chrome cho ca thủ công |
| 05 – Security | `tests/security/`, `postman/` | Supertest, OWASP ZAP, Burp Suite, Postman |
| 06 – Performance | `tests/performance/` | k6, Lighthouse CI |
| 07 – Automation | `tests/regression/` và thư mục ca gốc | Tái sử dụng công cụ tương ứng |
| 08 – RTM | `docs/test-cases/` | Excel |

File 07 cần cập nhật đường dẫn script và lệnh chạy theo cấu trúc repository mới, bảo toàn mã ca gốc. Các thay đổi này là công việc cần thực hiện, không phải thay đổi đã áp dụng trên Google Drive.

## 7. Quy ước viết code kiểm thử

Mỗi test case tự động cần chứa mã test case trong tên `it()` hoặc `test()` để đối chiếu Excel, RTM và báo cáo thực thi. Sử dụng Arrange – Act – Assert; ưu tiên kiểm thử tham số hóa đối với các ca cùng logic. Đối với k6, Postman hoặc công cụ khác, ghi mã ca trong tên kịch bản, assertion hoặc bảng ánh xạ kết quả tương ứng.

Ví dụ minh họa trong `tests/unit/qst/qst002.spec.ts` (chỉ là khung quy ước, không phải test hoàn chỉnh hoặc nội dung ca đã được xác minh):

```typescript
describe('FR-QST-002 - Thêm và cập nhật câu hỏi', () => {
  describe('Thêm câu hỏi', () => {
    it.todo('UT-QST002-01 - Thêm câu hỏi hợp lệ');
    it.todo('UT-QST002-02 - Nội dung câu hỏi không hợp lệ');
  });

  describe('Cập nhật câu hỏi', () => {
    // Bổ sung các test case liên quan theo Excel và SRS.
  });
});
```

Không sử dụng hàm test rỗng làm bằng chứng ca đạt. Mỗi ca hoàn chỉnh phải chuẩn bị dữ liệu, gọi đối tượng cần kiểm thử và có assertion theo kết quả mong đợi. Các ca `todo` chưa được xem là đã thực thi.

### 7.1. Import mã nguồn từ repository cùng cấp

Ví dụ minh họa alias trong Unit Test:

```typescript
import { ExamService } from '@backend/exam/exam.service';
```

Cấu hình đồng bộ TypeScript, Jest, module resolution, decorator NestJS, thư viện phụ thuộc và Prisma Client giữa các repository. Đường dẫn và tên lớp cần đối chiếu mã nguồn thực tế trước khi implement; không sao chép mã nguồn FE/BE vào repo kiểm thử.

### 7.2. Lệnh chạy tập trung đề xuất

| Lệnh | Chức năng |
|---|---|
| `npm run test:unit` | Chạy Unit Test |
| `npm run test:integration` | Chạy Integration Test tự động |
| `npm run test:system` | Chạy System Test tự động |
| `npm run test:security` | Chạy Security Test tự động |
| `npm run test:performance` | Chạy Performance Test |
| `npm run test:regression` | Chạy bộ kiểm thử hồi quy |
| `npm run test:coverage` | Đo độ bao phủ mã nguồn |
| `npm run test:all` | Chạy các bộ kiểm thử tự động theo cấu hình đã thống nhất |
| `npm run report:allure` | Sinh báo cáo Allure từ kết quả Playwright |
| `npm run report:allure:open` | Mở báo cáo Allure HTML |

Các lệnh cần được định nghĩa trong `package.json` trước khi sử dụng. Các bài đo tải lớn nên chạy riêng trên môi trường kiểm thử được phép, không mặc định chạy đồng thời với các bộ chức năng.

## 8. Cấu hình kết nối FE/BE và môi trường kiểm thử

Ví dụ `.env.example` (cổng, tên database và thông tin kết nối là cấu hình đề xuất, cần đối chiếu với môi trường thực tế):

```dotenv
# Source code
FRONTEND_PATH=../itest_fe
BACKEND_PATH=../itest_backend
AI_FACE_PATH=../itest_ai

# Application
NODE_ENV=test
FRONTEND_URL=http://localhost:3000
BACKEND_URL=http://localhost:8080
API_BASE_URL=http://localhost:8080/api/v1

# Test database
DATABASE_URL=postgresql://itest:test@localhost:5433/itest_test

# Redis
REDIS_HOST=localhost
REDIS_PORT=6380

# Test accounts
TEST_ADMIN_USERNAME=
TEST_ADMIN_PASSWORD=
TEST_TEACHER_USERNAME=
TEST_TEACHER_PASSWORD=
TEST_STUDENT_USERNAME=
TEST_STUDENT_PASSWORD=
```

File `.env.test` chứa thông tin thực tế chỉ được lưu cục bộ hoặc cung cấp qua secret của CI, không commit lên GitHub. Dữ liệu kiểm thử phải độc lập với môi trường production.

### 8.1. Kiến trúc môi trường thực thi

Phương án đề xuất: FE, BE và AI Service chạy riêng; PostgreSQL Test và Redis Test chạy bằng Docker. Unit Test có thể chạy với Mock/Stub mà không cần khởi động toàn bộ hệ thống.

```mermaid
flowchart TD
    T[Repository itest_testing]
    T -->|Import mã nguồn và mock| U[Unit Test]
    T -->|UI qua HTTP| FE[Frontend - Next.js]
    T -->|API qua HTTP hoặc Supertest| BE[Backend - NestJS]
    FE --> BE
    BE --> AI[AI Service - chạy riêng hoặc Mock]
    subgraph Docker[Môi trường Docker kiểm thử]
        DB[PostgreSQL Test]
        R[Redis Test]
    end
    BE --> DB
    BE --> R
```

### 8.2. Quy trình khởi tạo repository

1. Tạo repository `itest_testing` trên GitHub và clone cùng cấp với FE/BE.
2. Ghi nhận commit FE/BE tương ứng trong `config/versions.json`; cấu hình checkout đúng commit khi chạy CI.
3. Cài đặt dependency của FE/BE và repo Testing, cấu hình Jest, Playwright, k6 và các công cụ theo kế hoạch.
4. Chuẩn bị database, Redis, dữ liệu seed, tài khoản test và Mock/Stub; kiểm tra kết nối và điều kiện môi trường.
5. Implement ca tự động theo file 02–06; thực hiện ca thủ công theo phân công.
6. Ánh xạ file 07 vào script ca gốc; tổ chức các bộ smoke, critical và full regression.
7. Cấu hình GitHub Projects, GitHub Issues và liên kết nhiệm vụ, lỗi với Pull Request.
8. Cấu hình GitHub Actions; tách job theo loại kiểm thử và điều kiện môi trường; tích hợp allure-playwright.
9. Xuất Allure Report, lưu artifact chuyên biệt, cập nhật Excel, kết quả thực tế, bằng chứng và RTM; kiểm thử lại trước khi đóng Issue.

## 9. Nguyên tắc quản lý và triển khai

- Không sao chép mã nguồn FE/BE vào repository Testing; sử dụng import từ repository cùng cấp khi kiểm thử đơn vị và kiểm thử tích hợp cần truy cập mã nguồn.
- Không tạo lại code riêng cho file 07; Regression Runner gọi các ca gốc đã được tự động hóa.
- Không tạo 723 file code độc lập; gom ca cùng FR và dùng kiểm thử tham số hóa khi phù hợp, nhưng vẫn truy vết được từng mã ca.
- Không sử dụng database production; script reset hoặc seed chỉ được phép tác động lên database kiểm thử đã xác nhận.
- Không commit `node_modules`, báo cáo phát sinh, coverage, token, mật khẩu, `playwright/.auth/`, `allure-results/`, `allure-report/` hoặc dữ liệu nhạy cảm; cấu hình `.gitignore` và lưu bằng chứng cần thiết ở nơi quản lý phù hợp.
- Google Drive là nguồn test case chính thức. Các file Excel trong `docs/test-cases/` chỉ là snapshot theo phiên bản, cần đồng bộ trước khi triển khai và không tự ý sửa mã ca.
- Ghi nhận commit FE/BE trong `config/versions.json` để đảm bảo khả năng tái hiện kết quả; không commit thông tin bí mật trong các file cấu hình.
- Trạng thái thực thi thống nhất: Chưa chạy, Đạt, Không đạt, Bị chặn. Kết quả thực tế để trống khi chưa chạy; khi thực thi, ghi hành vi quan sát được hoặc lý do bị chặn, kèm bằng chứng phù hợp.
- Chỉ khởi tạo thư mục và file cấu hình cần thiết trước, mở rộng theo từng bộ kiểm thử; tránh tạo nhiều file rỗng hoặc coi khung code là test đã hoàn thành.

**Giới hạn:** Các cấu trúc thư mục, cấu hình, tên file code, alias và lệnh thực thi ở mục 4–12 là đề xuất kiến trúc triển khai. Cần đối chiếu mã nguồn FE/BE, SRS, SAD, các file test case hiện hành và môi trường thực tế trước khi thực hiện. Chưa có xác nhận rằng các script, CI hoặc repository mới đã được tạo hoặc chạy thành công.


## 10. Quản lý tiến độ và lỗi với GitHub Projects, GitHub Issues

Căn cứ: `iTest Testing.docx`, mục 1.4.1.2–1.4.1.5. GitHub Issues quản lý vòng đời lỗi; GitHub Projects theo dõi nhiệm vụ, người phụ trách, trạng thái và mức độ ưu tiên; commit và Pull Request hỗ trợ truy vết bản sửa. Chỉ đóng lỗi sau khi kiểm thử lại xác nhận đã khắc phục.

### 10.1. GitHub Projects

Đề xuất tạo một Project dùng chung cho cả ba repository, tên `iTEST – Testing & QA`. Các trường và trạng thái dưới đây là phương án triển khai cụ thể, không phải tên trường bắt buộc đã được quy định trong tài liệu:

| Trường | Giá trị đề xuất |
|---|---|
| Status | Todo, In Progress, In Review, Retest, Done |
| Type | Testing Task, Bug |
| Assignee | Thành viên chịu trách nhiệm |
| Module | ACC, QST, EXM, SES, REG, ROM, ATT, MON, RES, NFR-SEC, NFR-PERF |
| Test Level | Unit, Integration, System, Security, Performance, Regression |
| Priority | Mức ưu tiên theo kế hoạch |
| Severity | Mức độ nghiêm trọng, chỉ áp dụng cho lỗi |
| Test Case ID | Mã ca hoặc nhóm ca liên quan |

Tạo nhiệm vụ theo phân hệ hoặc nhóm ca; không nhất thiết tạo 1.637 Issue cho từng test case. Excel trên Drive vẫn là danh sách ca và nơi ghi trạng thái thực thi. Trạng thái Project phản ánh tiến độ công việc, không thay thế trạng thái thực thi test case.

### 10.2. GitHub Issues và vòng đời lỗi

Khi ca kiểm thử không đạt, xác minh nguyên nhân và khả năng tái hiện trước khi tạo Issue. Lỗi FE/BE nên được ghi tại repository chịu trách nhiệm sửa hoặc tại repo Testing nếu chưa xác định được thành phần; liên kết Issue vào Project dùng chung. Lỗi script hoặc môi trường test cần phân biệt với lỗi sản phẩm.

Mẫu báo lỗi đề xuất (`.github/ISSUE_TEMPLATE/bug_report.yml`):

| Nội dung | Yêu cầu ghi nhận |
|---|---|
| Tiêu đề | `[BUG][QST] Mô tả ngắn lỗi` (ví dụ quy ước) |
| Mã test case / Requirement ID | Mã ca gốc, mã FR/NFR tương ứng |
| Môi trường | Phiên bản, commit FE/BE, trình duyệt và cấu hình liên quan |
| Tiền điều kiện, dữ liệu | Thông tin đủ tái hiện, đã loại bỏ dữ liệu nhạy cảm |
| Các bước tái hiện | Trình tự thao tác cụ thể |
| Kết quả mong đợi | Theo test case hoặc yêu cầu |
| Kết quả thực tế | Hành vi quan sát được |
| Severity / Priority | Mức độ nghiêm trọng / ưu tiên xử lý |
| Bằng chứng | Screenshot, log, trace, báo cáo hoặc URL workflow run có quyền truy cập phù hợp |

```mermaid
flowchart TD
    A[Phát hiện và xác minh lỗi] --> B[Tạo GitHub Issue và liên kết mã test case]
    B --> C[Đưa vào GitHub Projects và phân công]
    C --> D[Sửa lỗi và liên kết commit hoặc Pull Request]
    D --> E[Kiểm thử lại và hồi quy liên quan]
    E --> F{Đã khắc phục?}
    F -->|Có| G[Đóng Issue và cập nhật Excel, RTM]
    F -->|Chưa| C
```

Không tự động đóng lỗi chỉ vì Pull Request đã merge; người kiểm thử phải xác nhận kết quả kiểm thử lại. Đối với OWASP ZAP, xác minh cảnh báo trước khi ghi nhận thành lỗi bảo mật. Không đưa token, mật khẩu, dữ liệu cá nhân hoặc bằng chứng nhạy cảm lên Issue.

## 11. Tích hợp liên tục và báo cáo với GitHub Actions, Allure Report

Căn cứ: `iTest Testing.docx`, mục 1.4.5 và 2.7.6–2.7.8. GitHub Actions điều phối các công cụ tự động; Allure Report trực quan hóa kết quả Playwright thông qua `allure-playwright`. Báo cáo k6, Lighthouse CI và OWASP ZAP có định dạng riêng, được lưu dưới dạng artifact; không mặc định đưa tất cả vào Allure.

### 11.1. Tổ chức workflow

| Workflow đề xuất | Công cụ | Điều kiện chạy đề xuất | Kết quả lưu |
|---|---|---|---|
| `unit.yml` | Jest | Push/PR hoặc yêu cầu thủ công | Kết quả Jest, coverage |
| `integration.yml` | Jest, Supertest, Newman | Push/PR phù hợp hoặc yêu cầu thủ công | Kết quả API và log đã lọc |
| `system.yml` | Playwright | Thay đổi mã nguồn hoặc yêu cầu kiểm thử | allure-results, Allure HTML, trace/ảnh khi phù hợp |
| `security.yml` | OWASP ZAP, Supertest | Điều kiện được cấu hình trên môi trường được phép | Báo cáo quét và kết quả kiểm thử API |
| `performance.yml` | Grafana k6, Lighthouse CI | Theo lịch hoặc yêu cầu đánh giá; tải lớn chạy riêng | Báo cáo/chỉ số k6, báo cáo Lighthouse |
| `regression.yml` | Các công cụ tương ứng | Sau sửa lỗi, cập nhật chức năng hoặc theo yêu cầu | Kết quả hồi quy và artifact tương ứng |

Bảng là đề xuất tổ chức CI cho repo độc lập; điều kiện và tần suất thực tế cần thống nhất với nhóm. Các ca thủ công không được GitHub Actions thực thi tự động.

Repo `itest_testing` phải checkout đúng commit FE/BE vào các thư mục cùng cấp, cài dependency, chuẩn bị môi trường test, kiểm tra health và chạy suite. Vì ba repo độc lập, push/PR tại FE/BE không tự kích hoạt workflow của repo Testing; cần cấu hình cơ chế gọi workflow liên repo (ví dụ repository_dispatch với quyền tối thiểu phù hợp) hoặc chạy thủ công/lập lịch. Thông tin xác thực dùng GitHub Secrets. Lưu artifact kể cả khi test thất bại, nhưng không che giấu exit code của test.

### 11.2. Tích hợp Allure với Playwright

Cài adapter `allure-playwright` và CLI Allure tương thích với phiên bản được chọn; nếu dùng CLI Allure 2 thì chuẩn bị Java phù hợp. Ví dụ cấu hình reporter trong `config/playwright/playwright.config.ts` (đường dẫn tính theo thư mục chạy lệnh, cần kiểm tra khi implement):

```typescript
import { defineConfig } from '@playwright/test';

export default defineConfig({
  reporter: [
    ['list'],
    ['allure-playwright', { resultsDir: 'allure-results' }],
  ],
});
```

Luồng chạy đề xuất sau khi đã cài và cấu hình công cụ:

```bash
npx playwright test --config=config/playwright/playwright.config.ts
allure generate allure-results --clean -o allure-report
allure open allure-report
```

Cần cấu hình để tạo báo cáo dù test thất bại; không chạy lệnh xóa dữ liệu lịch sử nếu cần duy trì history. Dùng `allure-results/` cho dữ liệu thô theo từng lần chạy và `allure-report/` cho HTML. Lưu cả hai dưới dạng artifact trên GitHub Actions; có thể cấu hình lưu history theo phiên bản Allure được sử dụng. Không công bố báo cáo chứa dữ liệu nhạy cảm.

Mỗi ca Playwright cần truy vết bằng mã test case gốc và có nhãn phù hợp: phân hệ, chức năng, vai trò Admin/Teacher/Student, mức độ/loại kiểm thử và nhãn hồi quy. Báo cáo hỗ trợ phân tích trạng thái, thời gian, steps, thông báo lỗi, attachment và lịch sử nếu được cấu hình. Các trạng thái Allure (Passed, Failed, Broken, Skipped...) phải được xem xét trước khi đối chiếu với bốn trạng thái thực thi trong Excel; không tự coi mọi Broken/Skipped là lỗi sản phẩm.

```mermaid
flowchart TD
    A[Push, PR, lịch hoặc yêu cầu kiểm thử] --> B[GitHub Actions chuẩn bị môi trường]
    B --> C[Playwright]
    B --> D[Jest, Supertest, Newman]
    B --> E[k6, Lighthouse CI, OWASP ZAP]
    C --> F[allure-playwright ghi allure-results]
    F --> G[Allure Report HTML]
    G --> H[GitHub Actions Artifacts]
    D --> H
    E --> H
    H --> I[Phân tích kết quả, cập nhật Excel và RTM]
    I --> J[GitHub Issues và Projects nếu phát hiện lỗi]
```

## 12. Kiến trúc bổ sung cho Playwright

Căn cứ: `iTest Testing.docx`, mục 1.4.2.5 và 2.7.2–2.7.5. Tổ chức Page Object Model khi phù hợp, Custom Fixtures, phiên đăng nhập theo vai trò, kiểm thử API và giả lập Video/Webcam theo phạm vi đã thiết kế. Ví dụ thư mục ở mục 5 là đề xuất triển khai, không khẳng định các file đã tồn tại.

- Page Object Model: tập trung locator và thao tác giao diện trong `playwright/pages/`, giữ assertion nghiệp vụ trong test.
- Custom Fixtures: chuẩn bị dữ liệu, tài nguyên và tiền điều kiện trong `playwright/fixtures/`; cleanup sau test khi cần.
- Xác thực: thiết lập phiên theo vai trò Admin, Teacher, Student tại `playwright/auth/`; bảo vệ storage state, không commit vào Git.
- Kiểm thử API: sử dụng APIRequestContext của Playwright đối với các ca được lựa chọn phù hợp; giữ công cụ đã phân loại trong bộ testcase 02–06 nếu không có quyết định đổi công cụ.
- Video/Webcam: thiết kế dữ liệu giả lập cho ca phù hợp, không sử dụng dữ liệu sinh trắc học thật nếu không cần thiết.
- Báo cáo: liên kết mỗi test với mã ca gốc, thu thập bằng chứng và kết quả qua Allure, sử dụng GitHub Actions để tổ chức thực thi và GitHub Issues để quản lý lỗi xác minh được.

**Trạng thái triển khai:** Nội dung mục 10–12 là kế hoạch được bổ sung từ định hướng trong `iTest Testing.docx`. Tên Project, các trường, đường dẫn file, lệnh, cơ chế trigger liên repo và cấu hình minh họa là đề xuất của kế hoạch này; chưa tạo Project/Issues, chưa cấu hình workflow thật hoặc chạy Allure trên GitHub.
