# Kiểm thử tích hợp NFR-PERF

Chạy từ thư mục `itest_testing` với backend local cổng 3000, PostgreSQL `itest_test` cổng 5433, Redis cổng 6380 và dữ liệu seed. Ca nhập Excel dùng thư viện `xlsx` của `itest_fe`, cùng thư viện frontend dùng để đọc tệp.

```powershell
npm.cmd run test:integration -- --runInBand tests/integration/nfr-perf --json --outputFile=reports/integration/nfr-perf-results.json
```

`IT-PERF001-02` đo thời gian đọc Excel, chuyển sang JSON và nhận phản hồi API, với giới hạn 60 giây. Ca có username trùng lấy chính sách nhập cả lô hoặc từ chối cả lô làm tiêu chí, khớp cách backend kiểm tra trùng trước giao dịch.

`IT-PERF003-01` rút ngắn TTL heartbeat của lượt thử xuống một giây để chờ backend xử lý sự kiện hết hạn Redis thật. Thời gian lưu nháp, đóng ca 200 lượt và nhận thông báo SSE được in ra từ các lần đo đơn lẻ để ghi nhận, chưa dùng để đánh giá p95 hay SLA đóng ca 500 lượt.

## Ca phụ thuộc dữ liệu k6

Hai ca dưới đây được bỏ qua khi chưa có cả tệp và mã ca tương ứng. Cần dùng dữ liệu từ cùng một lượt chạy trên môi trường test local.

| Case | Lượt chạy nguồn | Biến môi trường |
| --- | --- | --- |
| `IT-PERF002-02` | `PT-PERF002-06` | `PERF_DRAFT_OK_JSONL`, `PERF_DRAFT_SESSION_ID` |
| `IT-PERF004-01` | `PT-PERF004-02` | `PERF_SUBMIT_OK_JSONL`, `PERF_SUBMIT_SESSION_ID` |

Các biến `*_SESSION_ID` dùng `examSessionId` trong PostgreSQL. Ca đối chiếu nháp gọi API đóng ca đã chỉ định, vì vậy cần giữ ca đó ở trạng thái `IN_PROGRESS` sau khi hoàn tất k6.

Mỗi dòng `draft_ok.jsonl` biểu diễn một thay đổi trong request được xác nhận 2xx. `timestamp` nhận epoch mili giây hoặc ISO 8601. Khi trùng timestamp cho cùng sinh viên và câu hỏi, dòng sau trong tệp được coi là bản cuối.

```json
{"examSessionId":"session-id","studentId":"student-id","questionId":"question-id","answer":["A","D"],"timestamp":1796790000000}
```

Mỗi dòng `submit_ok.jsonl` chứa `examSessionId`, `examAttemptId`, `answerCount` và mảng `answers` từ payload được xác nhận 2xx. Ca nguồn dùng 40 câu khác nhau. Mỗi phần tử `answers` chứa `questionId`, `answer` và có thể có `fileUrls`. Cần lưu giá trị từng câu để đối chiếu PostgreSQL, đồng thời xem báo cáo k6 và log backend cho các phản hồi lỗi của lượt chạy.

## IT-PERF002-01 kiểm thủ công

Sau `PT-PERF002-02`, truy vấn `exam_attempts` theo `exam_session_id` và nhóm theo `student_id`. Đối chiếu tập thí sinh có đúng một lượt với tập student ID vào thi thành công trong k6 và tập student ID từ sự kiện `STUDENT_JOINED` mà giám thị ghi được. Kiểm tra phản hồi của 50 thí sinh gửi yêu cầu trùng và log backend để xác nhận backend xử lý các yêu cầu trùng bằng phản hồi nghiệp vụ.
