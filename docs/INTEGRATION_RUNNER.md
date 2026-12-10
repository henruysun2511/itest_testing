# Chạy Integration Test theo nhóm

Chạy từ thư mục gốc itest_testing, sau khi PostgreSQL test (5433), Redis test (6380), AI face service và Backend local (3000) đã hoạt động. Giữ nguyên file .env.test đang dùng; chỉ bổ sung các thiết lập cần thiết từ .env.example. Không sử dụng database, bucket, tài khoản hoặc credential production.

## Lệnh

| Lệnh npm run | Phạm vi |
| --- | --- |
| test:integration | Bộ Jest mặc định, giữ nguyên hành vi hiện có |
| test:integration:fault | 20 lượt kiểm thử sự cố DB/Redis và rollback |
| test:integration:db-fault | 12 lượt kiểm thử sự cố PostgreSQL |
| test:integration:redis-fault | 5 lượt kiểm thử sự cố Redis |
| test:integration:transaction | 3 lượt kiểm thử rollback bằng trigger |
| test:integration:ai | 4 ca nhận diện khuôn mặt có điều kiện |
| test:integration:external | 13 ca Supabase, Gemini/JSON, Cloudinary |
| test:integration:storage | 4 ca Supabase |
| test:integration:gemini | 5 ca Gemini/JSON |
| test:integration:cloudinary | 4 ca Cloudinary |
| test:integration:load | 3 ca tạo tải/dữ liệu lớn |
| test:integration:evidence | 2 ca đối chiếu bằng chứng k6 |
| test:integration:business | 1 ca quy tắc nghiệp vụ đã được xác nhận |
| test:integration:all | Bộ mặc định và 50 ca mở rộng đủ điều kiện |
| test:integration:check | Kiểm tra logic bộ điều phối, không cần dịch vụ |

Xem danh mục mà không chạy test:

    npm run test:integration:all -- --list

Chạy một job, ví dụ:

    npm run test:integration:ai -- --only=face-mismatch
    npm run test:integration:fault -- --only=postgres

Mỗi job được chạy trong tiến trình Jest riêng, tuần tự; chỉ cờ cần thiết cho job đó được bật. Runner kiểm tra cổng và đăng nhập tài khoản test thật trước mỗi job đủ điều kiện; sau fault kiểm tra phục hồi tối đa khoảng 30 giây. Nếu Backend vẫn không sẵn sàng, các job tiếp theo bị BLOCKED; hãy kiểm tra log và khởi động lại Backend. Biến môi trường của terminal có ưu tiên hơn .env.test; bộ điều phối không ghi vào .env.test. Lệnh test:integration cũ vẫn đọc các cờ theo cơ chế Jest hiện có.

## Điều kiện an toàn và fixture

- Fault: chỉ chạy trên môi trường test độc quyền, không chạy cùng suite khác. Lệnh fault (hoặc db-fault, redis-fault, transaction) là opt-in trực tiếp. Khi dùng all, phải đặt INTEGRATION_ALLOW_FAULT=yes mới cho phép các job fault. Test sẽ stop/start hoặc pause/unpause container test, hoặc tạo trigger lỗi. Không thực hiện trên môi trường dùng chung. Nếu ngắt giữa chừng, kiểm tra trạng thái container và trigger trước khi chạy tiếp; không reset DB để che lỗi. Backend PROJECT_STAGE=test ghi cảnh báo thật vào logs/app.log. ATT004-04 yêu cầu log Backend đọc được (runner tự dò ../itest_be/logs/app.log, hoặc khai báo ATT_BACKEND_LOG). QST002-05 và QST003-05 dùng trigger/sequence giới hạn theo bộ đề fixture, cần quyền CREATE FUNCTION/TRIGGER/SEQUENCE để kiểm tra lỗi thực sự sau khi giao dịch bắt đầu.
- Load: lệnh load là opt-in trực tiếp. Khi dùng all, đặt INTEGRATION_ALLOW_LOAD=yes nếu chấp nhận các job tạo 100–500 tài khoản/lượt thi và dữ liệu nháp. Không chạy cùng workload khác.
- AI: khai báo ảnh synthetic/được phép sử dụng và embedding 128 số thực do AI trích xuất từ ảnh tham chiếu. Xem SES_FACE_*, MON_FACE_*, SEC_FACE_*, ROM_FACE_* trong .env.example. Không tạo embedding ngẫu nhiên để thay thế. Với AI hoạt động bình thường đặt INTEGRATION_AI_MODE=real; SEC_FACE_OUTCOME=completed cho SEC007-01. Ca SEC007-01 cần chạy riêng cả completed và failed; một lượt đạt không chứng minh đủ hai nhánh. Đối với ROM001-04 và nhánh SEC007-01 failed, cấu hình Backend trỏ tới stub test trả HTTP 500, xác minh stub rồi đặt INTEGRATION_AI_MODE=stub-500, INTEGRATION_AI_STUB_CONFIRMED=yes và SEC_FACE_OUTCOME=failed cho job retention. Chạy riêng và khôi phục cấu hình AI thật trước khi chạy mặc định. Bộ điều phối không tự đổi endpoint Backend hoặc dựng stub.
- External: xác nhận các tài nguyên cloud riêng cho test rồi đặt INTEGRATION_ALLOW_EXTERNAL=yes. Storage yêu cầu EXM_TEST_STORAGE_BUCKET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY khớp cấu hình Backend; job expiry yêu cầu cả hai môi trường có SUPABASE_SIGNED_URL_EXPIRES_IN=60 và Backend đã restart. Gemini cần PDF/signed URL/JSON thực tế tùy job; URL hết hạn hoặc lỗi phải là fixture có kiểm soát. Một số test upload tạo object cloud, cần kiểm tra dọn dữ liệu test sau run. Gemini-save chỉ đọc JSON fixture và lưu đề local, không cần gọi cloud. Không commit file chứa signed URL hoặc credential.
- Evidence: chuẩn bị JSONL request thành công từ k6; đặt PERF_DRAFT_SESSION_ID và PERF_SUBMIT_SESSION_ID là UUID của hai ca thi test riêng, cùng đường dẫn PERF_DRAFT_OK_JSONL và PERF_SUBMIT_OK_JSONL. INTEGRATION_ALLOW_EVIDENCE=yes là xác nhận cho phép, đặc biệt job draft sẽ đóng ca thi đã chọn. Không dùng dữ liệu sản xuất hoặc tái sử dụng ca draft đã đóng.
- Business: BR-REG-004-04 đã được người yêu cầu dự án xác nhận: cấp/thu hồi quyền hàng loạt chỉ thay đổi REGISTERED. Runner tự bật REG_REGISTERED_ONLY_CONFIRMED=yes cho job business (kể cả all); vẫn giữ nguyên bộ mặc định. Pass chỉ khi assertion thực tế đạt.

Ví dụ PowerShell, chỉ khi bạn đã xác nhận môi trường test riêng và chấp nhận gây gián đoạn/tải:

    $env:INTEGRATION_ALLOW_FAULT = 'yes'
    $env:INTEGRATION_ALLOW_LOAD = 'yes'
    npm run test:integration:all
    Remove-Item Env:INTEGRATION_ALLOW_FAULT, Env:INTEGRATION_ALLOW_LOAD

## Báo cáo

Báo cáo local nằm trong reports/integration/runs/<timestamp-pid>/summary.json và các file <job>.jest.json. Không commit báo cáo có dữ liệu kiểm thử nhạy cảm.

- Exit 0: các job yêu cầu đã chạy đạt; chỉ đánh giá các assertion thực thi, không tự suy diễn đủ phạm vi thủ công/UI.
- Exit 1: có lỗi test hoặc runner không thu được báo cáo Jest.
- Exit 2: có job bị BLOCKED, thiếu điều kiện, hoặc cấu hình không hợp lệ. Lệnh all trả BLOCKED nếu còn ca thiếu môi trường/fixture hoặc chưa thực thi.
- Không cộng số skipped do Jest lọc tên test trong nhiều lượt chạy. Default vẫn ghi kết quả skipped gốc; mỗi job đích chỉ đếm assertion có ID khớp. Trạng thái job là kết quả thực thi, không phải kết luận nghiệm thu toàn bộ case (SEC007-01 có thêm trường variant và coverage).
- 50 ca mở rộng gồm một ca nghiệp vụ đã xác nhận và bảy ca harness mới. Các ca harness chỉ chạy khi cờ tương ứng được bật bởi runner; không còn placeholder hard-coded. Runtime phải được xác minh.

Số lượng dựa trên danh mục và baseline log 252 lượt (202 mặc định + 50 skipped); nếu suite thay đổi, cần đồng bộ danh mục trong scripts/run-integration.cjs và kiểm tra lại. Bộ điều phối không sửa assertion, không tự đánh dấu Pass lên Google Sheets/RTM.

## Bổ sung: chuẩn bị fixture, harness và bằng chứng thực thi

    npm run test:integration:check
    npm run test:integration:all -- --list
    npm run test:integration:preflight

Preflight kiểm tra TCP, đăng nhập thật vào Backend, tên/container Docker, các tiền điều kiện theo nhóm; READY không có nghĩa là Pass. Chạy riêng nếu đang xác minh các bản sửa:

    npm run test:integration:fault
    npm run test:integration:business
    npm run test:integration:harness

Harness gồm OAuth (4 ca, chỉ thay biên giao tiếp Google, dùng service/repository/DB thật, có trigger lỗi DB), RES004-04 (Nest riêng với PrismaService thật và spy count), MON001-04/05 (Playwright Chromium thật, Frontend local đang chạy). Có thể chạy riêng test:integration:oauth hoặc test:integration:browser. Cài Chromium bằng npx playwright install chromium. Browser harness nằm ngoài System Test để không đếm trùng.

### AI và PDF fixture

Chỉ sử dụng ảnh synthetic hoặc đã được phép. Với AI thật trên 8000, đặt INTEGRATION_ALLOW_FACE_FIXTURES=yes trong .env.test rồi chạy:

    npm run integration:fixtures

Script dùng ba ảnh face_register.jpg, face_ok.jpg, face_other.jpg (nếu chưa có, tìm trong `itest_face_fixtures.zip` do nhóm cấp và lưu local ở thư mục gốc; ZIP này không còn được commit), yêu cầu JPEG phù hợp giới hạn 50 KiB, gọi AI thật trích embedding 128 phần tử; tạo PDF synthetic 1/20 trang bằng pdf-lib. Không tạo embedding ngẫu nhiên. Có thể dùng --face hoặc --pdf riêng. File cấu hình local fixtures/integration/.local/fixtures.env được runner đọc trước .env.test và terminal; các cấu hình rõ ràng của người dùng vẫn ưu tiên. Không commit ảnh, embedding, signed URL hay báo cáo có dữ liệu nhạy cảm.

    npm run test:integration:ai

Để kiểm thử lỗi AI, mở terminal riêng:

    npm run integration:ai:stub

Stub chỉ lắng nghe 127.0.0.1:8001, trả HTTP 500 cho endpoint compare và không lưu ảnh. Đổi API_PY=http://127.0.0.1:8001 trong Backend .env, restart Backend, rồi trong .env.test đặt INTEGRATION_AI_MODE=stub-500, INTEGRATION_AI_STUB_CONFIRMED=yes, SEC_FACE_OUTCOME=failed. Chạy:

    npm run test:integration:ai -- --only=face-ai-500
    npm run test:integration:ai -- --only=face-retention

Sau đó khôi phục API_PY=http://localhost:8000, restart Backend, INTEGRATION_AI_MODE=real, INTEGRATION_AI_STUB_CONFIRMED=no, SEC_FACE_OUTCOME=completed. Không chạy default với stub.

### Cloud fixture

Trong .env.test xác nhận INTEGRATION_ALLOW_EXTERNAL=yes và EXM_TEST_STORAGE_BUCKET là bucket dành riêng cho kiểm thử, khớp Backend .env đang chạy PROJECT_STAGE=test. Không dùng cloud production. Script đọc credential local, không in ra hoặc commit; chỉ upload PDF synthetic dưới namespace riêng và theo dõi key để cleanup.

    npm run integration:fixtures -- --pdf
    npm run integration:fixtures:cloud
    npm run test:integration:external

Script tạo URL có chữ ký hợp lệ và hết hạn thật, gọi API Gemini thật để lấy parsed.json. EXM004-04 vẫn cần điều kiện lỗi AI có kiểm soát (không tự coi URL lỗi là đủ cho ba biến thể 503/timeout/non-JSON trong workbook). Storage expiry yêu cầu Backend và .env.test có SUPABASE_SIGNED_URL_EXPIRES_IN=60. Cloudinary phải trỏ tài nguyên/folder test riêng. Các ca đã chạy có thể phát hiện lỗi thật, không bảo đảm Pass.

    npm run integration:fixtures:cloud:cleanup

Cleanup chỉ xóa các object fixture được ghi trong manifest; kiểm tra thêm object do các test API tạo ra, không xóa toàn bộ bucket.

### Bằng chứng k6

Cài k6 local và xác nhận PERF_ALLOW_LOAD=YES, INTEGRATION_ALLOW_EVIDENCE=yes. Chạy:

    npm run test:integration:evidence:generate

Runner dùng đúng PT-PERF002-06 (750 thí sinh) và PT-PERF004-02 (500 thí sinh), chuyển các acknowledgment thật 2xx/success thành draft_ok.jsonl / submit_ok.jsonl; chạy IT-PERF002-02 / IT-PERF004-01 trước khi dọn fixture. Lưu journal, JSONL, Jest report và integration-evidence.json tại reports/performance. Không giả lập acknowledgment; exit code performance và integrity tách riêng. Đây là workload lớn và tốn thời gian; không chạy đồng thời bộ khác. Để all tự tạo bằng chứng, thêm INTEGRATION_GENERATE_K6_EVIDENCE=yes cùng hai cờ trên. Nếu không bật, runner dùng bằng chứng/session còn tồn tại do người dùng khai báo như trước.

Không thể gộp hai chế độ AI thật và stub trong một lần chạy nếu chưa đổi endpoint Backend. Cần đối chiếu report từng lần và hai nhánh SEC007-01. Các cập nhật mã nguồn chưa xác minh trên Docker local.
