# SES – Integration Test: hướng dẫn thực thi

## Môi trường
- Workspace có itest_be và itest_testing cùng cấp. Cài dependencies hai repo, chạy Prisma generate và db push **chỉ trên itest_test local**.
- PostgreSQL localhost:5433/itest_test, Redis localhost:6380, Backend localhost:3000/api/v1; Backend phải dùng cùng DB/Redis. Chạy npm run db:seed trước khi kiểm thử.
- Chạy `npm run test:integration -- --runInBand --verbose tests/integration/ses`. Không chạy các bộ test khác đồng thời vì dùng tài khoản seed chung.
- Có 19 testcase: 16 chạy mặc định và 3 testcase tùy điều kiện. Ba ca PostgreSQL là IT-SES001-04 (lỗi khóa ngoại, chạy mặc định), IT-SES002-05 và IT-SES003-05 (mô phỏng PostgreSQL dừng, cần SES_DB_FAULT=yes). Hai ca mô phỏng chỉ chạy trên container local itest_test_postgres đã xác minh; không kích hoạt trên CI service container hoặc môi trường dùng chung.
- IT-SES003-01 cần AI thật và các biến SES_FACE_OK, SES_FACE_OTHER (đường dẫn ảnh được phép sử dụng), SES_FACE_EMBEDDING (đường dẫn JSON mảng 128 số từ ảnh đăng ký tương ứng). Không commit ảnh hoặc embedding cá nhân. Thiếu điều kiện: ghi Bị chặn, không ghi Đạt.
- IT-SES002-02 và IT-SES002-05 cần thêm bằng chứng giao diện bên dưới. Jest chỉ kiểm chứng API.
- Ngày tạo ca được tính tương đối trong tương lai; thời gian pause dùng timestamp tương đối và sai số 2 giây, không thay đổi đồng hồ Backend.
- Các test tạo dữ liệu riêng với tiền tố ITSES-, dọn theo ID; không reset toàn bộ DB. Nếu tiến trình bị ngắt, rà soát dữ liệu còn lại theo tiền tố trước khi chạy lại.
- Kết quả lỗi cần phân biệt lỗi môi trường, lỗi test và lỗi Backend. Không sửa Expected Result để ép Pass.

## Lệnh chạy riêng các ca PostgreSQL và AI

Chạy các lệnh từ thư mục gốc `itest_testing`. Trước khi chạy cần khởi động PostgreSQL, Redis và backend theo `.env.test`, đồng thời chạy `npm run db:seed`. Không chạy song song vì các test dùng chung tài khoản seed.

### IT-SES001-04 — PostgreSQL từ chối khóa ngoại và transaction rollback

Ca này gửi `teacherId` không tồn tại để PostgreSQL phát sinh lỗi khóa ngoại, sau đó xác minh bản ghi ca thi và phân công đều rollback. Đây không phải ca ngắt DB nên không cần bật `SES_DB_FAULT`.

```powershell
npx jest --config config/jest/jest.integration.config.ts --runInBand --verbose --json --outputFile=reports/integration/it-ses001-04-postgres-fk.json tests/integration/ses/ses001.spec.ts -t "IT-SES001-04"
```

### IT-SES002-05 — PostgreSQL dừng khi tra cứu ca thi

Chỉ chạy trên môi trường local chuyên dụng. Test tự xác minh container `itest_test_postgres`, database `itest_test` và cổng `5433`, sau đó khởi động lại PostgreSQL trong `finally`.

```powershell
$env:SES_DB_FAULT = "yes"
npx jest --config config/jest/jest.integration.config.ts --runInBand --verbose --json --outputFile=reports/integration/it-ses002-05-postgres.json tests/integration/ses/ses002.spec.ts -t "IT-SES002-05"
Remove-Item Env:SES_DB_FAULT
```

### IT-SES003-05 — PostgreSQL dừng khi khóa ca

Ca này mô phỏng lỗi ghi trạng thái khóa, rồi xác minh trạng thái vẫn không đổi sau khi DB phục hồi. Chạy riêng trên local chuyên dụng như IT-SES002-05.

```powershell
$env:SES_DB_FAULT = "yes"
npx jest --config config/jest/jest.integration.config.ts --runInBand --verbose --json --outputFile=reports/integration/it-ses003-05-postgres.json tests/integration/ses/ses003.spec.ts -t "IT-SES003-05"
Remove-Item Env:SES_DB_FAULT
```

### IT-SES003-01 — Xác thực khuôn mặt qua dịch vụ AI thật

Chuẩn bị các file được phép dùng để kiểm thử trong `fixtures/face/`: `face_register.jpg` là ảnh tham chiếu đăng ký đã dùng tạo `embedding.json` (mảng JSON đúng 128 số), `face_ok.jpg` là ảnh cùng người cần được nhận diện, và `face_other.jpg` là ảnh người khác cần bị từ chối. Test gửi hai ảnh probe (`face_ok.jpg`, `face_other.jpg`); ảnh đăng ký được đại diện bằng embedding. Khởi động dịch vụ AI và bảo đảm backend gọi được AI tại địa chỉ cấu hình trong `.env`.

```powershell
docker compose -f infrastructure/docker-compose.test.yml up -d face-recognition-api
$env:SES_FACE_OK = "fixtures/face/face_ok.jpg"
$env:SES_FACE_OTHER = "fixtures/face/face_other.jpg"
$env:SES_FACE_EMBEDDING = "fixtures/face/embedding.json"
npx jest --config config/jest/jest.integration.config.ts --runInBand --verbose --json --outputFile=reports/integration/it-ses003-01-ai.json tests/integration/ses/ses003.spec.ts -t "IT-SES003-01"
Remove-Item Env:SES_FACE_OK, Env:SES_FACE_OTHER, Env:SES_FACE_EMBEDDING
```

Nếu một biến hoặc file fixture bị thiếu, Jest sẽ đánh dấu ca AI là skipped. Ghi kết quả là Bị chặn, không tính là Passed. Không commit ảnh hoặc embedding cá nhân.

## IT-SES001-05 – Thủ công: tạo ca từ FE
1. Mở FE local, đăng nhập ADMIN seed, vào /admin/examSession.
2. Mở hộp thoại tạo ca, nhập mã riêng ITSES-MANUAL-..., chọn SET-A có đề hợp lệ, ngày tương lai, phòng P.A101, 90 phút, camera bật.
3. Mở DevTools Network, lưu. Kiểm tra POST /exam-sessions có date ISO, duration là số và các trường đúng.
4. Xác minh phản hồi thành công, thông báo thành công và bảng làm mới có mã ca với trạng thái Chưa bắt đầu.
5. Lưu ảnh hoặc HAR đã loại token, dọn bản ghi riêng sau khi kiểm thử.

## IT-SES004-01 – Thủ công: đổi trạng thái và SSE
1. Chuẩn bị ca riêng NOT_STARTED và giám thị được phân công; lấy token ADMIN và TEACHER qua API đăng nhập.
2. Mở kết nối bằng curl -N với Authorization Bearer token TEACHER đến /api/v1/exam-sessions/{id}/events.
3. PATCH /exam-sessions/{id}/status với token ADMIN và body {"status":"IN_PROGRESS"}.
4. Kiểm tra thông báo Thay đổi trạng thái thành công, DB status IN_PROGRESS, SSE SESSION_STATUS_CHANGED với data.status IN_PROGRESS.
5. Đóng curl, lưu bằng chứng đã loại token, dọn dữ liệu riêng.

## Bằng chứng FE bổ sung
- IT-SES002-02: chuẩn bị ca có mã chứa KTPM và ca không chứa; nhập KTPM tại /admin/examSession, đối chiếu tham số examSessionCode, phản hồi và danh sách hiển thị. Nếu API chỉ hỗ trợ search, ghi sai lệch hợp đồng thay vì đổi test.
- IT-SES002-05: trong môi trường test riêng, ngắt PostgreSQL có kiểm soát, gọi API danh sách/chi tiết và quan sát FE báo lỗi, không trình bày dữ liệu cũ như mới. Luôn khôi phục DB. Không ghi toàn bộ ca Đạt nếu chỉ có kết quả API.
