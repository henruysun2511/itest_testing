# Hướng dẫn developer iTEST

Đây là runbook thao tác dành cho thành viên làm việc trên repository **`itest_testing`**: từ chuẩn bị workspace, chạy môi trường kiểm thử, viết/chạy test đến commit và push thay đổi. Các repository `itest_fe`, `itest_be` và `itest_ai` chỉ được clone/chạy khi cần làm dịch vụ phụ trợ cho kiểm thử; phạm vi code của hướng dẫn này chỉ là `itest_testing`. Bốn thư mục là **bốn Git repository riêng**. Compose chung đặt trong `itest_testing/infrastructure` và cần đủ các thư mục cùng cấp.

**Cập nhật 10/12/2026:** `.env.test` và `itest_face_fixtures.zip` không còn được Git theo dõi. Nếu cập nhật checkout cũ, sao lưu chúng ra ngoài repository trước khi pull/reset; xem [Repository Maintenance](REPOSITORY_MAINTENANCE.md). Các runner tạo thư mục reports khi cần. Hai lệnh Bootstrap cũ đã ngừng sử dụng.

## 1. Cài công cụ

Cài Git, Node.js phiên bản tương thích với lockfile của dự án, Python 3.11 và Docker Desktop. Khởi động Docker Desktop rồi xác nhận:

```powershell
git --version
node --version
npm --version
python --version
docker compose version
```

## 2. Clone dự án

Chọn một thư mục workspace mới. Clone đủ bốn repository vào cùng thư mục cha, giữ nguyên tên thư mục:

```powershell
New-Item -ItemType Directory -Force C:\work\iTEST | Out-Null
Set-Location C:\work\iTEST

git clone https://github.com/henruysun2511/itest.git itest_fe
git clone https://github.com/henruysun2511/itest_backend.git itest_be
git clone https://github.com/DangTu05/Api_Face.git itest_ai
git clone https://github.com/henruysun2511/itest_testing.git itest_testing
```

Bạn cần được cấp quyền GitHub với các repository private. Có thể dùng SSH URL thay HTTPS nếu máy đã cấu hình SSH key. Sau khi clone, cấu trúc cần có:

```text
C:\work\iTEST\
├── itest_fe\
├── itest_be\
├── itest_ai\
└── itest_testing\
```

## 3. Chuẩn bị cấu hình local

- Không commit `.env`, token, mật khẩu cá nhân hoặc file backup môi trường. Xin các giá trị cần thiết từ người quản lý dự án qua kênh bảo mật.
- Backend dùng `itest_be/.env`. Tạo/cập nhật cấu hình local để kết nối database test `postgresql://postgres:postgres@localhost:5433/itest_test` và Redis `localhost:6380` với mật khẩu theo `itest_testing/infrastructure/redis/redis.conf`. Giữ nguyên các biến bắt buộc khác theo cấu hình backend của nhóm.
- Frontend dùng `itest_fe/.env`; đặt `NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1` khi backend chạy local.
- Test runner dùng `itest_testing/.env.test`. Bắt đầu từ `.env.example`, sau đó điền thông tin tài khoản test theo hướng dẫn của nhóm. Không dùng thông tin production.
- AI face service không cần PostgreSQL/Redis theo Compose hiện tại. URL local của API là `http://localhost:8000`.

Nếu đã có file `.env` local, chỉnh các biến cần thiết thay vì ghi đè file.

## 4. Khởi động PostgreSQL, Redis và AI API

Từ thư mục gốc workspace:

```powershell
Set-Location C:\work\iTEST\itest_testing\infrastructure
docker compose -f docker-compose.test.yml up --build -d
docker compose -f docker-compose.test.yml ps
```

Compose chạy PostgreSQL test ở cổng `5433`, Redis test ở cổng `6380` và AI API ở cổng `8000`. Lần build AI có thể mất thời gian do cài thư viện `dlib`. Xem log khi cần:

```powershell
docker compose -f docker-compose.test.yml logs -f face-recognition-api
docker compose -f docker-compose.test.yml logs -f postgres-test redis-test
```

Dừng các container:

```powershell
docker compose -f docker-compose.test.yml down
```

Lệnh trên giữ dữ liệu database trong container; chỉ dùng `down -v` khi chủ động muốn xóa volume dữ liệu.

## 5. Cài dependencies và chạy ứng dụng

Mỗi lệnh chạy trong terminal riêng để giữ server hoạt động.

### Backend

```powershell
Set-Location C:\work\iTEST\itest_be
npm install
npx prisma migrate deploy
npm run start:dev
```

Backend mặc định dùng cổng `3000`. Nếu nhóm yêu cầu seed dữ liệu, xác nhận database đang là `itest_test` rồi chạy `npm run seed`.

### Frontend

```powershell
Set-Location C:\work\iTEST\itest_fe
npm install
npm run dev
```

Frontend chạy ở `http://localhost:3001`.

### Test runner (khi cần chạy test)

```powershell
Set-Location C:\work\iTEST\itest_testing
npm install
npx playwright install
npm run env:check
```

Các lệnh này cài dependencies và kiểm tra cấu hình, không tự động chạy bộ test. Các lệnh test được liệt kê tại mục 7.

## 6. Viết test case trong itest_testing

Phạm vi code của hướng dẫn này là repository `itest_testing`. Thành viên được giao test case của phân hệ nào thì viết/cập nhật test cho đúng phân hệ đó; không sửa code ứng dụng trong các repository FE, BE hoặc AI theo quy trình này.

Chọn thư mục theo loại test và phân hệ:

| Loại test | Vị trí | Ví dụ |
|---|---|---|
| Unit | `tests/unit/<mã-phân-hệ>/` | `tests/unit/ses/ses004.spec.ts` |
| Integration | `tests/integration/<mã-phân-hệ>/` | `tests/integration/ses/ses001.spec.ts` |
| System / Playwright | `tests/system/<mã-phân-hệ>/` | `tests/system/ses/ses001.spec.ts` |
| Security | `tests/security/<mã-phân-hệ>/` | Theo cấu trúc hiện có của phân hệ |

Giữ nguyên mã test case được giao và tuân thủ `docs/NAMING_CONVENTION.md`. Trước khi tạo file mới, xem các test cùng phân hệ để dùng đúng cấu trúc, helper và cách mock hiện có.

Quy trình: lấy test case được giao → tìm thư mục và test tương tự → viết test trong `itest_testing/tests/` → chạy đúng test vừa sửa → chạy toàn bộ nhóm test liên quan → xem lại diff → commit và push lên branch của phân hệ.

## 7. Quy trình làm việc với Git

Mỗi thành viên làm trên branch riêng trong đúng repository cần sửa. Với nhánh unit, dùng quy ước `unit-<mã phân hệ>`; ví dụ phân hệ SES dùng `unit-ses`. Tạo và chuyển sang nhánh như sau:

```powershell
Set-Location C:\work\iTEST\itest_testing
git switch main
git pull --ff-only
git switch -c unit-ses
```

Trước khi commit, xem thay đổi và xác nhận không có file `.env`, credential, report lớn hoặc dữ liệu riêng tư:

```powershell
git status
git diff
```

Stage rõ file cần đưa lên, rồi commit và push:

```powershell
git add tests/unit/ses/ses004.spec.ts
git diff --cached
git commit -m "test(ses): add assigned unit cases"
git push -u origin unit-ses
```

Thay đường dẫn `git add` bằng đúng file test đã sửa. Tạo Pull Request từ branch đã push vào `main`, ghi loại test/phân hệ và lệnh kiểm tra đã chạy, xử lý review rồi mới merge theo quy trình nhóm. Không push trực tiếp lên `main` trừ khi quy định repo cho phép.

## 8. Các lệnh kiểm tra thường dùng

Chạy lệnh trong repository `itest_testing`:

```powershell
Set-Location C:\work\iTEST\itest_testing
npm run typecheck
npm run test:unit
npm run test:integration
```

Khi code xong một test, trước tiên chạy đúng file đó. Ví dụ với unit test `ses004`:

```powershell
Set-Location C:\work\iTEST\itest_testing
npm run test:unit -- --runInBand tests/unit/ses/ses004.spec.ts
```

Lệnh tương ứng để chạy một file integration hoặc system test:

```powershell
npm run test:integration -- --runInBand tests/integration/ses/ses001.spec.ts
npm run test:system -- tests/system/ses/ses001.spec.ts
```

Sau khi test mục tiêu đạt, chạy toàn bộ nhóm liên quan như `npm run test:unit` hoặc `npm run test:integration`. System test cần các dịch vụ/phần ứng dụng được cấu hình trong `.env.test` đang chạy. Nếu lỗi, ghi rõ lệnh, lỗi và điều kiện cần để tái hiện trong Pull Request.

Chạy các kiểm tra phù hợp với phạm vi thay đổi; nếu lệnh thất bại, ghi rõ lỗi và các bước tái hiện trong Pull Request.

## 9. Ghi nhớ

- Compose trong `itest_testing` khởi chạy hạ tầng **test** và AI API; nó không khởi chạy NestJS backend hoặc Next.js frontend.
- Không kết nối script reset/seed đến database production. Kiểm tra URL database trước khi thao tác dữ liệu.
- Không đưa `.env`, secret, token, ảnh khuôn mặt thật hoặc dữ liệu cá nhân vào commit, issue hay Pull Request.
- Nếu thay đổi nhiều repository, tạo commit/branch/PR riêng cho từng repository và liên kết các PR với nhau.

### Kiểm tra workspace và phiên bản nguồn

Từ thư mục itest_testing sau npm ci:

```powershell
npm run workspace:check
npm run workspace:versions
```

Lệnh thứ nhất kiểm tra ba Git repo cùng cấp, không clone hoặc thay đổi repo nguồn. Lệnh thứ hai ghi HEAD và trạng thái dirty vào reports/setup/source-versions.json. Chỉ cập nhật commit trong config/versions.json khi nhóm xác nhận baseline cần kiểm thử. CI ghi SHA checkout thực tế riêng trong artifact.
