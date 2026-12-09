# HƯỚNG DẪN TRIỂN KHAI KIỂM THỬ iTEST TỪ CON SỐ 0

> Runbook dành cho nhóm kiểm thử iTEST — từ khởi tạo repository riêng đến thực thi, quản lý lỗi và bàn giao báo cáo. Đây là tài liệu thao tác, bổ trợ cho `Ke_hoach_trien_khai_kiem_thu_iTEST.md` (13 mục), không thay thế kế hoạch hoặc SRS.
>
> **Trạng thái ban đầu:** chưa khởi tạo hệ thống kiểm thử. Các đoạn cấu hình bên dưới là mẫu triển khai đề xuất, chưa được chạy xác nhận với mã nguồn iTEST. Không xem test mẫu kiểm tra công cụ là ca nghiệp vụ đã hoàn thành.

## Mục lục tổng thể

| Giai đoạn | Nội dung | Đầu ra cần đạt |
|---|---|---|
| [00](#step-00) | Đọc kế hoạch, thống nhất phạm vi và công cụ | Danh sách việc, quyền truy cập, baseline |
| [01](#step-01) | Cài đặt công cụ nền tảng | Git, Node, Docker và terminal hoạt động |
| [02](#step-02) | Tạo repository và workspace | Repo `itest_testing` cùng cấp FE/BE |
| [03](#step-03) | GitHub Projects, Issues, Pull Request | Board, nhãn, mẫu lỗi và phân công |
| [04](#step-04) | Cài dependency, khởi tạo cấu trúc | npm scripts, TypeScript, thư mục |
| [05](#step-05) | Môi trường FE/BE/AI, PostgreSQL, Redis | Môi trường test độc lập và dữ liệu seed |
| [06](#step-06) | Chuẩn bị Git, test data và truy vết | Commit FE/BE, test case, RTM, fixtures |
| [07](#step-07) | Unit Testing – Jest/ts-jest | Smoke runner, sau đó test Service/Guard/DTO |
| [08](#step-08) | Integration – Supertest/Postman/Newman | Kiểm thử API và tích hợp |
| [09](#step-09) | System – Chrome/Playwright | Kiểm thử thủ công và E2E |
| [10](#step-10) | Security – Supertest/Postman/Burp/ZAP | Kết quả kiểm thử bảo mật đã xác minh |
| [11](#step-11) | Performance – k6/Lighthouse CI | Kịch bản đo, dữ liệu và báo cáo |
| [12](#step-12) | Automation & Regression – file 07 | Bộ ca hồi quy dùng lại code gốc |
| [13](#step-13) | Allure và báo cáo công cụ | Báo cáo HTML, log, trace, evidence |
| [14](#step-14) | GitHub Actions | Pipeline nền tảng và artifact |
| [15](#step-15) | Quy trình làm việc, lỗi, retest, RTM | Kết quả có thể truy vết |
| [16](#step-16) | Tổng hợp Chương 3 và bàn giao | Báo cáo, thống kê và rủi ro |
| [17](#step-17) | Danh sách câu lệnh chạy | Bảng tra cứu nhanh |
| [18](#step-18) | Xử lý lỗi thường gặp | Hướng khắc phục |
| [19](#step-19) | Checklist tổng thể và thứ tự ưu tiên | Xác nhận từng mốc hoàn thành |

<a id="step-00"></a>
## 00. Chuẩn bị trước khi bắt đầu

### 00.1. Tài liệu và nguồn chính thức

- `iTest Testing.docx`: mục 1.4.1 (Git, GitHub Projects/Issues), 1.4.2 (Playwright), 1.4.3 (Lighthouse CI), 1.4.4 (OWASP ZAP), 1.4.5 (GitHub Actions và Allure), mục 2.5–2.7 về thiết kế kiểm thử. Allure sử dụng adapter `allure-playwright`; k6, Lighthouse và ZAP xuất báo cáo riêng.
- `ke_hoach_itest.docx`, SRS, SAD và file kế hoạch Markdown 13 mục: căn cứ về phạm vi, công cụ, thiết kế và quy trình.
- [Thư mục Test case chính thức trên Drive](https://drive.google.com/drive/folders/19hxPLFDNAmpuoNqAI14SEdKAk6PqecwF): file 00–08. Không tự đổi mã ca hoặc kết quả mong đợi khi viết code.
- [Frontend](https://github.com/henruysun2511/itest), [Backend](https://github.com/henruysun2511/itest_backend). Repo AI: dùng URL thật do nhóm xác nhận.

| File | Dự kiến tổng | Tự động | Thủ công | Công cụ chính |
|---|---:|---:|---:|---|
| 02 Unit | 371 | 371 | 0 | Jest, ts-jest, Mock/Stub |
| 03 Integration | 245 | 229 | 16 | Jest, Supertest, Postman, Newman |
| 04 System | 760 | 44 | 716 | Chrome, Playwright |
| 05 Security | 233 | 51 | 182 | Jest/Supertest, Postman, Burp Suite, ZAP |
| 06 Performance | 28 | 28 | 0 | k6, Lighthouse CI |
| Tổng | 1.637 | 723 | 914 | |
| 07 Automation | 257 tham chiếu | Không cộng thêm | | Tái sử dụng ca gốc |

Các số trên lấy từ kế hoạch đã thống nhất, chưa phải số ca thực thi hoặc code đã hoàn thành. File 07 tham chiếu ca gốc; không cộng trùng. Thống kê lại từ bản Drive mới nhất trước mỗi đợt kiểm thử.

### 00.2. Quy ước thực hiện

- Các lệnh trong tài liệu dùng **PowerShell** trên Windows. Lệnh `npm`/`npx`, `git` và `docker` cũng dùng được trên nhiều hệ điều hành; các lệnh PowerShell cần đổi cú pháp nếu dùng Bash.
- Dùng VS Code, mở terminal tại thư mục được ghi trước mỗi nhóm lệnh. Không dán nguyên cả tài liệu để chạy một lần.
- Thay `YOUR_GITHUB_OWNER`, đường dẫn workspace, cổng, endpoint, tên script bằng giá trị thật. URL/port ví dụ không phải thông tin đã xác minh từ repository.
- Cài version Node và package theo `engines`, lockfile FE/BE; các lệnh cài dưới đây là baseline đề xuất. Không nâng cấp hàng loạt dependency ứng dụng để phục vụ test.
- Kiểm thử bảo mật, tải chỉ trên môi trường riêng được nhóm cho phép. Không sử dụng tài khoản, dữ liệu sinh viên, database production hoặc dịch vụ AI thật ngoài phạm vi được phê duyệt.
- Mỗi giai đoạn chỉ chuyển tiếp khi đáp ứng checklist đầu ra; nếu thất bại, lưu log và xử lý nguyên nhân trước.

<a id="step-01"></a>
## 01. Cài đặt công cụ nền tảng

### 01.1. Cài phần mềm

Cài Git for Windows, VS Code, Node.js (LTS tương thích với FE/BE), Docker Desktop (WSL 2 nếu máy hỗ trợ), Chrome, Postman, Burp Suite Community theo phạm vi và k6. Java dùng cho Allure CLI 2.x (và ZAP Desktop nếu cài bản yêu cầu Java). ZAP cũng có thể chạy bằng Docker.

Trang tải chính thức: [Git](https://git-scm.com/downloads), [VS Code](https://code.visualstudio.com/), [Node.js](https://nodejs.org/), [Docker](https://www.docker.com/products/docker-desktop/), [Postman](https://www.postman.com/downloads/), [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/), [ZAP](https://www.zaproxy.org/download/), [Burp Suite](https://portswigger.net/burp/communitydownload).

Nếu dùng Windows Package Manager, xem gói trước khi cài (ID/version phụ thuộc máy):

```powershell
winget --version
winget search Git.Git
winget search OpenJS.NodeJS.LTS
winget search Docker.DockerDesktop
winget search k6
```

Cài đúng phiên bản Node được nhóm chọn bằng installer hoặc trình quản lý version. Khởi động Docker Desktop, mở terminal mới.

### 01.2. Kiểm tra phiên bản và Git identity

```powershell
git --version
node --version
npm --version
docker version
docker compose version
java -version
k6 version

git config --global user.name "TEN_THANH_VIEN"
git config --global user.email "EMAIL_GITHUB_CUA_BAN"
git config --global --list
```

Các công cụ bổ sung chưa cài có thể báo không tìm thấy; cài trước giai đoạn cần dùng. Nếu PowerShell chặn `npm.ps1`, chạy `npm.cmd`/`npx.cmd` hoặc dùng terminal CMD; không tắt chính sách bảo mật toàn hệ thống.

**Đạt mốc:** Git, Node/npm và Docker sẵn sàng; ghi version vào biên bản môi trường. Không cần cài tất cả công cụ trên mọi máy nếu thành viên không phụ trách loại test tương ứng.

<a id="step-02"></a>
## 02. Khởi tạo repository riêng

### 02.1. Tạo trên GitHub

1. Đăng nhập tài khoản có quyền tạo repo. Vào [github.com/new](https://github.com/new).
2. Chọn owner của nhóm, tên `itest_testing`, description `Automated testing and quality assurance for iTEST`, Private (đề xuất), Add README, `.gitignore` Node.
3. Create repository. Trong Settings → Collaborators/Manage access, mời thành viên với quyền phù hợp. Bật Issues trong Settings → General nếu chưa bật.
4. Khuyến nghị bảo vệ `main` bằng ruleset/branch protection và yêu cầu review PR nếu gói/quyền repo cho phép. Chỉ yêu cầu status check sau khi workflow thực sự tồn tại.

### 02.2. Tạo workspace và clone

Nếu FE/BE đã clone, mở thư mục cha hiện tại thay vì clone lại. Ví dụ tạo mới:

```powershell
New-Item -ItemType Directory -Force C:\work\iTEST | Out-Null
Set-Location C:\work\iTEST
git clone https://github.com/henruysun2511/itest.git itest_fe
git clone https://github.com/henruysun2511/itest_backend.git itest_backend
# Clone AI Face Service theo URL đã thống nhất trong DEVELOPER_SETUP.md, đích itest_ai.
$Owner = 'YOUR_GITHUB_OWNER'  # sửa thành owner đã tạo repo
git clone "https://github.com/$Owner/itest_testing.git"
Get-ChildItem -Directory
Set-Location .\itest_testing
git remote -v
git status
```

```text
iTEST/
├── itest_fe/              # FE
├── itest_backend/              # BE
├── itest_testing/         # Testing
└── itest_ai/              # AI Face Service
```

Không khởi tạo Git ở thư mục cha, không copy source FE/BE vào repo Testing. Repo FE/BE vẫn quản lý riêng. Nếu private, đăng nhập qua Git Credential Manager hoặc SSH đã cấu hình, không ghi PAT vào URL.

**Đạt mốc:** `git remote -v` đúng repo; thư mục FE/BE/Testing cùng cấp, thành viên clone được.

<a id="step-03"></a>
## 03. GitHub Projects, Issues và Pull Request

### 03.1. Tạo bảng tiến độ

Trên profile hoặc organization sở hữu dự án: Projects → New project → Board → đặt tên `iTEST - Testing`. Thêm repository Testing và các issue từ FE/BE (quyền truy cập phù hợp). Nếu giao diện thay đổi, tìm phần Fields/Views trong project.

| Field đề xuất | Kiểu | Giá trị |
|---|---|---|
| Status | Single select | Todo, In Progress, In Review, Retest, Done |
| Priority | Single select | Cao, Trung bình, Thấp (đối chiếu Excel) |
| Test Level | Single select | Unit, Integration, System, Security, Performance, Regression |
| Module | Single select | ACC, QST, EXM, SES, REG, ROM, ATT, MON, RES, NFR-SEC, NFR-PERF |
| Assignees | Trường có sẵn | Thành viên phụ trách |
| Test Case IDs | Text | Mã ca hoặc nhóm mã, kèm liên kết Drive |
| Iteration / Due date | Nếu cần | Theo lịch nhóm |

Tạo view Board theo Status và view Table lọc theo Module, Assignee, Test Level. Tạo Issue nhiệm vụ theo nhóm FR/ca, tránh tạo 1.637 issue một cách máy móc. Example title `[QST][Unit] Implement nhóm FR-QST-xxx` (thay mã thật). Trong body ghi phạm vi ID, link Excel, công cụ, điều kiện hoàn thành. Chọn Projects, Assignee, Priority, Status=Todo.

### 03.2. Labels và mẫu báo lỗi

Repo → Issues → Labels → New label: `type:bug`, `type:test-task`, `type:environment`, `severity:critical`, `severity:major`, `severity:minor`, `module:qst`, `module:exm` (mở rộng theo phân hệ). Milestone tạo theo đợt kiểm thử thực tế, không tự đặt deadline.

Tạo `.github/ISSUE_TEMPLATE/bug_report.yml`:

```yaml
name: Bug report
description: Ghi nhận lỗi iTEST đã xác minh
title: "[BUG] "
labels: ["type:bug"]
body:
  - type: input
    id: test-case
    attributes:
      label: Test Case ID / Requirement ID
    validations:
      required: true
  - type: textarea
    id: environment
    attributes:
      label: Môi trường, commit FE/BE, dữ liệu test
    validations:
      required: true
  - type: textarea
    id: steps
    attributes:
      label: Các bước tái hiện
    validations:
      required: true
  - type: textarea
    id: expected
    attributes:
      label: Kết quả mong đợi
    validations:
      required: true
  - type: textarea
    id: actual
    attributes:
      label: Kết quả thực tế
    validations:
      required: true
  - type: textarea
    id: evidence
    attributes:
      label: Bằng chứng đã loại bỏ thông tin nhạy cảm, link lần chạy
```

Tạo `.github/pull_request_template.md` với các trường: mục đích, mã test case/Issue, cách chạy, kết quả, ảnh hưởng, checklist không commit secret. Mẫu lỗi đặt ở repo chịu trách nhiệm khi có quyền; issue lỗi FE/BE ưu tiên tạo ở FE/BE và đưa vào cùng Project.

**Đạt mốc:** board có các trạng thái, một nhiệm vụ mẫu được phân công, mẫu Issue/PR được commit và hiển thị. Không tạo lỗi giả để lấy số liệu.

<a id="step-04"></a>
## 04. Cấu trúc thư mục, npm và TypeScript

Chạy từ `itest_testing`. Nếu đã có package.json, không `npm init -y` lại; kiểm tra trước.

```powershell
Set-Location C:\work\iTEST\itest_testing
if (-not (Test-Path package.json)) { npm init -y }
npm pkg set 'name=itest-testing'
npm pkg set 'private=true' --json
$dirs = @('.github/workflows','.github/ISSUE_TEMPLATE','config/jest','config/playwright','config/lighthouse','config/allure','docs/test-cases','tests/bootstrap','tests/unit','tests/integration','tests/system','tests/security','tests/security/zap','tests/performance/k6','tests/performance/lighthouse','tests/regression','playwright/pages','playwright/fixtures','playwright/.auth','fixtures','mocks','helpers','scripts','infrastructure','postman/collections','postman/environments','reports')
$dirs | ForEach-Object { New-Item -ItemType Directory -Force $_ | Out-Null }
```

Tạo thư mục phân hệ khi có ca triển khai (ví dụ `tests/unit/qst`, `tests/integration/exm`). Git không lưu thư mục trống; dùng README hoặc `.gitkeep` khi thực sự cần. Copy file kế hoạch 13 mục thành `docs/TEST_PLAN.md`, file này thành `docs/IMPLEMENTATION_GUIDE.md`. Excel 00–08 chỉ là snapshot nếu được nhóm cho phép đưa vào repo private, Google Drive vẫn là nguồn chính thức.

### 04.1. Cài dependency theo giai đoạn

Ví dụ chọn Jest 29 + ts-jest 29 và TypeScript 5 để đồng bộ cặp major. Kiểm tra tương thích Node/FE/BE trước; nếu nhóm chọn major khác, cài Jest và ts-jest tương thích cùng nhau. Các package chưa có pin tuyệt đối sẽ được khóa bởi `package-lock.json` sau lần cài. Không dùng lệnh nâng cấp tự động mà chưa review.

```powershell
npm install -D typescript@5 ts-node @types/node jest@29 ts-jest@29 @types/jest@29
npm install -D supertest @types/supertest dotenv newman
npm install -D @playwright/test allure-playwright allure-commandline@2
npm install -D @lhci/cli
npx playwright install chromium
npm ls --depth=0
```

k6 là CLI riêng, không phải npm package. Chrome/Burp/Postman/ZAP Desktop cài theo bước 01. Trên máy khác hoặc CI dùng `npm ci` (lockfile phải commit).

### 04.2. Tạo `tsconfig.json` (mẫu CommonJS cho test runner)

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "CommonJS",
    "moduleResolution": "Node",
    "esModuleInterop": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "strict": true,
    "skipLibCheck": true,
    "types": ["node", "jest"]
  },
  "include": ["tests/**/*.ts", "helpers/**/*.ts", "mocks/**/*.ts", "scripts/**/*.ts", "playwright/**/*.ts", "config/**/*.ts"],
  "exclude": ["node_modules", "reports", "coverage"]
}
```

Không đặt `type: module` cho mẫu này. Nếu FE dùng ESM/JSX, tạo config transform/TS riêng cho FE Unit thay vì ép config Backend áp dụng cho FE. Xem bước 07.

### 04.3. `.gitignore` (thêm vào file hiện có)

```gitignore
node_modules/
dist/
.env
.env.*
!.env.example
coverage/
reports/
test-results/
playwright-report/
allure-results/
allure-report/
.lighthouseci/
playwright/.auth/
*.log
```

Không commit secrets, storage state, access token, cookie, fixture chứa thông tin cá nhân. Commit lockfile và config mẫu. File Postman environment phải để trống credential trước khi commit.

### 04.4. Commit nền tảng

```powershell
git status --short
git add .
git diff --cached --stat
git diff --cached --check
git commit -m "chore: initialize iTEST testing workspace"
git push origin main
```

Kiểm tra `git diff --cached` trước commit để chắc chắn không có mật khẩu. Nếu quy tắc main đã bật, tạo nhánh và PR thay vì push trực tiếp.

**Đạt mốc:** `npm ls --depth=0` không báo dependency lỗi; lockfile và tài liệu đã có; repo clone mới chạy `npm ci` được.

<a id="step-05"></a>
## 05. Thiết lập môi trường test độc lập

Phương án đã thống nhất: FE, BE, AI chạy riêng; PostgreSQL và Redis chạy bằng Docker. Mọi ca liên quan dữ liệu phải dùng database test, không dùng database dev chung hoặc production. Unit với mock không cần bật toàn bộ dịch vụ.

### 05.1. Xác minh cấu hình thực tế trước khi chạy

```powershell
# Tại itest_testing
Get-Content ..\itest_fe\package.json
Get-Content ..\itest_backend\package.json
Get-ChildItem ..\itest_backend -Force -Filter '.env*' | Select-Object Name
Get-ChildItem ..\itest_fe -Force -Filter '.env*' | Select-Object Name
Get-ChildItem ..\itest_backend -Recurse -Filter schema.prisma | Select-Object -First 5 FullName
```

Đọc README, `.env.example`, schema/migration, Docker Compose gốc, script start/seed và yêu cầu AI. Không in `.env` thật vào log. Ghi lại Node version, package manager, PostgreSQL/Redis major, FE URL, BE URL/API prefix, health endpoint (nếu có), biến kết nối AI, DB và Redis. Nếu npm không phải package manager của repo ứng dụng thì dùng đúng lockfile tương ứng.

### 05.2. Tạo file `.env.example` cho repo Testing

Các cổng là ví dụ, sửa sau khi đối chiếu. `POSTGRES_PASSWORD` phải được đặt cục bộ; file mẫu không chứa bí mật.

```dotenv
FRONTEND_PATH=../itest_fe
BACKEND_PATH=../itest_backend
NODE_ENV=test
FRONTEND_URL=http://localhost:3000
BACKEND_URL=http://localhost:8080
API_BASE_URL=http://localhost:8080/api/v1
# URL GET chỉ đọc đã xác minh dùng cho smoke; chưa có thì để trống
SMOKE_API_URL=
LIGHTHOUSE_URL=http://localhost:3000
POSTGRES_PASSWORD=
DATABASE_URL=
REDIS_HOST=localhost
REDIS_PORT=6380
TEST_ADMIN_USERNAME=
TEST_ADMIN_PASSWORD=
TEST_TEACHER_USERNAME=
TEST_TEACHER_PASSWORD=
TEST_STUDENT_USERNAME=
TEST_STUDENT_PASSWORD=
```

```powershell
Copy-Item .env.example .env.test
code .env.test
```

Điền mật khẩu test riêng và URL thật; ví dụ dạng `postgresql://itest:<password-encoded>@localhost:5433/itest_test` (URL-encode ký tự đặc biệt). Không dán mật khẩu vào commit hoặc Issue. `.env.test` của Testing không tự động được FE/BE đọc; cấu hình riêng mỗi ứng dụng theo README.

### 05.3. Docker Compose cho PostgreSQL/Redis

Tạo `infrastructure/docker-compose.test.yml`. Tag `postgres:16` và `redis:7` là mẫu; thay bằng phiên bản tương thích với backend trước khi chạy. Chỉ bind loopback để tránh công khai cổng.

```yaml
services:
  postgres-test:
    image: postgres:16
    environment:
      POSTGRES_USER: itest
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?set POSTGRES_PASSWORD in .env.test}
      POSTGRES_DB: itest_test
    ports:
      - "127.0.0.1:5433:5432"
    volumes:
      - pg-test:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U itest -d itest_test"]
      interval: 5s
      timeout: 3s
      retries: 12
  redis-test:
    image: redis:7
    ports:
      - "127.0.0.1:6380:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 12
volumes:
  pg-test:
```

Tại Testing:

```powershell
docker compose -p itest-test --env-file .env.test -f infrastructure/docker-compose.test.yml up -d
docker compose -p itest-test --env-file .env.test -f infrastructure/docker-compose.test.yml ps
docker compose -p itest-test --env-file .env.test -f infrastructure/docker-compose.test.yml exec postgres-test pg_isready -U itest -d itest_test
docker compose -p itest-test --env-file .env.test -f infrastructure/docker-compose.test.yml exec redis-test redis-cli ping
Test-NetConnection localhost -Port 5433
Test-NetConnection localhost -Port 6380
```

Kỳ vọng PostgreSQL accepting connections, Redis `PONG`, cổng kết nối được. Dừng khi kết thúc (giữ dữ liệu):

```powershell
docker compose -p itest-test --env-file .env.test -f infrastructure/docker-compose.test.yml down
```

Không thêm `-v` trừ khi đã xác nhận đúng project test và chủ động muốn xóa toàn bộ dữ liệu test. Không reset bất kỳ database nào nếu chưa xác minh host/DB name.

### 05.4. Cài và chạy Backend

Mở terminal BE riêng. Thiết lập biến theo đúng config BE; không copy nguyên `.env.test` nếu tên biến khác. Kiểm tra database là `itest_test` và port test trước migration/seed.

```powershell
Set-Location C:\work\iTEST\itest_backend
node --version
npm ci
npm run
# Nếu dùng Prisma và repo yêu cầu, sau khi cấu hình DB test:
npx prisma validate
npx prisma generate
# Chỉ chạy migrate deploy khi schema/migration đúng và DB là TEST:
npx prisma migrate deploy
# Chạy đúng script seed được xác nhận từ package.json/README
# Ví dụ nếu tồn tại: npm run seed
# Chạy đúng script start được xác nhận từ package.json
# Ví dụ nếu tồn tại: npm run start:dev
```

Các dòng comment là điểm cần xác nhận, không phải lệnh đã biết tồn tại. Với repo không dùng Prisma hoặc không có migration, làm theo tài liệu repo. Không dùng `prisma migrate reset` mặc định. Tạo tài khoản Admin/Teacher/Student test, dữ liệu QST/EXM và các dữ liệu phụ thuộc theo tiền điều kiện Excel. Nếu sử dụng AI thật, chỉ tài khoản/dịch vụ test được phép; mock phải phù hợp mục tiêu ca.

### 05.5. Chạy AI và Frontend

Mở terminal AI: đọc README/package/requirements; xác nhận runtime, model, URL và lệnh chạy. Không giả định AI dùng Python hay Node. Khi ca yêu cầu tích hợp thật, không thay bằng mock và ghi Pass; mock chỉ cho ca phù hợp thiết kế.

Mở terminal FE:

```powershell
Set-Location C:\work\iTEST\itest
npm ci
npm run
# Thiết lập biến API base URL theo README của FE
# Ví dụ nếu package.json có script dev: npm run dev
```

Nếu kiểm thử hiệu năng, dùng build/start tương ứng môi trường mục tiêu; không lấy chỉ số dev server làm kết luận production.

### 05.6. Kiểm tra hệ thống trước khi test

Tại Testing, thay URL theo kết quả xác minh:

```powershell
Test-NetConnection localhost -Port 3000
Test-NetConnection localhost -Port 8080
Invoke-WebRequest -Uri 'http://localhost:3000' -UseBasicParsing | Select-Object StatusCode
# Chỉ dùng endpoint GET thực sự tồn tại; thay URL mẫu bên dưới
# Invoke-RestMethod -Uri 'http://localhost:8080/HEALTH_ENDPOINT'
```

Mở FE trên Chrome, kiểm tra Network, đăng nhập bằng tài khoản test, kiểm tra backend kết nối đúng DB/Redis và AI khi cần. Tạo `docs/ENVIRONMENT_SETUP.md` ghi thông số không bí mật, lệnh thật, version, người kiểm tra và ngày.

**Đạt mốc:** các dịch vụ cần thiết sẵn sàng, seed đúng, tài khoản test hoạt động; nếu chưa, ca phụ thuộc ghi Bị chặn khi thực hiện. Không tự đánh dấu Đạt khi mới ping được cổng.

<a id="step-06"></a>
## 06. Chuẩn bị test data và quản lý phiên bản

### 06.1. Ghi commit FE/BE

```powershell
Set-Location C:\work\iTEST\itest_testing
$versions = [ordered]@{
  frontend = (git -C ../itest_fe rev-parse HEAD).Trim()
  backend = (git -C ../itest_backend rev-parse HEAD).Trim()
  node = (node --version).Trim()
  recordedAt = (Get-Date).ToUniversalTime().ToString('o')
}
$versions | ConvertTo-Json | Set-Content -Encoding utf8 config/versions.json
git -C ../itest_fe status --short
git -C ../itest_backend status --short
Get-Content config/versions.json
```

Nếu FE/BE có thay đổi chưa commit, không coi SHA một mình là đủ để tái hiện; commit hoặc ghi rõ diff. CI phải checkout đúng SHA đã phê duyệt; không mặc định latest main. Ghi thêm AI SHA/tag khi xác nhận repo.

### 06.2. Chuẩn bị dữ liệu và phân công

1. Rà file 00/01, mã FR/NFR; mở 02–06 và kiểm tra ID, tiền điều kiện, dữ liệu, bước, expected, phương thức/công cụ. Mã file 07 trỏ ca gốc; kiểm tra RTM 08.
2. Tạo fixture JSON/CSV/file không chứa dữ liệu thật; dùng factory tạo dữ liệu khác nhau theo mỗi lần chạy, prefix run ID. Cleanup chỉ đối tượng do test tạo; không xóa toàn bộ dữ liệu dùng chung.
3. Phân nhóm công việc theo FR và loại test, ưu tiên ACC để xác minh xác thực, sau đó QST/EXM và các luồng liên quan. Không thay đổi thứ tự nghiệp vụ nếu SRS quy định khác.
4. Cập nhật GitHub Projects; một task có danh sách ID cụ thể và phạm vi review. Tạo `docs/TRACEABILITY.md` hoặc CSV ánh xạ ID → đường dẫn code → tên test → run ID → Issue. Excel vẫn là nguồn chính thức.

**Đạt mốc:** fixture đủ cho ca đầu tiên, version ghi nhận, nhiệm vụ có người phụ trách và ID; không có dữ liệu nhạy cảm trong Git.

<a id="step-07"></a>
## 07. Unit Testing (file 02) – Jest và ts-jest

### 07.1. Tạo cấu hình runner

Tạo `config/jest/jest.base.cjs`:

```javascript
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
require('dotenv').config({ path: path.join(root, '.env.test') });
module.exports = {
  rootDir: root,
  testEnvironment: 'node',
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: path.join(root, 'tsconfig.json') }],
  },
  clearMocks: true,
  restoreMocks: true,
  moduleNameMapper: {
    '^@backend/(.*)$': '<rootDir>/../itest_backend/src/$1',
    '^@frontend/(.*)$': '<rootDir>/../itest_fe/src/$1',
  },
};
```

Tạo `config/jest/jest.unit.cjs`:

```javascript
const base = require('./jest.base.cjs');
module.exports = {
  ...base,
  displayName: 'unit',
  testMatch: ['<rootDir>/tests/unit/**/*.spec.ts'],
  coverageDirectory: '<rootDir>/coverage/unit',
  coverageReporters: ['text', 'html', 'json-summary'],
};
```

Tạo `config/jest/jest.bootstrap.cjs` (chỉ kiểm tra runner, không tính vào test case nghiệp vụ):

```javascript
const base = require('./jest.base.cjs');
module.exports = {
  ...base,
  displayName: 'bootstrap',
  testMatch: ['<rootDir>/tests/bootstrap/**/*.spec.ts'],
};
```

Tạo `tests/bootstrap/runner.spec.ts`:

```typescript
it('BOOTSTRAP - Jest thực thi TypeScript và assertion', () => {
  const add = (a: number, b: number): number => a + b;
  expect(add(2, 3)).toBe(5);
});
```

Cấu hình lệnh và chạy:

```powershell
npm pkg set 'scripts.test:bootstrap=jest --config config/jest/jest.bootstrap.cjs'
npm pkg set 'scripts.test:unit=jest --config config/jest/jest.unit.cjs'
npm pkg set 'scripts.test:coverage=jest --config config/jest/jest.unit.cjs --coverage'
npm run test:bootstrap
```

Kỳ vọng một ca bootstrap Pass. Ca này chỉ chứng minh Jest chạy được, không chứng minh nghiệp vụ iTEST đạt. `test:unit` chưa có test nghiệp vụ sẽ báo không tìm thấy test; không thêm `--passWithNoTests` để che vấn đề.

### 07.2. Import source từ repository cùng cấp

Kiểm tra source và cấu hình thật trước khi viết test:

```powershell
Get-ChildItem ..\itest_backend\src -Directory
Get-ChildItem ..\itest_fe\src -Directory
Get-Content ..\itest_backend\tsconfig.json
Get-Content ..\itest_fe\tsconfig.json
Get-ChildItem ..\itest_backend\src -Recurse -Filter '*service.ts' | Select-Object -First 20 FullName
```

Alias Jest ở trên chỉ là ví dụ. Để TypeScript hiểu alias tương ứng, thêm `baseUrl: "."` và `paths` vào `compilerOptions` của `tsconfig.json`:

```json
{
  "baseUrl": ".",
  "paths": {
    "@backend/*": ["../itest_backend/src/*"],
    "@frontend/*": ["../itest_fe/src/*"]
  }
}
```

Đây là đoạn ghép vào `compilerOptions`, không thay nguyên file. Kiểm tra alias nội bộ của từng repo (ví dụ `src/*`, `@/*`), ESM/CJS, decorators, Prisma Client, NestJS DI và dependency trùng phiên bản. Cài dependency FE/BE tại chính repo đó. Nếu test import NestJS, `@nestjs/testing`, `reflect-metadata` và các Nest packages cần cùng phiên bản tương thích với BE; xác minh `package.json` trước khi cài tại Testing.

**Nếu FE và BE có alias trùng nghĩa:** tạo hai Jest project/config riêng cho FE/BE, không map cùng một alias tới hai repo. Với FE React/Next.js, có thể cần JSX transform, `jest-environment-jsdom`, Testing Library hoặc `next/jest` theo cấu hình FE; không cài khi file 02 không có ca FE cần chúng. Nếu import xuyên repo gây lỗi module identity/Prisma, phương án dự phòng là chạy runner với cwd/config của ứng dụng và giữ spec ở repo Testing, hoặc thống nhất cơ chế workspace với nhóm; cần kiểm chứng trước khi mở rộng 371 ca. Không sao chép source để lách lỗi.

### 07.3. Implement ca nghiệp vụ thực sự

1. Chọn một mã UT có mục tiêu rõ, tra Test Condition và FR trong Drive.
2. Xác định file/lớp/hàm thật trong BE/FE, các dependency và nhánh lỗi.
3. Tạo `tests/unit/<module>/<fr>.spec.ts`, giữ đúng mã UT trong `it()`.
4. Arrange: fixture và mock đúng hành vi. Act: gọi hàm thật. Assert: kết quả, ngoại lệ và tương tác mock theo expected; không mock chính hàm cần test.
5. Test ca hợp lệ và ca biên/lỗi; dùng `it.each` khi cùng logic nhưng mỗi dòng dữ liệu phải giữ ID riêng. Cleanup mock giữa ca.
6. Review rồi chạy riêng file, cả phân hệ, cuối cùng cả suite.

Khung minh họa (chưa implement, phải thay mã thật và thêm assertion):

```typescript
describe('FR-QST-xxx', () => {
  it.todo('UT-QSTxxx-01 - Thay bằng tên ca thật trong file 02');
});
```

`todo`, `skip`, test rỗng không tính là đã hoàn thành. Sau khi có file code nghiệp vụ thật:

```powershell
npm run test:unit -- --runInBand
npm run test:unit -- --testPathPattern=qst
npm run test:unit -- -t 'UT-QSTxxx-01' # thay ID thật
npm run test:coverage
```

Để lưu JSON kết quả:

```powershell
New-Item -ItemType Directory -Force reports/unit | Out-Null
npm run test:unit -- --json --outputFile=reports/unit/jest-results.json
```

Coverage chỉ đáng tin khi cấu hình `collectCoverageFrom` đúng phạm vi source FE/BE cần đo và không bỏ sót file chưa được import. Xác minh danh sách file trong report; không tự đặt ngưỡng % nếu kế hoạch chưa phê duyệt.

**Đạt mốc:** một ca nghiệp vụ thật chạy ổn định, assertion theo Excel, có ID và evidence; sau đó triển khai theo nhóm FR, không viết 371 file rời nếu có thể gom theo FR.

<a id="step-08"></a>
## 08. Integration Testing (file 03) – Supertest, Postman, Newman

### 08.1. Chọn cách thực hiện

- HTTP black-box: Supertest gửi request tới BE đang chạy, tiện cho repo Testing độc lập; phải kiểm tra thành phần tích hợp thật bằng response, dữ liệu DB hoặc bằng chứng phù hợp.
- In-process: khởi tạo NestJS app bằng `@nestjs/testing`, `app.init()` và `request(app.getHttpServer())`; dùng khi cần kiểm soát module/DI. Đọc bootstrap thật để áp dụng global prefix, pipe, filter, guard, cookie và cấu hình như app thật; `app.close()` sau test.
- Postman: ca API thủ công theo file 03; Newman khi collection có assertions và được chọn chạy tự động.

Nếu ca yêu cầu DB/Redis thật, không dùng mock thay thế rồi đánh dấu Pass. Không kiểm tra mỗi status HTTP nếu expected còn có schema, token, dữ liệu lưu hoặc tác động phụ.

### 08.2. Cấu hình Jest cho Integration

Tạo `config/jest/jest.integration.cjs`:

```javascript
const base = require('./jest.base.cjs');
module.exports = {
  ...base,
  displayName: 'integration',
  testMatch: ['<rootDir>/tests/integration/**/*.spec.ts'],
  testTimeout: 30000,
  maxWorkers: 1,
};
```

Tạo `helpers/api-url.ts`:

```typescript
export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}
```

Smoke API minh họa (chỉ sau khi điền `SMOKE_API_URL` là endpoint GET đã xác nhận trả 200, không nhầm với ca nghiệp vụ): tạo `tests/integration/bootstrap.api.spec.ts`:

```typescript
import request from 'supertest';
import { requiredEnv } from '../../helpers/api-url';

it('BOOTSTRAP - API GET chỉ đọc phản hồi đúng HTTP 200', async () => {
  const url = new URL(requiredEnv('SMOKE_API_URL'));
  await request(url.origin).get(url.pathname + url.search).expect(200);
});
```

Nếu endpoint cần xác thực hoặc có expected khác, chọn endpoint phù hợp hoặc sửa expected theo đặc tả trước khi chạy. Không tự suy đoán `/health` tồn tại.

```powershell
npm pkg set 'scripts.test:integration=jest --config config/jest/jest.integration.cjs'
npm run test:integration -- -t BOOTSTRAP
npm run test:integration -- --testPathPattern=qst
New-Item -ItemType Directory -Force reports/integration | Out-Null
npm run test:integration -- --json --outputFile=reports/integration/jest-results.json
```

### 08.3. Postman thủ công và Newman

1. Postman → New Collection → đặt tên `iTEST Integration` (Security dùng collection khác).
2. Tạo environment `iTEST Local`, biến `baseUrl`, token và thông tin test. Chỉ đặt giá trị nhạy cảm cục bộ, không export token.
3. Tạo request từ endpoint/HTTP method thật; tên request chứa mã IT. Thiết lập headers/body theo Excel; xác minh response và trạng thái dữ liệu.
4. Với ca tự động, trong Scripts → Post-response (hoặc Tests tùy phiên bản) thêm assertion theo expected; ví dụ chỉ khi ca yêu cầu 200:

```javascript
pm.test('IT-THAY_ID_THAT - HTTP 200', function () {
  pm.response.to.have.status(200);
});
```

5. Collection Runner chạy nhóm request, kiểm tra thứ tự đăng nhập/cleanup; export collection JSON vào `postman/collections/integration.json`, environment đã xóa secret vào `postman/environments/local.json`.
6. Điền biến nhạy cảm bằng cơ chế cục bộ/CI secret đã được review. Không đưa token lên dòng lệnh hoặc log công khai. Ví dụ chạy collection không cần secret hoặc đã dùng tệp môi trường cục bộ bị ignore:

```powershell
New-Item -ItemType Directory -Force reports/integration | Out-Null
npx newman run postman/collections/integration.json -e postman/environments/local.json -r cli,json --reporter-json-export reports/integration/newman.json
```

Chỉ chạy sau khi các file đã export tồn tại. Nếu cần tệp environment thực tế, lưu ngoài Git hoặc tại đường dẫn `.env.*` đã ignore và kiểm soát quyền đọc.

**Đạt mốc:** ca tích hợp thật xác minh được tương tác theo file 03, collection/script có ID, dữ liệu cleanup đúng; lưu báo cáo và cập nhật kết quả sau chạy.

<a id="step-09"></a>
## 09. System Testing (file 04) – Chrome và Playwright

### 09.1. Ca thủ công

1. Mở Chrome với tài khoản test đúng vai trò, chuẩn bị dữ liệu theo tiền điều kiện.
2. Thực hiện từng bước cột Các bước thực hiện, ghi lại kết quả quan sát được; DevTools Network/Console dùng khi cần, không ghi token vào ảnh/log.
3. So sánh với expected. Lưu screenshot/evidence kèm mã ST, phiên bản, ngày. Cập nhật trạng thái Excel và Issue nếu lỗi đã xác minh.
4. Chuyển ca lặp lại sang Automation chỉ sau khi nhóm duyệt thay đổi phương thức và cập nhật Drive/07/RTM.

### 09.2. Cấu hình Playwright

Tạo `config/playwright/playwright.config.ts`:

```typescript
import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';
import dotenv from 'dotenv';
const root = path.resolve(__dirname, '../..');
dotenv.config({ path: path.join(root, '.env.test') });

export default defineConfig({
  testDir: path.join(root, 'tests/system'),
  outputDir: path.join(root, 'test-results'),
  workers: 1,
  retries: 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: path.join(root, 'playwright-report'), open: 'never' }],
    ['allure-playwright', { resultsDir: path.join(root, 'allure-results') }],
  ],
  use: {
    baseURL: process.env.FRONTEND_URL || 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
```

Tạo `tests/system/bootstrap.e2e.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';

test('BOOTSTRAP - Frontend mở được trên trình duyệt', async ({ page }) => {
  const response = await page.goto('/');
  expect(response).not.toBeNull();
  expect(response!.ok()).toBeTruthy();
  await expect(page.locator('body')).toBeVisible();
});
```

Đây là ca kiểm tra môi trường, chưa chứng minh login hoặc nghiệp vụ. Điều chỉnh URL nếu trang gốc không phải endpoint phù hợp.

```powershell
npm pkg set 'scripts.test:system=playwright test --config config/playwright/playwright.config.ts'
npx playwright install chromium
npm run test:system -- --grep BOOTSTRAP
npm run test:system -- --headed --grep BOOTSTRAP
npx playwright show-report playwright-report
```

### 09.3. POM, Custom Fixtures và Storage State

- `playwright/pages/`: LoginPage, QuestionBankPage, ExamSetPage theo màn hình thực tế; đặt locator và thao tác dùng chung. Ưu tiên `getByRole`, `getByLabel`, `getByTestId`, tránh XPath dài và sleep cố định.
- `playwright/fixtures/`: fixture tạo dữ liệu, API setup/cleanup, tài khoản theo vai trò. Tạo qua `test.extend`, không chia sẻ trạng thái thay đổi giữa các test song song.
- `playwright/.auth/`: storage state Admin/Teacher/Student, tạo từ luồng login thật với credential env; `await page.context().storageState({ path: 'playwright/.auth/teacher.json' })`. Cấu hình setup project/dependency hoặc helper login sau khi xác minh login; không dùng state Teacher cho ca Student. Ca kiểm thử login/logout phải kiểm tra luồng thật, không bỏ qua bằng storage state. Một số ứng dụng dùng sessionStorage hoặc token hết hạn, cần xử lý theo kiến trúc xác nhận.
- File 04: chỉ viết Playwright cho các ca Tự động được phân công; dùng tên `[ST-...]` chính xác. Tạo assertion cho kết quả nghiệp vụ, ví dụ danh sách, quyền hoặc dữ liệu sau thao tác; không chỉ chờ UI tải.

Câu lệnh sau khi có test nghiệp vụ:

```powershell
npm run test:system -- --list
npm run test:system -- --grep 'ST-QST' # điều chỉnh prefix theo Excel thật
npm run test:system -- --headed
npm run test:system -- --debug
npm run test:system -- --ui
npx playwright show-trace test-results/DUONG_DAN_TRACE.zip
```

`show-trace` cần đường dẫn file có thật. `--debug`/`--ui` dùng local, không dùng CI unattended.

**Đạt mốc:** chạy smoke thật trên FE, sau đó ít nhất một ca tự động có assertion nghiệp vụ và ID, bằng chứng HTML/trace; các ca thủ công được ghi kết quả đúng.

<a id="step-10"></a>
## 10. Security Testing (file 05)

Chỉ kiểm thử hệ thống iTEST trên môi trường test được cấp quyền. Không chạy active scan, tải lớn hoặc thử nghiệm thay đổi dữ liệu lên production/host ngoài phạm vi. Dùng tài khoản test theo vai trò, không đưa cookie/token vào báo cáo.

### 10.1. Supertest/Jest và Postman

Tạo `config/jest/jest.security.cjs`:

```javascript
const base = require('./jest.base.cjs');
module.exports = {
  ...base,
  displayName: 'security',
  testMatch: ['<rootDir>/tests/security/**/*.spec.ts'],
  maxWorkers: 1,
  testTimeout: 30000,
};
```

```powershell
npm pkg set 'scripts.test:security=jest --config config/jest/jest.security.cjs'
```

Chọn ca 05 có mục tiêu xác thực/phân quyền/phiên theo SRS, chuẩn bị tài khoản được phép và tài khoản không được phép. Kiểm tra đúng status/response/không thay đổi dữ liệu ngoài quyền theo expected thật. Dùng `tests/security/<module>/...spec.ts` cho ca tự động; Postman Collection Security cho ca thủ công/collection đã có assertions. Không chạy ca Security khi chưa có script nghiệp vụ hoặc môi trường phù hợp.

```powershell
npm run test:security -- --testPathPattern=qst
New-Item -ItemType Directory -Force reports/security | Out-Null
npm run test:security -- --json --outputFile=reports/security/jest-results.json
```

### 10.2. Burp Suite Community (thủ công)

Mở Burp → temporary project → Proxy → Open browser (trình duyệt test riêng). Chỉ truy cập URL iTEST test; đặt scope đúng host và port, dùng HTTP history để xem request/response theo ca đã thiết kế. Intercept khi cần; dùng Repeater cho request hợp lệ trong phạm vi được cấp phép; kiểm tra expected và bằng chứng. Không bật proxy hệ thống toàn máy, không cài CA vào trình duyệt dùng tài khoản cá nhân; loại bỏ thông tin xác thực trước khi lưu ảnh. Community không có scanner tự động tương đương bản Professional; không giả định chức năng đó tồn tại.

### 10.3. OWASP ZAP (baseline passive scan)

Dùng ZAP Desktop: mở Quick Start/Manual Explore, giới hạn Context/Scope vào ứng dụng test, xem Alerts và báo cáo; xác minh cảnh báo thủ công trước khi tạo Issue. Với Docker Desktop Windows, ví dụ chạy baseline scan (có spider thăm dò trang và phân tích passive; có thể tạo traffic, chỉ dùng site test đã kiểm soát):

```powershell
New-Item -ItemType Directory -Force reports/security/zap | Out-Null
$ZapOutput = (Resolve-Path reports/security/zap).Path
docker pull ghcr.io/zaproxy/zaproxy:stable
docker run --rm --mount "type=bind,source=$ZapOutput,target=/zap/wrk" ghcr.io/zaproxy/zaproxy:stable zap-baseline.py -t http://host.docker.internal:3000 -r baseline.html -J baseline.json
```

URL ví dụ cần xác minh. `host.docker.internal` phù hợp Docker Desktop, không phải mọi Linux runner; FE phải chấp nhận kết nối từ container theo cấu hình test được phép. Lưu digest/version image cho kết quả tái hiện; không mở public port để sửa lỗi kết nối. Kiểm tra exit code và nội dung report; cảnh báo scanner không đồng nghĩa lỗi sản phẩm. Passive scan không chứng minh mọi ca Security hoặc mọi quyền đã được kiểm tra. Active scan chỉ thực hiện theo kế hoạch được phê duyệt, trên môi trường riêng và có biện pháp kiểm soát dữ liệu.

**Đạt mốc:** report có scope, thời điểm, version; lỗi xác minh mới vào GitHub Issues, không tạo Issue cho tất cả alert chưa kiểm tra.

<a id="step-11"></a>
## 11. Performance Testing (file 06)

### 11.1. Chọn môi trường và tiêu chí

Đọc các NFR và file 06 để xác định số VU, thời gian, throughput, p95, tỷ lệ lỗi, page URL và ngưỡng đã phê duyệt. Chạy performance trên môi trường riêng, ghi CPU/RAM, build FE/BE, commit, dataset, network, thời gian. Không chạy chung với các bộ test chức năng gây nhiễu; không dùng workload mẫu làm tiêu chí chấp nhận hệ thống.

### 11.2. Grafana k6

Tạo `tests/performance/k6/bootstrap.js` (smoke tối thiểu kiểm tra CLI và endpoint GET test, không tính ca performance nghiệp vụ):

```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';
export const options = { vus: 1, duration: '5s' };
export default function () {
  const url = __ENV.SMOKE_API_URL;
  if (!url) throw new Error('Set SMOKE_API_URL to an approved read-only TEST endpoint');
  const res = http.get(url);
  check(res, { 'bootstrap: HTTP 200': (r) => r.status === 200 });
  sleep(1);
}
```

Ở PowerShell, thay URL bằng endpoint test thật đã xác nhận; k6 không tự đọc `.env.test`:

```powershell
$env:SMOKE_API_URL = 'http://localhost:8080/REPLACE_WITH_APPROVED_ENDPOINT'
New-Item -ItemType Directory -Force reports/performance/k6 | Out-Null
k6 run --summary-export reports/performance/k6/bootstrap-summary.json tests/performance/k6/bootstrap.js
Remove-Item Env:SMOKE_API_URL
```

`check` không tự làm k6 exit nonzero khi thất bại nếu không có threshold; xem report. Với ca thật, cấu hình `thresholds` đúng NFR, scenario load/stress/spike/soak theo file 06, có ramp-up/ramp-down, dataset và ID. Ví dụ cấu trúc `tests/performance/k6/<case-id>.js`, không đặt ngưỡng tùy ý. Chỉ chạy ca tải lớn khi người phụ trách môi trường đồng ý. Thu kết quả JSON/summary, log server và thông số máy theo lần chạy. Dữ liệu gửi bài thi có thể tạo trạng thái; chuẩn bị seed và cleanup riêng.

### 11.3. Lighthouse CI

Tạo `config/lighthouse/lighthouserc.cjs`:

```javascript
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env.test') });
if (!process.env.LIGHTHOUSE_URL) throw new Error('Set LIGHTHOUSE_URL to a test page');
module.exports = {
  ci: {
    collect: { url: [process.env.LIGHTHOUSE_URL], numberOfRuns: 3 },
    upload: { target: 'filesystem', outputDir: 'reports/performance/lighthouse' },
  },
};
```

```powershell
New-Item -ItemType Directory -Force reports/performance/lighthouse | Out-Null
npx lhci autorun --config=config/lighthouse/lighthouserc.cjs
```

Mẫu chưa có assertions NFR; chỉ thu số liệu trên URL test. Cấu hình `ci.assert.assertions` theo chỉ số/ngưỡng trong file 06 sau khi đối chiếu đúng đơn vị; không dùng score mẫu để tuyên bố Pass. Trang yêu cầu đăng nhập cần cơ chế `puppeteerScript`/login phù hợp được xác minh, không đo nhầm trang đăng nhập thay cho trang thi. Dùng Chrome tương thích, build ứng dụng gần môi trường mục tiêu; không upload report lên dịch vụ public.

**Đạt mốc:** k6 và Lighthouse chạy thành công trên phạm vi được phép; báo cáo chứa số liệu thực tế, tiêu chí so sánh, môi trường; ghi nhận giới hạn của dữ liệu lab.

<a id="step-12"></a>
## 12. Automation & Regression (file 07)

File 07 là danh sách tham chiếu 257 mục tự động hóa trong kế hoạch, không phải 257 test mới. Không viết lại test chỉ để có file `regression` riêng.

### 12.1. Lập danh sách và ánh xạ

Tạo `tests/regression/README.md` và `tests/regression/smoke.json`, `critical.json`, `full.json` khi có mã thật. Mỗi bản ghi chứa `automationId`, `sourceTestCaseId`, `runner`, `specPath`, `testName`/filter, `preconditions`. Đối chiếu chính xác ID file 07; không tự tạo mã thay thế. Cập nhật đường dẫn/lệnh ở file 07 sau khi script tồn tại (chưa chạy không ghi đã thực hiện).

- Smoke: các ca trọng yếu chứng minh môi trường và luồng nền tảng (không tính bootstrap vào số ca nghiệp vụ).
- Critical: nhóm ca tác động lớn theo mức ưu tiên và rủi ro đã thống nhất.
- Full: toàn bộ ca tự động thuộc phạm vi đợt, có thể chia runner, không mặc định chạy tải lớn hoặc ZAP active scan cùng test chức năng.

### 12.2. Tổ chức lệnh chạy

Sau khi đã có test thật, đặt tag `@smoke`, `@critical` trong tên test Playwright nếu tương ứng danh sách file 07; với Jest dùng `-t` hoặc đường dẫn, Newman dùng collection/folder. Một ví dụ lệnh smoke Playwright:

```powershell
npm run test:system -- --grep '@smoke'
```

Kiểm tra `--list` và danh sách ID thực tế trước khi kết luận đã chạy hết tập. Với các runner khác tạo lệnh riêng theo file 07. Khi có đầy đủ suite và môi trường, có thể khai báo lệnh chạy chức năng tuần tự (dừng khi một runner lỗi):

```powershell
npm pkg set 'scripts.test:regression=npm run test:unit && npm run test:integration && npm run test:system && npm run test:security'
npm run test:regression
```

Đây là runner tổng hợp chức năng đề xuất, **chưa tương đương chính xác 257 mục file 07**, không chạy k6/Lighthouse/Newman/ZAP nếu chưa thêm bước riêng; dùng manifest ID để xác nhận phạm vi. CI nên tách job để vẫn thu kết quả các bộ khác khi một bộ fail. Test chạy lại sau sửa lỗi phải ghi run ID/commit mới và giữ evidence cũ.

**Đạt mốc:** danh sách regression truy vết từng ca gốc, không đếm trùng; lệnh đã kiểm tra có chạy đúng tập test.

<a id="step-13"></a>
## 13. Allure Report và bằng chứng kiểm thử

### 13.1. Sinh báo cáo Playwright

Reporter `allure-playwright` đã cấu hình ở bước 09; Allure CLI 2.x cần Java phù hợp. Chạy từ Testing, mỗi lần chạy mới dùng thư mục sạch hoặc tách run ID để tránh trộn kết quả. Sao lưu kết quả cũ trước khi xóa.

```powershell
java -version
npx allure --version
# Chỉ xóa dữ liệu report cũ đã lưu, KHÔNG xóa source hoặc evidence chưa backup:
if (Test-Path allure-results) { Remove-Item allure-results -Recurse -Force }
npm run test:system
npx allure generate allure-results --clean -o allure-report
npx allure open allure-report
```

Nếu test fail, vẫn chạy lệnh generate khi `allure-results` tồn tại; đừng coi bước generate thành công là ca test Pass. `allure open` mở server local; không dùng trên CI. Không trộn kết quả nhiều phiên bản. Cài npm script:

```powershell
npm pkg set 'scripts.report:allure=allure generate allure-results --clean -o allure-report'
npm pkg set 'scripts.report:allure:open=allure open allure-report'
npm run report:allure
npm run report:allure:open
```

Gắn tên test chứa ID gốc, module/feature và severity phù hợp. Đính kèm screenshot, trace, log khi cần nhưng loại bỏ PII/token. Không bắt buộc Allure cho Jest/k6/ZAP/Lighthouse; tài liệu iTest Testing định hướng Allure cho Playwright, các công cụ khác dùng report riêng.

### 13.2. Quy ước thư mục báo cáo

| Công cụ | Nơi lưu dự kiến | Nội dung |
|---|---|---|
| Jest | `reports/unit`, `reports/integration`, `reports/security`, `coverage/unit` | JSON, console, coverage HTML |
| Newman | `reports/integration` hoặc `reports/security` | JSON và kết quả assertion |
| Playwright | `playwright-report`, `test-results` | HTML, screenshot, trace/video khi lỗi |
| Allure | `allure-results`, `allure-report` | Dữ liệu nguồn và HTML |
| ZAP | `reports/security/zap` | HTML, JSON, alert đã xác minh |
| k6 | `reports/performance/k6` | Summary, số liệu load |
| Lighthouse | `reports/performance/lighthouse` | HTML/JSON kết quả lab |
| Thủ công | Drive evidence hoặc `reports/evidence` (local) | Screenshot, video, ghi chú đã làm sạch |

Gắn run ID, timestamp, commit FE/BE/Testing, test case ID và tool version. Artifact là kết quả phát sinh, không commit vào repo; giới hạn quyền truy cập và thời gian lưu. Trace có thể chứa dữ liệu nhạy cảm; review trước khi chia sẻ.

**Đạt mốc:** mở được Allure HTML từ một lần chạy thật, truy vết được test ID và bằng chứng; các report chuyên biệt có đường dẫn và lần chạy tương ứng.

<a id="step-14"></a>
## 14. GitHub Actions – triển khai CI theo hai giai đoạn

Không đưa cả sáu bộ test vào một pipeline ngay khi chưa có mã nghiệp vụ. Trước hết xác nhận Node, lockfile, runner và artifact hoạt động. Sau đó thêm job theo loại test. Các action major dưới đây là mẫu cấu hình phổ biến, chưa xác minh phiên bản mới nhất; nhóm review và pin SHA nếu chính sách yêu cầu.

### 14.1. Workflow nền tảng (làm ngay sau bước 07.1)

Tạo `.github/workflows/bootstrap.yml`. Ví dụ dùng Node 22, thay bằng phiên bản đã chọn cho repo Testing. Workflow này chỉ chạy BOOTSTRAP Jest, không cần khởi động FE/BE.

```yaml
name: Testing bootstrap
on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  bootstrap:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: npm
      - run: npm ci
      - name: Run bootstrap smoke
        run: |
          mkdir -p reports/bootstrap
          npm run test:bootstrap -- --json --outputFile=reports/bootstrap/results.json
      - name: Upload bootstrap evidence
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: bootstrap-${{ github.run_id }}-${{ github.run_attempt }}
          path: reports/bootstrap/
          if-no-files-found: warn
```

Kiểm tra:

```powershell
git add .github/workflows/bootstrap.yml
git commit -m "ci: add testing bootstrap workflow"
git push
```

GitHub → Actions → Testing bootstrap → Run workflow (sau khi workflow có trên nhánh mặc định) hoặc xem run từ push/PR. Mở job, kiểm tra setup-node/npm ci/Jest, tải artifact trong trang run. Sau khi ổn định, có thể đặt job `bootstrap` làm required check theo quyền và chính sách repository.

### 14.2. Workflow Unit có checkout repo FE/BE cùng cấp

Chỉ tạo khi đã có Unit Test thật, đường dẫn source và dependency đã chạy local. GitHub-hosted runner là máy mới; không có thư mục FE/BE của máy cá nhân. Checkout cả ba repo dưới cùng `$GITHUB_WORKSPACE` và chạy npm tại đúng thư mục.

1. Settings → Secrets and variables → Actions → Variables: tạo `FRONTEND_SHA`, `BACKEND_SHA` với commit đầy đủ đã được xác nhận từ `config/versions.json`. Khi baseline đổi, cập nhật cả tài liệu và variables. Có thể thay bằng script đọc versions.json để tránh hai nguồn, nhưng cần review trước khi dùng.
2. Nếu FE/BE private: tạo credential đọc tối thiểu cho cả hai repo, ví dụ fine-grained PAT có Contents: Read hoặc GitHub App token theo chính sách nhóm; lưu `SOURCE_READ_TOKEN` dưới Secret. Không sử dụng quyền ghi. `GITHUB_TOKEN` mặc định không có quyền đọc repo private khác.
3. Workflow chạy thủ công từ nhánh tin cậy, tránh cung cấp secret cho PR từ fork hoặc code chưa được review. Repo public có thể bỏ secret token ở checkout và dùng token mặc định.

Mẫu `.github/workflows/unit.yml` (Node version/package manager của từng repo cần điều chỉnh):

```yaml
name: Unit testing
on:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  unit:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - uses: actions/checkout@v4
        with:
          path: itest_testing
      - name: Validate baseline variables
        env:
          FE_SHA: ${{ vars.FRONTEND_SHA }}
          BE_SHA: ${{ vars.BACKEND_SHA }}
        run: |
          test -n "$FE_SHA"
          test -n "$BE_SHA"
      - uses: actions/checkout@v4
        with:
          repository: henruysun2511/itest
          ref: ${{ vars.FRONTEND_SHA }}
          token: ${{ secrets.SOURCE_READ_TOKEN || github.token }}
          path: itest_fe
          persist-credentials: false
      - uses: actions/checkout@v4
        with:
          repository: henruysun2511/itest_backend
          ref: ${{ vars.BACKEND_SHA }}
          token: ${{ secrets.SOURCE_READ_TOKEN || github.token }}
          path: itest_backend
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: npm
          cache-dependency-path: |
            itest_testing/package-lock.json
            itest_fe/package-lock.json
            itest_backend/package-lock.json
      - run: npm ci
        working-directory: itest_fe
      - run: npm ci
        working-directory: itest_backend
      - run: npm ci
        working-directory: itest_testing
      # Nếu cần, thêm bước prisma generate theo cấu hình BE đã xác minh;
      # Unit không kết nối DB thật nếu thiết kế yêu cầu mock.
      - name: Run unit tests and coverage
        working-directory: itest_testing
        run: |
          mkdir -p reports/unit
          npm run test:unit -- --coverage --json --outputFile=reports/unit/results.json
      - name: Upload evidence
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: unit-${{ github.run_id }}-${{ github.run_attempt }}
          path: |
            itest_testing/reports/unit/
            itest_testing/coverage/unit/
          if-no-files-found: warn
```

Nếu FE/BE không dùng npm, đổi install/cache theo lockfile thật. Nếu source cần build/generate trước, thêm bước phù hợp; không dùng `|| true` để bỏ qua lỗi. `persist-credentials: false` hạn chế lưu token checkout. Xác nhận output coverage không chứa thông tin nhạy cảm trước khi chia sẻ.

### 14.3. Workflow System + Allure

Chọn một trong hai phương án môi trường:

- **A – Test/staging riêng truy cập được từ runner:** cấu hình `FRONTEND_URL`, `SMOKE_API_URL` và các secret tài khoản trong GitHub Environment `itest-test`. Đây là mẫu workflow bên dưới. Không trỏ URL production. Nếu chỉ chạy FE/BE localhost trên máy cá nhân, GitHub-hosted runner không truy cập được localhost đó.
- **B – Khởi động ứng dụng ngay trong CI:** checkout 3 repo, tạo PostgreSQL/Redis service containers hoặc compose test, cài dependency, migration/seed trên DB test, chạy FE/BE/AI với lệnh thật, đợi readiness, chạy test, thu log và dừng tiến trình. Chỉ viết các bước start/seed sau khi xác minh package.json và README. Nếu dùng self-hosted runner, cần máy test riêng và quy tắc cô lập; không chạy PR không tin cậy trên máy cá nhân có secrets.

Ví dụ `.github/workflows/system.yml` cho phương án A, chỉ chạy khi có môi trường test được cấp quyền. Thiết lập Environment và approval nếu cần. `TEST_*` secrets chỉ thêm cho vai trò thực sự dùng; bổ sung Admin/Student theo ca. Mẫu không bật workflow tự động trên mọi push để tránh chạy vào môi trường dùng chung.

```yaml
name: System testing and Allure
on:
  workflow_dispatch:
permissions:
  contents: read
concurrency:
  group: itest-test-environment
  cancel-in-progress: false
jobs:
  system:
    runs-on: ubuntu-latest
    environment: itest-test
    timeout-minutes: 40
    env:
      FRONTEND_URL: ${{ vars.FRONTEND_URL }}
      TEST_TEACHER_USERNAME: ${{ secrets.TEST_TEACHER_USERNAME }}
      TEST_TEACHER_PASSWORD: ${{ secrets.TEST_TEACHER_PASSWORD }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: npm
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - name: Validate environment
        run: test -n "$FRONTEND_URL"
      - name: Run system tests
        run: npm run test:system
      - name: Generate Allure even when tests fail
        if: always()
        run: |
          if [ -d allure-results ]; then
            npm run report:allure
          else
            echo 'No Allure results produced; inspect test/setup failure.'
          fi
      - name: Upload reports and evidence
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: system-${{ github.run_id }}-${{ github.run_attempt }}
          path: |
            allure-results/
            allure-report/
            playwright-report/
            test-results/
          if-no-files-found: warn
          retention-days: 14
```

Retention 14 ngày là đề xuất, đổi theo chính sách bảo mật/báo cáo. Không xuất storage state. Job vẫn Fail nếu bước chạy test Fail; `if: always()` chỉ bảo đảm thu thập evidence. Kiểm tra phiên bản thực tế FE/BE đang deploy và ghi vào run; không lấy `config/versions.json` làm bằng chứng deployment nếu chưa đối chiếu.

### 14.4. Mở rộng CI cho các loại khác

| Workflow | Chuẩn bị | Lệnh/job cần thêm | Artifact |
|---|---|---|---|
| Integration | Test API/DB/Redis thật, seed | `npm run test:integration`, Newman (nếu có collection) | `reports/integration/` |
| Security | Môi trường được cấp quyền, scope kiểm thử | `npm run test:security`, ZAP baseline riêng, xác minh alert | `reports/security/` |
| Performance | Môi trường dành riêng, không chạy đồng thời với test chức năng | k6 với scenario/ngưỡng thật; `npx lhci autorun --config=config/lighthouse/lighthouserc.cjs` | `reports/performance/` |
| Regression | Manifest file 07, version mới sau sửa | Các job chọn đúng ID/runner; chạy tuần tự nếu chia sẻ dữ liệu | Report theo công cụ |

Tạo job theo mẫu System (checkout, install, setup env, run, upload `if: always()`); chuyển biến test qua environment/secret; khi runner là Linux phải dùng Bash và đường dẫn tương thích. Với k6 CLI, cài theo hướng dẫn chính thức hoặc image đã pin; ZAP Docker dùng URL mạng mà container truy cập được (không mặc định dùng `host.docker.internal` trên Linux). Các workload thật phải được người phụ trách phê duyệt trước khi bật lịch chạy. Không tự động tạo Issue cho mọi test fail hoặc mọi alert; cần bước triage.

**Đạt mốc:** workflow bootstrap xanh; sau đó từng workflow thật có test thực sự chạy, kết quả được lưu kể cả khi Fail. CI xanh không chứng minh tất cả 1.637 ca đã đạt.

<a id="step-15"></a>
## 15. Quy trình làm việc hằng ngày, quản lý lỗi và RTM

### 15.1. Từ nhận việc tới Pull Request

```mermaid
flowchart TD
  A[Đọc SRS, Test Cases và RTM] --> B[Nhận task trên GitHub Projects]
  B --> C{Môi trường sẵn sàng?}
  C -->|Không| D[Ghi lý do bị chặn và xử lý]
  D --> C
  C -->|Có| E{Phương thức trong Excel}
  E -->|Tự động| F[Viết code tại itest_testing và review]
  E -->|Thủ công| G[Thực hiện ca và ghi evidence]
  F --> H[Chạy local hoặc CI]
  H --> I[Allure hoặc report chuyên biệt]
  I --> J[Đối chiếu expected và cập nhật Excel]
  G --> J
  J --> K{Kết quả}
  K -->|Đạt| L[Cập nhật RTM và Projects]
  K -->|Bị chặn| D
  K -->|Không đạt| M{Lỗi sản phẩm đã xác minh?}
  M -->|Không| N[Sửa script hoặc môi trường]
  N --> C
  M -->|Có| O[Tạo GitHub Issue ở repo chịu trách nhiệm]
  O --> P[Sửa lỗi, PR, review]
  P --> Q[Retest và regression]
  Q --> R{Khắc phục thành công?}
  R -->|Chưa| O
  R -->|Có| S[Đóng Issue và cập nhật evidence]
  S --> L
  L --> T[Tổng hợp báo cáo Chương 3]
```

Mỗi thành viên chọn nhiệm vụ, đổi Project Status sang In Progress. Với code test, tạo nhánh riêng:

```powershell
Set-Location C:\work\iTEST\itest_testing
git switch main
git pull --ff-only origin main
git switch -c test/qst-unit
# Viết code theo ID thật; chạy lệnh phù hợp
npm run test:unit -- --testPathPattern=qst
git status --short
git diff
git add tests/unit/qst
git diff --cached --check
git commit -m "test(qst): implement assigned unit cases"
git push -u origin test/qst-unit
```

Đổi tên nhánh theo module/task. Nếu thêm helper/config cần stage đúng file. Mở GitHub → Pull requests → New pull request → chọn base main, compare nhánh test → mô tả ID, cách chạy, report → request review. Khi sửa code test từ review, commit và push tiếp. Không tự merge nếu nhóm yêu cầu reviewer khác. Chuyển Project sang In Review; Done khi công việc được nghiệm thu, không đồng nghĩa tất cả ca Pass.

### 15.2. Khi ca thất bại

- Tái hiện đúng tiền điều kiện và commit. Xác định lỗi sản phẩm, lỗi test script, lỗi dữ liệu hay lỗi hạ tầng. Không mặc định mọi assertion fail là lỗi sản phẩm.
- Nếu lỗi sản phẩm: tạo Issue ở repo FE/BE/AI chịu trách nhiệm; ghi Test Case ID/FR, commit, bước tái hiện, expected, actual, severity, evidence, người phụ trách. Thêm Issue vào Project chung. Ghi `owner/repo#123` hoặc link Issue vào cột Mã lỗi (số là ví dụ).
- Developer sửa và mở PR liên kết Issue. Nếu muốn tester xác nhận trước khi đóng, dùng liên kết tham chiếu như `Refs owner/repo#123`, tránh keyword tự đóng `Closes` khi PR merge trước retest. Chuyển Retest khi bản sửa đã có trong môi trường.
- Tester chạy lại đúng ca lỗi và các ca liên quan trong file 07; ghi lần chạy mới/commit, lưu evidence cũ. Nếu còn lỗi, giữ/mở lại Issue; nếu đạt và hồi quy liên quan ổn, đóng Issue sau xác minh và cập nhật RTM/Project.
- Nếu lỗi môi trường/script, ghi chú nguyên nhân và tạo task môi trường/script nếu cần, không làm sai thống kê lỗi sản phẩm.

### 15.3. Cập nhật Excel và RTM

| Trạng thái thực thi | Khi sử dụng | Cột Kết quả thực tế |
|---|---|---|
| Chưa chạy | Chưa thực hiện ca | Để trống |
| Đạt | Đã chạy hợp lệ và toàn bộ expected phù hợp | Kết quả quan sát, evidence/lần chạy |
| Không đạt | Đã chạy hợp lệ, ít nhất một expected sai | Sai khác cụ thể, Issue nếu lỗi sản phẩm xác minh |
| Bị chặn | Không thể hoàn tất do môi trường/tiền điều kiện/trở ngại | Lý do và việc cần xử lý |

Cập nhật các trường sẵn có: người thực hiện/ngày, mã lỗi, kết quả thực tế, trạng thái. Nếu file không có cột evidence, dùng link trong ghi chú/kết quả theo quy ước nhóm, không tự thêm cột. Không tự động ghi Pass cho `Skipped`, `Broken`, `todo`, test chưa thực thi; phân tích theo tình huống. Trạng thái Automation file 07 phản ánh tiến độ triển khai script (theo dropdown thực tế), không thay trạng thái thực thi file 02–06.

RTM: Requirement ID → Test Condition ID → Test Case ID → script/bằng chứng → Issue (nếu có) → PR/commit sửa → retest/regression. Đối chiếu cả ca manual và auto. Không gộp kết quả nhiều phiên bản làm một mà không ghi rõ.

**Đạt mốc:** mỗi ca đã chạy có kết quả có căn cứ; task, issue và report có liên kết; lỗi đã sửa được retest trước đóng.

<a id="step-16"></a>
## 16. Tổng hợp báo cáo và bàn giao Chương 3

1. Chốt phạm vi, thời điểm và phiên bản ứng dụng; lưu snapshot Drive 02–08 nếu được phép. Thống kê số ca gốc theo loại và trạng thái (không cộng file 07 lần nữa).
2. Tách số ca tự động dự kiến, đã implement, đã thực thi, đã đạt; không dùng 723 ca dự kiến làm số thực tế. Tách bootstrap khỏi test nghiệp vụ.
3. Tổng hợp số lỗi xác minh, severity, đã khắc phục, đang mở, kết quả retest và các rủi ro còn lại. Không tính alert ZAP chưa xác minh là defect.
4. Báo cáo coverage đúng phạm vi; chỉ số k6/Lighthouse so sánh tiêu chí phê duyệt, ghi điều kiện đo; Allure cho Playwright; lưu các report chuyên biệt và evidence manual.
5. Đối chiếu RTM, yêu cầu chưa được kiểm thử, ca bị chặn/chưa chạy. Nêu hạn chế và nguyên nhân; kết luận theo phạm vi thực tế, không tự đặt tỷ lệ Pass hoặc coverage mục tiêu.
6. Tổ chức folder/Drive evidence theo run ID và kiểm soát quyền. GitHub Artifacts có thời gian lưu; tải về nơi được phê duyệt trước khi hết hạn nếu cần làm báo cáo.

Cách tính đề xuất (thống nhất mẫu báo cáo trước): tổng ca gốc = Đạt + Không đạt + Bị chặn + Chưa chạy; tỷ lệ đạt trong ca có phán quyết = Đạt / (Đạt + Không đạt), nếu mẫu số bằng 0 ghi N/A; tỷ lệ đã có phán quyết = (Đạt + Không đạt) / tổng ca gốc. Bị chặn được báo riêng, không tính Pass. Nếu kế hoạch quy định công thức khác, sử dụng đúng công thức đã duyệt và nêu mẫu số.

**Đạt mốc:** báo cáo và chứng cứ kiểm thử đầy đủ, phiên bản rõ ràng, lỗi tồn đọng/rủi ro được nhóm xem xét. Chưa đủ điều kiện không được tuyên bố hệ thống đạt.

<a id="step-17"></a>
## 17. Danh sách câu lệnh chạy nhanh

Mặc định terminal ở `itest_testing` trừ khi ghi khác. Các `npm run` chỉ có sau khi đã khai báo script tương ứng ở bước trên. Các lệnh có ID/đường dẫn mẫu phải thay bằng giá trị thật; lệnh suite chỉ dùng sau khi đã có test nghiệp vụ và môi trường phù hợp.

| Mục đích | Lệnh |
|---|---|
| Kiểm tra môi trường | `git --version`; `node --version`; `npm --version`; `docker compose version` |
| Cài dependency từ lockfile | `npm ci` |
| Xem scripts | `npm run` |
| Kiểm tra package | `npm ls --depth=0` |
| Cài trình duyệt Chromium | `npx playwright install chromium` |
| Start DB và Redis test | `docker compose -p itest-test --env-file .env.test -f infrastructure/docker-compose.test.yml up -d` |
| Xem container | `docker compose -p itest-test --env-file .env.test -f infrastructure/docker-compose.test.yml ps` |
| Log PostgreSQL | `docker compose -p itest-test --env-file .env.test -f infrastructure/docker-compose.test.yml logs postgres-test` |
| Ping Redis | `docker compose -p itest-test --env-file .env.test -f infrastructure/docker-compose.test.yml exec redis-test redis-cli ping` |
| Dừng môi trường, giữ volume | `docker compose -p itest-test --env-file .env.test -f infrastructure/docker-compose.test.yml down` |
| Xem script BE | `npm run` (tại `itest_backend`) |
| Xem script FE | `npm run` (tại `itest`) |
| Bootstrap Jest | `npm run test:bootstrap` |
| Unit toàn bộ | `npm run test:unit` |
| Unit theo phân hệ | `npm run test:unit -- --testPathPattern=qst` |
| Unit theo mã ca | `npm run test:unit -- -t 'UT-QSTxxx-01'` |
| Coverage Unit | `npm run test:coverage` |
| Integration | `npm run test:integration` |
| Integration bootstrap | `npm run test:integration -- -t BOOTSTRAP` |
| Integration theo phân hệ | `npm run test:integration -- --testPathPattern=exm` |
| Newman | `npx newman run postman/collections/integration.json -e postman/environments/local.json` |
| System/E2E | `npm run test:system` |
| Xem danh sách Playwright | `npm run test:system -- --list` |
| Playwright có giao diện | `npm run test:system -- --headed` |
| Playwright UI mode | `npm run test:system -- --ui` |
| Playwright debug | `npm run test:system -- --debug` |
| Playwright theo mã/nhóm | `npm run test:system -- --grep 'ST-QST'` |
| Báo cáo Playwright | `npx playwright show-report playwright-report` |
| Security bằng Jest | `npm run test:security` |
| ZAP baseline | Xem bước 10.3 (scope và mount phải đúng) |
| k6 bootstrap | `k6 run --summary-export reports/performance/k6/bootstrap-summary.json tests/performance/k6/bootstrap.js` (đặt env trước) |
| k6 ca thật | `k6 run tests/performance/k6/CASE_ID.js` (file thật, scenario đã duyệt) |
| Lighthouse CI | `npx lhci autorun --config=config/lighthouse/lighthouserc.cjs` |
| Regression chức năng | `npm run test:regression` (sau khi cấu hình bước 12) |
| Allure generate | `npm run report:allure` |
| Allure open | `npm run report:allure:open` |
| Xem commit nguồn | `git -C ../itest_fe rev-parse HEAD`; `git -C ../itest_backend rev-parse HEAD` |
| Xem thay đổi | `git status --short`; `git diff` |
| Tạo nhánh | `git switch -c test/MODULE-TASK` |
| Commit | `git add DUONG_DAN`; `git commit -m "test: describe change"` |
| Push nhánh | `git push -u origin TEN_NHANH` |
| Chạy CI | GitHub → Actions → workflow → Run workflow |

Không có lệnh `test:all` chạy mọi bài đo và quét mặc định; performance/security scan phải kiểm soát riêng. Có thể thêm script `test:all` cho chức năng sau khi thống nhất rõ phạm vi và không hiểu nhầm là chạy cả ca manual.

<a id="step-18"></a>
## 18. Xử lý lỗi thường gặp

| Dấu hiệu | Nguyên nhân cần kiểm tra | Cách xử lý |
|---|---|---|
| `git clone` báo permission denied | Repo private, credential không đúng | Kiểm tra quyền trên GitHub, đăng nhập Credential Manager hoặc SSH; không đưa PAT vào URL |
| `npm.ps1 cannot be loaded` | Chính sách PowerShell | Dùng `npm.cmd`, `npx.cmd` hoặc CMD |
| `npm ci` lỗi lockfile | Lockfile không tồn tại/khác package.json | Dùng đúng package manager; người phụ trách cập nhật lockfile rồi review; không xóa tùy tiện |
| `ERESOLVE` khi cài Jest/ts-jest | Phiên bản peer không tương thích | Kiểm tra major version và TypeScript; không dùng `--force`/`--legacy-peer-deps` mặc định |
| `Cannot find module` từ BE/FE | Alias, dependency, path hoặc transform chưa đúng | Kiểm tra cấu trúc repo, cài dependency ở repo nguồn, config Jest/TS riêng, module mapper; xem bước 07 |
| NestJS injection token/Prisma lỗi | Trùng package hoặc Prisma chưa generate | Đồng bộ Nest version, dùng DI token thật, generate theo BE; xác minh module identity |
| `No tests found` | Chưa implement hoặc sai pattern | `--listTests` với Jest, `--list` với Playwright; kiểm tra path/extension; không che lỗi |
| Docker không kết nối | Docker Desktop chưa chạy | Mở Docker Desktop, kiểm tra `docker version` |
| Port already allocated | Cổng test đang dùng | `Get-NetTCPConnection -LocalPort 5433,6380 -ErrorAction SilentlyContinue`; chọn cổng trống và cập nhật mọi config tương ứng |
| BE không kết nối DB | DATABASE_URL, mật khẩu, migration, env loading | Kiểm tra host/port/db test, `pg_isready`, log BE, biến env thực tế; không reset DB tùy tiện |
| API 404/401 | Sai base URL/prefix/route hoặc token | Đọc route thật và expected; kiểm tra credentials theo vai trò, không sửa assertion thành Pass để né lỗi |
| Playwright không tìm thấy browser | Chưa cài binary hoặc thiếu dependency Linux | `npx playwright install chromium`; CI Linux `--with-deps` |
| Playwright timeout/flaky | Tiền điều kiện, locator, mạng/dữ liệu dùng chung | Kiểm tra trace; ưu tiên locator ổn định, auto-wait, fixture độc lập; không tăng sleep tùy tiện |
| Allure không có dữ liệu | Reporter chưa cấu hình hoặc không chạy test | Kiểm tra `allure-results`, config, run log; không sinh báo cáo giả |
| Allure báo lỗi Java | Java chưa cài/không hợp CLI | `java -version`, cấu hình PATH/JAVA_HOME phù hợp |
| k6 check fail nhưng exit 0 | Chưa cấu hình threshold | Kiểm tra kết quả; thêm threshold theo NFR đã duyệt |
| ZAP không truy cập localhost | Container khác network host | Kiểm tra URL container truy cập được và scope; không mở public port |
| Lighthouse đo trang login | Trang cần auth, không có session | Cấu hình login phù hợp, xác minh URL thực tế trước khi lấy số liệu |
| CI không tìm thấy repo sibling | Checkout thiếu repo hoặc sai path | Checkout cùng workspace như 14.2, đúng SHA/token |
| CI không truy cập FE localhost | Runner không phải máy local | Dùng staging được phép hoặc khởi động app trong CI |
| CI Fail, không có report | Setup fail hoặc upload chưa chạy | Xem step lỗi, `if: always()` cho artifact, không che exit code |

<a id="step-19"></a>
## 19. Checklist triển khai theo mốc

### Mốc A — khởi tạo (việc cần làm trước tiên)

- [ ] Cài và kiểm tra Git/Node/npm, Docker theo nhu cầu.
- [ ] Tạo private repo `itest_testing` và cấp quyền thành viên.
- [ ] Clone cùng cấp với FE/BE; đưa `docs/TEST_PLAN.md` và hướng dẫn này vào repo.
- [ ] Tạo GitHub Projects, fields, task đầu tiên và mẫu Issue/PR.
- [ ] Khởi tạo package.json, lockfile, tsconfig, .gitignore và thư mục cơ bản.
- [ ] Chạy Jest bootstrap local; commit, push; chạy workflow bootstrap (bước 14.1).

### Mốc B — môi trường sẵn sàng

- [ ] Xác minh version FE/BE/AI, package manager, port, migration và seed thật.
- [ ] PostgreSQL/Redis test chạy độc lập, không dùng dữ liệu production.
- [ ] FE/BE/AI cần thiết hoạt động; tài khoản test và dữ liệu có thể tái tạo.
- [ ] Ghi baseline commit, snapshot test case và mapping RTM.
- [ ] Chạy API bootstrap và Playwright bootstrap; báo cáo Allure mở được.

### Mốc C — triển khai test nghiệp vụ

- [ ] Một Unit Test thật dùng source sibling chạy được; sau đó mở rộng theo FR.
- [ ] Một Integration Test thật kiểm tra tương tác thành phần và dữ liệu.
- [ ] Một System Test thật qua Playwright, ca manual có evidence.
- [ ] Security test đúng scope; báo cáo ZAP được xác minh.
- [ ] k6/Lighthouse chạy theo NFR đã duyệt, có báo cáo riêng.
- [ ] File 07 trỏ đúng script/ID gốc, regression không nhân đôi code.

### Mốc D — CI, quản lý lỗi, bàn giao

- [ ] Workflow theo loại test chạy trên baseline/môi trường đã xác nhận, có artifact kể cả khi fail.
- [ ] GitHub Issues chứa lỗi sản phẩm đã xác minh, được phân công và retest trước đóng.
- [ ] Excel/RTM có trạng thái thực tế, evidence, mã lỗi, người thực hiện/ngày.
- [ ] Báo cáo Chương 3 có số liệu thực tế, coverage, hiệu năng, lỗi còn lại và hạn chế.
- [ ] Nhóm xác nhận tiêu chí hoàn thành; không đánh dấu đạt cho ca chưa chạy.

**Thứ tự khuyến nghị:** làm Mốc A trước. Song song chuẩn bị Mốc B và một ca Unit thật nếu đủ source/dependency. Chỉ mở rộng số lượng code sau khi smoke và một ca nghiệp vụ chạy được. CI bootstrap có thể làm sớm; CI toàn bộ, performance và security scan làm sau khi môi trường phù hợp.

---

### Phạm vi xác minh của tài liệu này

- Nội dung công cụ, Allure/Playwright, Projects/Issues và quy trình bám theo tài liệu `iTest Testing.docx`, kế hoạch Markdown 13 mục và các quyết định của nhóm đã ghi nhận. Các lệnh, cấu hình, thứ tự triển khai, mốc và ví dụ ở đây là hướng dẫn kỹ thuật bổ sung, không phải nội dung trích nguyên văn từ SRS.
- Chưa kiểm tra source/README live của FE/BE/AI, chưa xác minh port, health route, tên script migration/seed/start, phiên bản dependency cụ thể hoặc quyền GitHub. Những phần này được đánh dấu cần xác nhận ở đúng bước.
- Chưa thực thi các lệnh cài đặt, test, Docker, GitHub Actions hoặc tạo repository/Projects/Issues thật. Không có kết quả Pass/Fail nghiệp vụ được tạo bởi tài liệu này.
- File kế hoạch 13 mục giữ nguyên. File hướng dẫn này nên lưu tại `itest_testing/docs/IMPLEMENTATION_GUIDE.md` và cập nhật khi đã xác minh cấu hình thực tế.
