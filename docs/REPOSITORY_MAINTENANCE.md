# Bảo trì repository iTEST Testing

## Cập nhật checkout cũ (Windows PowerShell)

Trước khi pull/reset, dừng runner đang hoạt động. Sao lưu file môi trường và ZIP fixture ra thư mục riêng ngoài repo. Không dùng thư mục chia sẻ công khai.

```powershell
$backup = Join-Path (Split-Path (Get-Location) -Parent) ("itest_testing_local_backup_" + (Get-Date -Format yyyyMMdd-HHmmss))
New-Item -ItemType Directory -Path $backup -Force | Out-Null
foreach ($name in @(".env.test","itest_face_fixtures.zip")) {
    if (Test-Path -LiteralPath $name) { Copy-Item -LiteralPath $name -Destination $backup -ErrorAction Stop }
}
git fetch origin
git pull --ff-only origin main
foreach ($name in @(".env.test","itest_face_fixtures.zip")) {
    $saved = Join-Path $backup $name
    if (Test-Path -LiteralPath $saved) { Copy-Item -LiteralPath $saved -Destination $name -Force -ErrorAction Stop }
}
npm run env:setup
```

Nếu pull bị từ chối do local có thay đổi, xử lý hoặc sao lưu thay đổi trước khi reset. Không xóa dữ liệu local hoặc report bằng git clean. .env.test và ZIP hiện được ignore; không git add -f. Cấu hình CI vẫn được tạo bởi .github/scripts/write-ci-env.sh. Không xóa lịch sử Git; nếu trước đây đã commit credential thật thì thu hồi/đổi credential, và xử lý lịch sử theo quy trình nhóm.

## Phạm vi

- Loại placeholder .gitkeep dư thừa; giữ chín thư mục reports cấp chính và placeholder playwright/.auth. Tạo thư mục fixture/report khi cần. Không xóa bằng chứng thực thi hoặc nội dung fixture local.
- Gỡ hai smoke bootstrap chỉ kiểm tra khởi tạo framework, không phải Test Case nghiệp vụ. Dùng các runner check và lệnh listTests để kiểm tra framework.
- Gỡ 14 helper/mock sơ khai sau khi rà soát tham chiếu bằng Git trong CI. REG System sử dụng trực tiếp helper Excel chung; giữ lại mocks/redis-client.unit.mock.ts theo cấu hình Jest. Không thay đổi nội dung kiểm thử.
- Gỡ script validate-test-cases cũ chỉ in thông báo; dùng test:security:sync, test:automation:check cho kiểm tra manifest thật.
- Giữ các snapshot Excel trong docs/test-cases; Google Sheets chính thức là nguồn quản lý thực thi/RTM. Tài liệu kế hoạch trong docs/plans là lịch sử thiết kế, không phải lệnh chạy hiện hành.
- Không thay đổi Test Case ID, manifest, expected result, dữ liệu test hoặc kết quả Google Sheets.

## Kiểm tra

```powershell
npm ci
node scripts/check-repository-layout.cjs --audit-legacy
npm run test:automation:check
npm run test:integration:check
npm run test:security:profiles:check
npm run test:security:sync
npm run test:performance:config
npm run typecheck
```

Typecheck và các suite nghiệp vụ cần checkout FE/BE/AI đúng phiên bản và môi trường test riêng; runner checks không thay thế Retest. Chạy Unit, Integration, System, Security và Performance theo điều kiện tương ứng. Không đánh dấu Pass nếu chưa có kết quả thực thi.
