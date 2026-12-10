# Đồng bộ Automation với FE/BE ngày 10/12/2026

## Phiên bản và phạm vi

- FE main: ed7c610 (PR #14 – debounce autosave 500 ms, trạng thái saving/saved/error).
- BE main: 68352ed (PR #3 – header thời gian xử lý và commit kết quả trong PROJECT_STAGE=test).
- Testing main đã merge PR #220: bc37969.
- BE PR #4 (fix/ses-session-control-authorization) xử lý lỗi kiểm soát ca thi; cần merge/deploy sau khi kiểm chứng. Testing branch fix/automation-current-source phụ thuộc bản sửa này cho các kiểm tra Security SES.
- Giữ nguyên 139 Automation ID và mapping. Không thay đổi tiêu chí bắt buộc chỉ để Pass.

## Các lệnh chạy kiểm tra sau khi cập nhật đúng phiên bản

Chạy PowerShell từ itest_testing, trên hạ tầng test riêng. Nếu chưa merge PR #4, checkout nhánh BE tương ứng và restart Backend trên test stack trước khi chạy Security SES. Không sử dụng production.

```powershell
npm run test:automation:check
npm run test:integration:check
npm run test:performance:config
npm run test:unit -- --runInBand tests/unit/acc/acc001.spec.ts tests/unit/nfr-sec/sec001.spec.ts tests/unit/ses/ses002.spec.ts
npm run test:automation -- ses --only=AT-SES003-04,AT-SES004-05 --preflight
npm run test:automation -- ses --only=AT-SES003-04,AT-SES004-05
npm run test:automation -- att --only=AT-ATT003-01,AT-ATT003-02,AT-ATT004-01
npm run automation:report -- att
npm run automation:report -- ses
```

## Face AI và Supabase: hai job bổ sung

Integration runner có thêm face-att-join và storage-security-pdf. Mặc định hai test gốc bị skip khi chưa cấp quyền; không tự bật các điều kiện trong CI hosted.

### IT-ATT001-03 / AT-ATT001-04
Cần Backend test stage, AI thật tại localhost:8000, ba ảnh tổng hợp/được đồng ý sử dụng trong fixtures/face. Không ghi dữ liệu sinh trắc vào Git hoặc artifact.

```powershell
$env:INTEGRATION_ALLOW_FACE_FIXTURES='yes'
$env:INTEGRATION_AI_MODE='real'
$env:AUTOMATION_REAL_FACE_AI='yes'
npm run integration:fixtures -- --face
npm run test:integration:ai -- --only=face-att-join --preflight
npm run test:integration:ai -- --only=face-att-join
npm run test:automation -- att --only=AT-ATT001-04 --allow-face --preflight
npm run test:automation -- att --only=AT-ATT001-04 --allow-face
Remove-Item Env:AUTOMATION_REAL_FACE_AI
Remove-Item Env:INTEGRATION_ALLOW_FACE_FIXTURES
```

### IT-SEC005-01
Cần bucket test riêng trong BE .env, PROJECT_STAGE=test; EXM_TEST_STORAGE_BUCKET phải khớp SUPABASE_STORAGE_BUCKET_EXAM. Không cung cấp secret trong command history hoặc báo cáo.

```powershell
$env:INTEGRATION_ALLOW_EXTERNAL='yes'
# Cấu hình EXM_TEST_STORAGE_BUCKET và thông tin test trong .env.test theo quản trị dự án.
npm run test:integration:storage -- --only=storage-security-pdf --preflight
npm run test:integration:storage -- --only=storage-security-pdf
Remove-Item Env:INTEGRATION_ALLOW_EXTERNAL
```

## MON: cảnh báo giao diện thật
Chạy trên desktop có Chromium headed. Không giả lập visibility event. Assertion cảnh báo sinh viên và thông báo giám thị được ghi bằng observer trước thao tác chuyển tab.

```powershell
npm run test:system:focus
$env:SYSTEM_REAL_FOCUS='yes'
npm run test:automation -- mon --only=AT-MON003-05 --allow-focus
Remove-Item Env:SYSTEM_REAL_FOCUS
npm run automation:report -- mon
```

## Performance
Cần BE PROJECT_STAGE=test, đồng bộ đồng hồ, seed/workload đúng theo tài liệu Performance. Header mặc định X-Exam-Processing-Ms; đối chiếu X-Request-ID và X-Exam-Result-Committed-At. Chỉ chọn một ca mỗi lần; không chạy tải trong CI hosted.

```powershell
$env:PERF_ALLOW_LOAD='YES'
npm run test:automation -- nfr-perf --only=AT-PERF003-04 --allow-load --preflight
npm run test:automation -- nfr-perf --only=AT-PERF003-04 --allow-load
npm run automation:report -- nfr-perf
Remove-Item Env:PERF_ALLOW_LOAD
```

Draft UI cần đủ 20 thao tác. Có bằng chứng vượt ngưỡng bắt buộc -> FAILED; đủ quan sát đạt nhưng cần rà soát -> BLOCKED; crash hoặc report thiếu -> ERROR. Không tự đánh dấu PASSED.

## Tổng hợp
```powershell
npm run test:automation -- all --suite=smoke --preflight
npm run test:automation -- all --suite=smoke
npm run test:automation -- all --suite=regression
npm run automation:report -- all
npm run reports:generate
Start-Process reports/automation/all/dashboard.html
```

Báo cáo Integration: reports/integration/runs/<run-id>/summary.json và *.jest.json. Automation: reports/automation/<scope>/latest.json, latest.csv, dashboard.html và evidence. Performance: reports/performance/<run-id>/.../execution.json, draft-ui.json, integrity.json, k6-summary.json. Không ghi Google Sheets/RTM trước khi xác nhận thực tế. Các ca manual, external, load và headed vẫn cần điều kiện tương ứng.

## Việc chưa xác nhận

- Chưa chạy toàn bộ 139 ca trên môi trường FE/BE/AI thật.
- 23 lỗi native Unit Test của BE thuộc Account/Role cần phân tích độc lập.
- HTTP 500 của IT-SEC005-01 khi không có Supabase test không đủ để kết luận lỗi storage nghiệp vụ; phải chạy lại có cấu hình đúng.
- FE chưa sửa thêm: cần xác nhận autosave/reload/retry/submit trong môi trường thực tế; kiểm thử race giữa draft và submit còn cần mở rộng.
- Không công khai raw security evidence, dữ liệu khuôn mặt, token, signed URL.
