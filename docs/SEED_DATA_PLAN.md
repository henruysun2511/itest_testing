# Kế hoạch dữ liệu seed iTEST

## Mục tiêu và căn cứ

Tài liệu này xác định dữ liệu nền dùng chung cho kiểm thử tích hợp/API, system bằng Playwright và các kịch bản hồi quy. Kế hoạch được đối chiếu với `docs/test-cases/01_Test_Conditions.xlsx`, các workbook 02–07 (unit, integration, system, security, performance, automation), `docs/test-cases/08_RTM.xlsx` và mô hình `itest_backend/prisma/schema.prisma`.

Unit test dùng mock/fixture riêng, không phụ thuộc seed cơ sở dữ liệu. Dữ liệu lỗi định dạng, dữ liệu trùng và payload biên nên được tạo ngay trong từng test; seed chỉ cung cấp các thực thể hợp lệ và các trạng thái đã tồn tại cần thiết để kiểm tra truy vấn, phân quyền và luồng nghiệp vụ. Danh mục Course/Department được RTM ghi ngoài phạm vi nghiệp vụ chính nhưng vẫn cần làm dữ liệu nền vì ExamSet phụ thuộc Course.

## Ma trận bộ dữ liệu

| Bộ | Dữ liệu cần có | Mục đích / testcase được phục vụ |
|---|---|---|
| Vai trò và tài khoản | Role ADMIN, TEACHER, STUDENT; tài khoản LOCAL hoạt động cho mỗi vai trò; thêm tài khoản inactive và tài khoản không có hồ sơ phụ | Đăng nhập, cấp quyền, chặn tài khoản, kiểm tra quyền quản trị/giảng viên/sinh viên và các trường hợp hồ sơ tùy chọn. Tài khoản trình duyệt ổn định: `admin`, `gv01`, `gv02`, `sv01`–`sv04`; mật khẩu phát triển/test `Passw0rd!`, lưu qua cùng hàm hash với ứng dụng. Không đưa credential thật vào repo sản phẩm. |
| Hồ sơ và danh mục | Profile cho người dùng giao diện; Department `CNTT`; Course `ITEST-101`; 2 giảng viên cùng khoa; ít nhất 4 sinh viên cùng khoa, một sinh viên khoa khác | Điều kiện join/hiển thị hồ sơ, quan hệ khoa–học phần–người dùng, giảng viên được/không được phân công và lọc dữ liệu theo phạm vi. |
| Bộ đề và đề thi | Một bộ đề chuẩn; đề `ACCEPTED`, `PENDING`, `REJECTED`; đề soft-deleted; đề chuẩn có mã `A01`, `B01`, nhiều Part, nhóm có/không có câu hỏi nhóm, các loại câu hỏi SINGLE_CHOICE, MULTIPLE_CHOICE, TRUE_FALSE, FILL_IN_THE_BLANK, ESSAY; answers và points | Danh sách/lọc/tìm kiếm, quyền xem và duyệt, chi tiết cấu trúc đề, đảo mã đề, chấm tự động/thủ công, đề bị xóa mềm. Dùng URL/objectKey giả ổn định; không cần gọi Cloudinary/AI. |
| Ca thi và phân công | Ca `NOT_STARTED` mở, ca `IN_PROGRESS`, `PAUSE`, `FINISHED`; ca khóa và ca yêu cầu camera; một ca có hai giám thị, một giảng viên ngoài phân công | Tạo/tra cứu ca, trạng thái trước khi đăng ký/vào thi, kiểm tra khóa, camera, SSE phòng và giới hạn quyền giám thị. Ngày giờ cố định tương đối theo UTC để tránh phụ thuộc ngày chạy. |
| Đăng ký dự thi | Cho ca chuẩn: REGISTERED chưa cấp quyền; REGISTERED được cấp quyền/PASSED; BLOCKED; BANNED; CANCELLED; trường hợp FAILED xác minh khuôn mặt; sinh viên chưa đăng ký | Thêm/hủy đăng ký, trạng thái và quyền vào thi, xác minh khuôn mặt, kiểm thử chặn và kiểm tra không có registration. Các hàng Excel import hợp lệ/lỗi được test tạo theo từng ca. |
| Lượt thi và câu trả lời | Sinh viên có attempt IN_PROGRESS, PAUSE, COMPLETED, DISCONNECTED; nhiều attempt của các sinh viên khác nhau; StudentAnswer đúng/sai/bỏ trống; Result NOT_GRADED/PUBLISHED; ResultGrading ASSIGNED/GRADING/COMPLETED, REVIEWER/FINAL_APPROVER | Vào thi lần đầu/tiếp tục, chống tạo lượt trùng theo `[studentId, examSessionId]`, lưu câu trả lời, tính điểm, duyệt và công bố kết quả. Ràng buộc uniqueness được giữ nguyên; không seed hai lượt cùng sinh viên cùng ca. |
| Giám sát và audit | FraudDetail cho TAB_SWITCHING, FACE_MISMATCH, NO_FACE_DETECTED; ExamSessionHandling WARNING và SUSPENSION; AuditLog cho thao tác thành công/thất bại nếu endpoint báo cáo audit được kiểm thử | Dashboard/chi tiết giám sát, đếm cảnh báo, xử lý vi phạm, lịch sử và phân trang. Không cần toàn bộ loại vi phạm trên mọi attempt. |
| Cấu hình | Một Setting singleton nếu luồng bootstrap/giao diện cần | Tránh lỗi thiếu cấu hình khi giao diện tải. Cấu hình ngoài phạm vi không mở rộng thành dữ liệu nghiệp vụ. |

## Phân tách seed và dữ liệu theo testcase

Seed dùng chung chỉ tạo kịch bản hợp lệ và các trạng thái được truy vấn ở nhiều test. Mỗi test tạo payload không hợp lệ (thiếu trường, UUID sai, độ dài ngoài giới hạn, tên trùng, mã ca trùng), dữ liệu concurrency, refresh token hết hạn/thu hồi và trạng thái cần chuyển đổi trong chính test để có thể xác định chính xác đầu vào và cleanup.

Không dùng dữ liệu ngẫu nhiên. Dùng mã định danh/email/code có namespace `seed-` hoặc `itest-`, tên đăng nhập cố định, thời gian cố định, objectKey giả và UUID cố định hoặc tra cứu theo unique key. Password hash phải tương thích AuthService. Không seed refresh token đang hiệu lực nếu test không chủ động kiểm soát vòng đời token.

## Thứ tự nạp và quan hệ

1. Role.
2. Department, sau đó Course.
3. Account và Profile; tạo Student/Teacher gắn Account và Department.
4. TeacherCourse.
5. ExamSet và Exam gắn creator, Course và bộ đề.
6. Part → QuestionGroup → Question → QuestionAnswer.
7. ExamSession gắn ExamSet và creator; sau đó ExamSessionTeacher.
8. ExamRegistration gắn ca thi; ExamAttempt gắn sinh viên, ca thi và đề; sau đó StudentAnswer, FraudDetail, Result, ResultGrading, ExamSessionHandling.
9. Setting và AuditLog khi cần.

Thực thể chỉ được upsert theo unique key thực tế trong schema. Với model không có unique business key, seed phải tra cứu theo namespace/code hoặc giữ ID cố định; không xóa toàn bộ database như một phần mặc định của seed.

## Yêu cầu triển khai

- `seedTestData()` phải idempotent: chạy nhiều lần cho cùng tập dữ liệu, không nhân bản hàng và không làm thay đổi các khóa duy nhất.
- Tất cả bản ghi phải liên kết đúng FK, thỏa enum và unique constraints trong Prisma. Không thêm cột `status` giả cho ExamSet: schema hiện không có cột này; testcase/ghi chú RTM có nêu lệch giữa yêu cầu và schema, cần để seed phản ánh schema hiện tại.
- Tách dữ liệu cấu hình (IDs, usernames, course/exam/session codes) thành constants để test/helper có thể tra cứu. Tạo một manifest hoặc export seed IDs để Playwright/API tests không hard-code UUID rải rác.
- Dùng Prisma transaction cho nhóm thao tác tạo quan hệ khi có thể. Tạo Redis key phụ trợ cho đáp án đề chỉ khi luồng integration cần; dữ liệu DB vẫn là nguồn chuẩn. Không gọi dịch vụ ngoài (Google, Gemini, face service, Cloudinary).
- Cung cấp cleanup riêng, chỉ xóa dữ liệu có namespace seed và theo thứ tự phụ thuộc ngược; cleanup không thuộc lệnh seed mặc định.
- Lệnh seed phải đọc đúng `.env.test`/DATABASE_URL của test runner và từ chối chạy nếu URL không trỏ đến database test đã cấu hình. Không chạy seed lên database dev/prod theo mặc định.

## Thứ tự triển khai đề xuất

1. Chốt fixture IDs/credentials và helpers upsert dựa trên schema hiện tại.
2. Seed vai trò, người dùng, khoa/học phần.
3. Seed bộ đề, đề nhiều dạng câu hỏi và các trạng thái duyệt.
4. Seed ca thi, phân công, registration và attempt/answer/result/monitoring.
5. Xuất các IDs đăng nhập/tra cứu cho Playwright và API tests; cập nhật `seed-database.ts` để nạp cấu hình đúng.
6. Khi triển khai code, xác minh bằng chạy seed hai lần và truy vấn số lượng/quan hệ; thêm test idempotency nếu được yêu cầu trong công việc triển khai.

## Lưu ý từ testcase cần giữ rõ

Test Conditions ghi nhận một số hành vi/thiết kế có thể lệch giữa SRS và mã hiện tại, ví dụ lọc soft-delete của ExamSet, trường trạng thái ExamSet không có trong schema, đăng ký có thể chưa kiểm tra mã sinh viên tồn tại, và quyền stream SSE. Seed không nên che khuất các lệch này bằng cách sửa dữ liệu theo kết quả mong đợi; giữ fixture cho phép tái hiện và testcase phải xác minh hành vi thực tế so với expected tương ứng.
