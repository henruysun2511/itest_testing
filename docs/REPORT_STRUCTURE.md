# Cấu trúc báo cáo kiểm thử iTEST

> Cập nhật 10/12/2026. Đối chiếu `Mau_BaoCao_Testing.pdf`, trang 2–4, tài liệu hướng dẫn thực thi iTEST và package.json/cấu hình/runner trên main. Đây là chuẩn bàn giao và hướng dẫn xuất báo cáo, không phải chứng nhận đã thực thi hoặc Passed.

## 1. Nguyên tắc và đối chiếu mẫu báo cáo

Mẫu của Bộ môn CNTT phân biệt Chương 2 (phân tích và thiết kế ca kiểm thử) với Chương 3 (thực hiện kiểm thử và đánh giá chất lượng). Mỗi mục 3.2 cần bộ ca đã chạy, kết quả thực tế và trạng thái, bằng chứng tiêu biểu, lỗi phát hiện và nhận xét. Hiệu năng phải đối chiếu số đo với ngưỡng; tự động hóa phải phân biệt lỗi sản phẩm, kịch bản và môi trường, không cộng trùng ca gốc. Mẫu không bắt buộc một cây thư mục hay công cụ báo cáo cụ thể.

| Mục báo cáo | Sản phẩm thiết kế | Sản phẩm kết quả |
|---|---|---|
| 3.1 Chuẩn bị thực thi | Kế hoạch kiểm thử, dữ liệu | Phiên bản mã nguồn, môi trường, công cụ, thay đổi so với kế hoạch |
| 3.2.1 Unit | Sheet 02 | Jest JSON, log, coverage HTML/LCOV/JSON, tổng hợp |
| 3.2.2 Integration | Sheet 03 | Jest JSON, job summary, log, evidence API/DB/dịch vụ |
| 3.2.3 System | Sheet 04 | Playwright HTML/JSON, Jest API, Allure, screenshot/video/trace và evidence thủ công |
| 3.2.4 Security | Sheet 05 | Jest/Browser JSON, Security Dashboard, ZAP, evidence và kết quả thủ công |
| 3.2.5 Performance | Sheet 06 | k6, resource metrics, integrity, UI/Lighthouse nếu áp dụng, bảng ngưỡng |
| 3.2.6 Automation và Regression | Sheet 07, bộ hồi quy | Dashboard, CSV/JSON, lịch sử, evidence, kết quả hồi quy |
| 3.3 Báo cáo lỗi và kiểm tra lại | Quy trình quản lý lỗi | GitHub Issues, severity, priority, trạng thái, retest và lỗi còn mở |
| 3.4 Tổng hợp và đánh giá chất lượng | Sheet 00–01, RTM 08, tiêu chí kết thúc | Thống kê trạng thái, lỗi, độ bao phủ, đánh giá chất lượng và giới hạn |

Quy ước: **runner** = đường dẫn được mã nguồn hỗ trợ khi chạy đúng điều kiện; **xuất** = tạo bằng tùy chọn CLI/PowerShell; **tổng hợp** = sản phẩm bàn giao cần lập thêm, chưa mặc định có script. Không tạo file rỗng để giả lập kết quả. Git chỉ giữ .gitkeep ở thư mục report cấp chính; không xóa evidence đang có hoặc commit report thô, bí mật, dữ liệu cá nhân. Google Sheets quản lý trạng thái ca chính thức; RTM quản lý truy vết; GitHub Issues quản lý lỗi.

## 2. Cây thư mục tổng thể

```text
itest_testing/
├── reports/
│   ├── unit/
│   ├── integration/
│   ├── system/
│   ├── security/
│   ├── performance/
│   ├── automation/
│   ├── regression/
│   ├── setup/
│   └── summary/
├── coverage/backend/       # Jest coverage mặc định
├── allure-results/
└── allure-report/
```

Module Unit/Integration/Automation: acc, qst, exm, ses, reg, rom, att, mon, res, nfr-sec, nfr-perf. System: 9 phân hệ chức năng; Security: 9 phân hệ chức năng và nfr-sec. Performance theo ca PT và run ID; Regression theo suite. Chỉ tạo thư mục con khi có lần chạy hoặc dữ liệu thực tế.

## 3. Unit Testing — mục 3.2.1

371 ca thiết kế tự động theo tài liệu phạm vi. Công cụ Jest, ts-jest, Istanbul.

```text
reports/unit/
├── <module>/
│   ├── jest-results.json
│   ├── execution.log
│   └── coverage/
│       ├── index.html
│       ├── lcov-report/
│       │   └── index.html
│       ├── lcov.info
│       └── coverage-summary.json
├── jest-results.json
├── execution.log
├── unit-summary.json
└── coverage/
    ├── index.html
    ├── lcov-report/
    │   └── index.html
    ├── lcov.info
    └── coverage-summary.json
```

JSON, log và coverage ở cây trên là sản phẩm **xuất** bằng CLI. Reporter html tạo index.html; reporter lcov tạo lcov.info và lcov-report/. Reporter json-summary tạo coverage-summary.json. Coverage mặc định của Jest là coverage/backend, không phải reports/unit/coverage. unit-summary.json là sản phẩm **tổng hợp**, tạo bằng PowerShell dưới đây, không phải npm script có sẵn.

### Xuất đầy đủ Unit (PowerShell tại gốc repo)

Các lệnh chạy lại test; nếu muốn giữ lịch sử, sao lưu bộ báo cáo cũ hoặc dùng thư mục run mới trước khi chạy. Không dùng báo cáo cũ để thay thế lần chạy thiếu file. cmd.exe gộp stderr/stdout trước Tee-Object để tránh NativeCommandError do Jest ghi tiến độ vào stderr trên Windows PowerShell.

```powershell
$modules = @("acc","qst","exm","ses","reg","rom","att","mon","res","nfr-sec","nfr-perf")
$targets = @("all") + $modules
$rows = foreach ($m in $targets) {
    $dir = if ($m -eq "all") { "reports/unit" } else { "reports/unit/$m" }
    $filter = if ($m -eq "all") { "" } else { "tests/unit/$m/" }
    New-Item -ItemType Directory -Force $dir | Out-Null
    # Xóa riêng JSON/coverage summary cũ để tránh đọc nhầm nếu runner lỗi.
    Remove-Item "$dir/jest-results.json","$dir/coverage/coverage-summary.json" -ErrorAction SilentlyContinue
    $cmd = "npx.cmd jest --config config/jest/jest.unit.config.ts --runInBand $filter --coverage --coverageDirectory=$dir/coverage --coverageReporters=html --coverageReporters=lcov --coverageReporters=json-summary --coverageReporters=text --json --outputFile=$dir/jest-results.json 2>&1"
    cmd.exe /c $cmd | Tee-Object "$dir/execution.log" | Out-Host
    $exit = $LASTEXITCODE
    $j = $null; $c = $null
    try { $j = Get-Content "$dir/jest-results.json" -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop } catch {}
    try { $c = (Get-Content "$dir/coverage/coverage-summary.json" -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop).total } catch {}
    $status = if (!$j -or !$j.numTotalTests) { "ERROR" } elseif ($j.numFailedTests -gt 0 -or $j.numFailedTestSuites -gt 0) { "FAILED" } elseif ($exit -ne 0 -or !$j.success) { "ERROR" } elseif ($j.numPendingTests -gt 0 -or $j.numTodoTests -gt 0) { "INCOMPLETE" } elseif (!$c) { "INCOMPLETE" } else { "PASSED" }
    [PSCustomObject]@{
        module=$m; status=$status; exitCode=$exit
        total=$j.numTotalTests; passed=$j.numPassedTests
        failed=$j.numFailedTests; skipped=$j.numPendingTests; todo=$j.numTodoTests
        coverage=$c; report="$dir/jest-results.json"
    }
}
[PSCustomObject]@{
    generatedAt=(Get-Date -Format o)
    totalRun=($rows | Where-Object module -eq "all")
    modules=@($rows | Where-Object module -ne "all")
    note="Jest execution counts, not unique workbook IDs"
} | ConvertTo-Json -Depth 20 | Set-Content reports/unit/unit-summary.json -Encoding UTF8
$rows | Format-Table module,status,total,passed,failed,skipped
Invoke-Item reports/unit/coverage/index.html
```

Coverage tổng lấy từ lần chạy toàn bộ, không lấy trung bình coverage phân hệ. Số test/assertion của Jest không mặc định bằng số UT ID. Coverage chỉ phản ánh phạm vi mã được thu thập và cấu hình hiện hành; không suy diễn coverage toàn bộ hệ thống. Trình bày statements, branches, functions, lines và phạm vi/tiêu chí nếu áp dụng.

## 4. Integration Testing — mục 3.2.2

245 ca thiết kế (229 tự động, 16 thủ công). Jest/Supertest, Playwright cho một số harness; PostgreSQL, Redis, AI và dịch vụ ngoài theo ca.

```text
reports/integration/
├── runs/
│   └── <run-id>/
│       ├── summary.json
│       ├── <job>.jest.json
│       └── <job>.workload.json
├── <module>/                  # xuất thêm
│   ├── jest-results.json
│   ├── execution.log
│   └── evidence/
├── manual-evidence/           # thu thập thủ công
└── integration-summary.json   # tổng hợp
```

Runner extended tạo runs/<run-id>/summary.json và báo cáo job tùy loại. Không mặc định mọi job có cả hai JSON hoặc mọi ca có evidence riêng. Báo cáo riêng module có thể xuất bằng CLI; tổng hợp cần đối chiếu job, ca gốc, evidence và ca thủ công.

```powershell
npm run test:integration:all -- --list
npm run test:integration:preflight
# Chỉ chạy khi đủ điều kiện của từng job:
npm run test:integration:all
New-Item -ItemType Directory -Force reports/integration/ses | Out-Null
cmd.exe /c "npx.cmd jest --config config/jest/jest.integration.config.ts --runInBand tests/integration/ses/ --json --outputFile=reports/integration/ses/jest-results.json 2>&1" | Tee-Object reports/integration/ses/execution.log
```

## 5. System Testing — mục 3.2.3

760 ca thiết kế (44 tự động, 716 thủ công). Playwright, Jest/Supertest, Allure.

```text
reports/system/
├── runs/
│   └── <run-id>/
│       ├── summary.json
│       └── <job>.json
├── playwright-report/
│   ├── index.html
│   └── data/
├── test-results/
│   └── <test-execution>/
│       ├── test-failed-1.png
│       ├── video.webm
│       └── trace.zip
├── api-results.json           # xuất riêng
├── <module>/                  # xuất riêng khi cần
│   ├── playwright-results.json
│   ├── jest-results.json
│   └── execution.log
├── manual-evidence/
└── system-summary.json        # tổng hợp
allure-results/
allure-report/
└── index.html
```

Playwright mặc định cấu hình HTML, Allure, screenshot/video/trace khi lỗi. Kiểm tra đường dẫn HTML thực tế do runner in ra (đường dẫn tương đối có thể được resolve theo config). Không chuyển reporter sang JSON nếu cần sinh HTML/Allure cùng lần chạy, trừ khi cấu hình nhiều reporter. API JSON chỉ cho ca API phù hợp; không cộng cả lượt retest với lượt gốc. Các ca focus/external cần điều kiện riêng.

```powershell
npm run test:system
npm run test:system:api -- --runInBand --json --outputFile=reports/system/api-results.json
# Khi desktop tương tác và cloud test đã sẵn sàng, chọn nhóm tương ứng:
npm run test:system:focus
npm run test:system:external
npm run allure:generate
npm run allure:open
# Dùng đường dẫn HTML thực tế in cuối lần chạy:
npx.cmd playwright show-report
```

Lưu ý: ca ST-MON003-01a có kết quả Failed đã trao đổi do không kích hoạt được visibilitychange thật trong môi trường Playwright; không coi đây là lỗi sản phẩm đã xác nhận. Trạng thái chính thức xem Sheet 04 và RTM, không hard-code số Pass trong tài liệu này.

## 6. Security Testing — mục 3.2.4

233 ca thiết kế (51 tự động, 182 thủ công). Jest, Playwright, OWASP ZAP.

```text
reports/security/
├── runs/<run-id>/             # summary và kết quả Jest/Playwright theo từng lượt
├── <module>/                  # report phân hệ, ZAP, evidence và archive khi chạy riêng
├── jest-results.json          # bản mới nhất dùng cho dashboard
├── browser-results.json       # bản mới nhất dùng cho dashboard
├── dashboard.html
└── manual-evidence/           # chỉ khi có bằng chứng thủ công
```

Runner ghi `summary.json`, `jest-results.json` và `browser-results.json` theo run ID; hai JSON ở gốc là bản mới nhất cho dashboard, không tính là lượt chạy bổ sung. Report phân hệ có thể chứa `zap-report.json`, `run-status.json`, evidence và archive; browser JSON chỉ có khi phân hệ có ca browser. Bằng chứng thủ công và npm audit chỉ bổ sung khi thực sự thực hiện. Không cộng trùng các lượt chạy hoặc coi ca chưa chạy là pass.

Extended runner để riêng rate-limit và HTTPS/ZAP; dùng lệnh tương ứng trong `TEST_RUN_COMMANDS.md` và ghi rõ kết quả các lượt riêng khi tổng hợp. Dashboard và summary của runner không tự gộp các lượt riêng đó. ZAP là nguồn cảnh báo cần xác minh; scan thiếu hoặc bị chặn không có nghĩa là không có lỗ hổng. Chỉ scan môi trường được phép, không công bố raw token hoặc dữ liệu nhạy cảm.

```powershell
npm run test:security:extended
npm run security:report -- ses
npm run security:zap -- ses
npm run security:dashboard
Invoke-Item reports/security/dashboard.html
```

Thay ses bằng module phù hợp; xem điều kiện HTTPS, cloud, face, rate-limit trong handbook/catalog trước khi thực thi.

## 7. Performance Testing — mục 3.2.5

28 ca thiết kế tự động. k6, resource metrics, UI/Lighthouse tùy workload. Tổ chức theo lần chạy và PT ID thay vì giả định có dashboard hoặc đủ các suite tải.

```text
reports/performance/
├── <run-id>-<PT-ID>/
│   ├── execution.json
│   ├── environment.json
│   ├── source-versions.json
│   ├── k6-summary.json
│   ├── resource-metrics.jsonl
│   ├── integrity.json
│   └── ...                    # evidence/HTML/metrics tùy ca
├── performance-summary.json   # tổng hợp lượt mới nhất theo PT ID
└── dashboard.html             # bảng tra trạng thái và evidence
```

Các file phụ chỉ xuất khi workload tương ứng tạo được; không yêu cầu Lighthouse cho mọi ca. Dashboard đọc evidence từng run và hiển thị biểu đồ trạng thái, p95/p99 và tỷ lệ lỗi HTTP khi có số đo; không tự xác nhận đạt ngưỡng hoặc thay cho đối chiếu Sheet 06. Các biến thể có điều kiện tải khác nhau phải được đánh giá riêng. Trình bày chỉ số/đơn vị, ngưỡng đã đặt, số đo, điều kiện tải, kết quả và evidence; REVIEW_REQUIRED không phải Passed. Không dùng smoke 401 thay cho tải nghiệp vụ. Chỉ chạy trên môi trường cô lập được phép, profile seed/metrics đúng ca; cleanup giữa các workload.

```powershell
npm run test:performance -- --list
# Sau khi chuẩn bị profile, dữ liệu, nguồn metrics và quyền tạo tải:
npm run test:performance -- --case PT-PERF001-01
Get-ChildItem reports/performance -Recurse -Filter execution.json
npm run performance:dashboard
Invoke-Item reports/performance/dashboard.html
```

## 8. Automation Testing — mục 3.2.6

Workbook 07 có 257 ID thiết kế, manifest baseline trong handbook chọn 139 ID; 118 ID ngoài manifest không có runner AT riêng theo baseline đó. Kiểm tra lại --list nếu manifest thay đổi. Không cộng AT vào tổng 1.637 ca nghiệp vụ.

```text
reports/automation/
└── <scope>/                   # all hoặc module/scope đã chạy
    ├── latest.json
    ├── latest.csv
    ├── history.json
    ├── dashboard.html
    └── runs/
        └── <run-id>/
            ├── summary.json
            ├── results.csv
            └── evidence/
                └── <AT-ID>/
                    └── result.json
```

Runner hiện đã có manifest, runner, CSV/JSON và dashboard theo scope. Raw log/report và artifact tùy ca; giữ liên kết sourceTestCaseId và evidence, không sao chép ca gốc. automation:report chỉ dựng lại báo cáo từ latest.json/history.json của scope đã thực thi, không chạy test và không tự tạo dữ liệu cho scope khác.

```powershell
npm run test:automation -- all --list
npm run test:automation -- all --suite=smoke --preflight
npm run test:automation -- all --suite=smoke
npm run automation:report -- all
Invoke-Item reports/automation/all/dashboard.html
Invoke-Item reports/automation/all/latest.csv
```

Smoke/Critical/Regression/Full theo manifest; ca có gate phải chuẩn bị riêng, Performance chỉ chọn một ID. Không ép Pass khi thiếu điều kiện.

## 9. Regression và Retest — mục 3.2.6, 3.3

```text
reports/regression/
├── smoke/
│   └── <jest-group>.json
├── critical/
│   └── <jest-group>.json
├── full/
│   └── <jest-group>.json
├── retest-results/            # tổng hợp evidence theo issue/ca
└── regression-summary.json    # tổng hợp
```

Runner hiện xuất Jest JSON theo nhóm/suite; Playwright theo cấu hình System. Full chỉ là phạm vi hồi quy được cấu hình, không đồng nghĩa toàn bộ 1.637 ca. Giữ kết quả trước/sau sửa, issue, commit, môi trường và evidence; không ghi đè lịch sử.

```powershell
npm run test:regression -- smoke
npm run test:regression -- critical
npm run test:regression -- full
```

## 10. Chuẩn bị, tổng hợp và đánh giá chất lượng — mục 3.1, 3.3, 3.4

```text
reports/
├── setup/
│   ├── source-versions.json
│   ├── environment.json       # ghi nhận không nhạy cảm
│   ├── backend.log
│   └── frontend.log
└── summary/
    ├── jest-summary.json      # reports:generate
    ├── test-summary.json      # tổng hợp
    ├── traceability-summary.json
    ├── defect-summary.csv
    └── Test_Summary_Report.pdf # hoặc Word, tài liệu bàn giao
```

```powershell
npm run workspace:versions
npm run reports:generate
```

reports:generate chỉ thu thập các JSON Jest theo file/lần chạy, có thể trùng ID; không phải tổng duy nhất hoặc độ bao phủ RTM. Chưa xác minh script tự tạo các summary khác hoặc QA dashboard tổng thể.

Bảng kết quả tối thiểu cho mỗi loại: phân hệ, tổng ca thiết kế, đã chạy, Đạt, Không đạt, Bị chặn, Chưa chạy, tỷ lệ đạt (ghi rõ mẫu số). Đối chiếu Test Case ID duy nhất và lần chạy mới nhất hợp lệ với Sheets 02–06; giữ lịch sử retest riêng. Tự động hóa và hồi quy trình bày phạm vi riêng, không cộng trùng. Performance bổ sung bảng PT ID/chỉ số/đơn vị/ngưỡng/số đo/kết luận. Báo cáo lỗi cần bước tái hiện, expected/actual, severity, priority, trạng thái, issue, commit, kết quả retest.

Độ bao phủ yêu cầu lấy từ RTM 08, phân biệt đã thiết kế và đã thực thi; không nhầm với Code Coverage. Đánh giá theo tiêu chí kết thúc, chức năng, bảo mật, hiệu năng, lỗi tồn tại, giới hạn, hoạt động QA và kiến nghị. Báo cáo Word/PDF theo mẫu giảng viên, không coi việc sinh HTML/JSON là hoàn thành đánh giá chất lượng.

## 11. Quy mô và trạng thái

Theo handbook baseline: Unit 371, Integration 245, System 760, Security 233, Performance 28; tổng 1.637 ca nghiệp vụ (723 tự động, 914 thủ công). Đây là số thiết kế, không phải số Passed. Automation 139 ID được chọn từ ca gốc.

| Trạng thái | Quy ước |
|---|---|
| PASSED / Đạt | Đủ assertion và bằng chứng trong phạm vi |
| FAILED / Không đạt | Assertion hoặc ngưỡng không đạt; phân loại nguyên nhân |
| SKIPPED | Runner bỏ qua, không phải Pass |
| BLOCKED / Bị chặn | Thiếu điều kiện hoặc evidence |
| ERROR | Lỗi runner/hạ tầng hoặc thiếu report |
| NOT_RUN / Chưa chạy | Chưa thực thi |
| REVIEW_REQUIRED | Cần đối chiếu bằng chứng, chưa xác nhận Pass |

Không tạo mã lỗi sản phẩm khi chỉ có lỗi môi trường. Dùng dữ liệu thật, lưu run ID, thời điểm, phiên bản nguồn, cấu hình, đường dẫn evidence. Bảo vệ thông tin cá nhân và bí mật; chỉ chia sẻ bản báo cáo đã lọc.

## 12. Danh mục lệnh và phần còn lại

Xem docs/TEST_FUNCTION_CATALOG.md và handbook để biết gate, fixture, lệnh retest từng ID. Các script có trong package.json tại thời điểm đối chiếu: test:unit, test:integration, test:integration:all, test:system, test:system:api, test:system:all, test:security:all, security:report, security:zap, security:dashboard, test:performance, test:automation, automation:report, test:regression, allure:generate, reports:generate.

Chưa có script riêng unit:report, integration:report, system:report, reports:dashboard được xác minh trong package.json. Các file summary chuẩn bàn giao ngoài runner cần lập thêm hoặc xuất bằng CLI/PowerShell. Không đổi code runner chỉ để khớp cây thư mục tài liệu.

**Nguồn đối chiếu:** Mau_BaoCao_Testing.pdf, trang 2–4 (đặc biệt mục 3.1–3.4); iTEST Testing Execution Handbook, mục 1 và 4; package.json, config/jest/jest.unit.config.ts, config/playwright/playwright.config.ts, scripts/run-integration.cjs, scripts/run-system-extended.cjs, scripts/run-security.cjs, scripts/security-report.ts, scripts/performance/run.cjs, scripts/run-automation.cjs, scripts/automation-report.cjs, scripts/run-regression.ts và scripts/generate-report.ts trên main.
