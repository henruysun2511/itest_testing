# Cẩm nang danh mục test iTEST

> Danh mục được đối chiếu với các file hiện có trong `itest_testing/tests` ngày 09-12-2026. Chạy lệnh từ thư mục gốc repository.

## Chạy nhanh toàn bộ

Repository hiện chưa có một lệnh duy nhất chạy mọi cấp độ. Chạy từng bộ dưới đây; regression `full` hiện gộp các test SES ở unit, integration và system.

| Bộ test | Lệnh |
|---|---|
| Toàn bộ unit | `npm run test:unit -- --runInBand` |
| Toàn bộ integration | `npm run test:integration -- --runInBand` |
| Toàn bộ system | `npm run test:system` |
| Bảo mật (hiện chưa có file test) | `npm run test:security -- --runInBand --passWithNoTests` |
| Hiệu năng k6 smoke | `k6 run tests/performance/k6/smoke/smoke.js` |
| Regression đầy đủ đang cấu hình | `npm run test:regression -- full` |
| Bootstrap unit | `npm run test:bootstrap:unit` |
| Bootstrap system | `npm run test:bootstrap:system` |

### Chạy một file hoặc một test case

Jest lọc test bằng `-t` theo mã testcase hoặc đoạn tên trong `it(...)`; Playwright lọc bằng `-g`:

```powershell
npm run test:unit -- --runInBand tests/unit/ses/ses001.spec.ts
npm run test:unit -- --runInBand tests/unit/ses/ses001.spec.ts -t "UT-SES001-01"
npm run test:integration -- --runInBand tests/integration/ses/ses001.spec.ts -t "TC_SES_INT_001"
npm run test:system -- tests/system/ses/ses001.spec.ts -g "TC_SES_SYS_001"
```

Lệnh lọc theo testcase vẫn chạy các hook `beforeEach`/`afterEach` liên quan trong file.

Nếu Jest báo `spawn EPERM` hoặc môi trường không chuyển tiếp tham số sau `--`, chạy trực tiếp Jest ở chế độ tuần tự:

```powershell
npx jest --config config/jest/jest.unit.config.ts --runInBand tests/unit/ses/ses001.spec.ts -t "UT-SES001-01"
```

## Tổng quan theo cấp độ

| Cấp độ | Mã nguồn có test hiện tại | Số file | Số test |
|---|---|---:|---:|
| Unit | ATT, MON, NFR-PERF, REG, RES, ROM, SES | 29 | 227 |
| Integration | SES | 4 | 16 |
| System | SES | 1 | 1 |
| Security | Chưa có file `*.spec.ts`; thư mục phân hệ mới là placeholder | 0 | 0 |
| Performance | Một k6 smoke script; chưa có load/stress/soak/spike script | 1 script | 1 check |
| Regression | Smoke, critical, full; dùng lại các file unit/integration/system | 3 cấu hình | — |
| Bootstrap | Kiểm tra runner Jest/Playwright, tách khỏi test nghiệp vụ | 2 | 2 |

## 1. Unit

**Chạy toàn bộ:** `npm run test:unit -- --runInBand` (29 file, 227 testcase hiện có).

### ATT — Lượt làm bài

**Chạy toàn bộ phân hệ:** `npm run test:unit -- --runInBand tests/unit/att`

#### `tests/unit/att/att001.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/att/att001.spec.ts
```

**Các test trong file:**
- `UT-ATT001-01` — Sinh đúng biến thể theo mã đề, mã đầu giữ nguyên, các mã sau xác định và không đổi đề gốc
- `UT-ATT001-02` — shuffleExam xác định theo seed, an toàn với nhóm rỗng / phần không có nhóm
- `UT-ATT001-03` — Vào lại ca thi (DISCONNECTED) giữ nguyên thứ tự đề như lần vào đầu (BR-ATT-001-05)
- `UT-ATT001-04` — Kiểm tra đăng ký dự thi — phân biệt NotFound/BadRequest, so sánh mã SV không phân biệt hoa thường
- `UT-ATT001-05` — Xác thực khuôn mặt khi ca thi yêu cầu camera
- `UT-ATT001-06` — FaceVerificationService.verifyFace xử lý phản hồi / lỗi từ dịch vụ AI
- `UT-ATT001-07` — Từ chối vào thi khi đề không có mã đề hoặc bộ đề rỗng, không tạo lượt thi
- `UT-ATT001-08` — Repository chọn đề ngẫu nhiên và truy vấn đúng include (không lấy đáp án)
- `UT-ATT001-09` — Vào thi lần đầu tạo lượt thi đúng tham số rồi mới phát sự kiện STUDENT_JOINED
- `UT-ATT001-10` — Lỗi tạo lượt thi được ném ra ngoài, không phát sự kiện
- `UT-ATT001-11` — Từ chối vào thi khi lượt thi ở trạng thái không hợp lệ hoặc ca thi không IN_PROGRESS
- `UT-ATT001-12` — Vào lại khi đề cũ không còn trong bộ đề phải bị từ chối bằng ngoại lệ nghiệp vụ

#### `tests/unit/att/att002.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/att/att002.spec.ts
```

**Các test trong file:**
- `UT-ATT002-01` — toJoinExamSessionDetail chỉ trả về các trường được phép
- `UT-ATT002-02` — Truy vấn đề lấy mediaUrls ở phần và nhóm, không lấy đáp án, sắp xếp tăng dần
- `UT-ATT002-03` — Đảo đề giữ nguyên phân cấp phần → nhóm → câu và thứ tự lựa chọn
- `UT-ATT002-04` — getExamContent báo lỗi khi không có đề và trả cùng thứ tự cho cùng lượt thi
- `UT-ATT002-05` — getCachedSubmission trả null khi rỗng / lỗi Redis, trả answers khi có nháp
- `UT-ATT002-06` — saveDraft ghi hmset theo qid (phần tử sau ghi đè), đặt TTL khi > 0
- `UT-ATT002-07` — Thứ tự đề sau F5 (getExamContent) giống thứ tự lúc vào thi (BR-ATT-002-01)

#### `tests/unit/att/att003.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/att/att003.spec.ts
```

**Các test trong file:**
- `UT-ATT003-01` — saveDraft với changes rỗng không ghi Redis
- `UT-ATT003-02` — ExamDraftService.saveDraft bỏ qua toàn bộ phần tử không hợp lệ
- `UT-ATT003-03` — hmset dùng khóa qid đã trim, giá trị giữ nguyên nội dung gốc
- `UT-ATT003-04` — Từ chối lưu nháp khi ca thi không IN_PROGRESS hoặc mã ca thi rỗng
- `UT-ATT003-05` — Ràng buộc SaveDraftDto
- `UT-ATT003-06` — manualSaveStudentAnswers xử lý đăng ký, nháp, lượt thi và lưu DB
- `UT-ATT003-07` — StudentAnswerNormalizer chuẩn hóa, loại trùng và loại phần tử không hợp lệ
- `UT-ATT003-08` — Controller lấy studentId từ token, không lấy từ body
- `UT-ATT003-09` — Xóa đáp án (null / []) ghi đè đúng câu, giữ nguyên câu khác

#### `tests/unit/att/att004.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/att/att004.spec.ts
```

**Các test trong file:**
- `UT-ATT004-01` — getDraftAnswersByKey bỏ qua giá trị hỏng, trả [] khi rỗng/null
- `UT-ATT004-02` — Lỗi Redis được xử lý trong getDraftAnswersByKey (warn), getCachedSubmission trả null
- `UT-ATT004-03` — Vào lại lượt DISCONNECTED cập nhật IN_PROGRESS, dùng đề cũ và trả kèm nháp
- `UT-ATT004-04` — Nộp bài xong thì xóa nháp và thông báo đã nộp
- `UT-ATT004-05` — Cấp quyền thi lại xóa kết quả cũ, đổi đề, reset lượt thi và xóa nháp
- `UT-ATT004-06` — Controller lấy lượt thi theo studentId từ token
- `UT-ATT004-07` — TTL nháp = kết thúc ca + 2 giờ; TTL âm thì không đặt expire
- `UT-ATT004-08` — Cấp quyền thi lại từ chối các trường hợp không hợp lệ; chỉ còn đề cũ thì giữ đề cũ

#### `tests/unit/att/att005.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/att/att005.spec.ts
```

**Các test trong file:**
- `UT-ATT005-01` — Từ chối nộp bài khi lượt thi hoặc ca thi không IN_PROGRESS
- `UT-ATT005-02` — Lỗi finalize trả InternalServerError, không thông báo và không xóa nháp
- `UT-ATT005-03` — Cache đáp án hỏng/rỗng/không phải mảng thì lấy từ DB; cache hợp lệ thì dùng cache
- `UT-ATT005-04` — Chấm điểm chuẩn hóa hoa/thường, khoảng trắng, thứ tự và chuỗi CSV
- `UT-ATT005-05` — Câu tự luận (correctAnswer = []) không tính vào maxScore; dữ liệu trả lời rỗng/lỗi = 0 điểm
- `UT-ATT005-06` — Không có đáp án chuẩn ở cache lẫn DB thì NotFound và không ghi cache
- `UT-ATT005-07` — finalize cập nhật COMPLETED (+consumedTime nếu có) và upsert kết quả đúng trạng thái
- `UT-ATT005-08` — Lỗi lưu chi tiết câu trả lời phải làm nộp bài thất bại (CT-ATT005-10)
- `UT-ATT005-09` — Ràng buộc SubmitExamDto
- `UT-ATT005-10` — Câu tự luận có correctAnswer = [\'\'] không được tính vào maxScore / totalQuestions
- `UT-ATT005-11` — Thí sinh tự nộp bài phải ghi nhận consumedTime tại thời điểm nộp

#### `tests/unit/att/att006.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/att/att006.spec.ts
```

**Các test trong file:**
- `UT-ATT006-01` — pauseExamAttempt cộng dồn consumedTime đúng và thông báo PAUSE
- `UT-ATT006-02` — setPauseState chỉ cho phép chuyển trạng thái hợp lệ
- `UT-ATT006-03` — resumeExamAttempt đặt IN_PROGRESS + lastResumedAt, giữ nguyên consumedTime
- `UT-ATT006-04` — calculateNextConsumedTime theo trạng thái lượt thi
- `UT-ATT006-05` — SetPauseStateDto chuyển đổi chuỗi boolean và từ chối giá trị khác
- `UT-ATT006-06` — Heartbeat khôi phục lượt DISCONNECTED phải cộng thời gian đã làm trước khi mất kết nối
- `UT-ATT006-07` — Tạm dừng/tiếp tục ca thi từ chối khi trạng thái ca không hợp lệ
- `UT-ATT006-08` — Ràng buộc duration của CreateExamSessionDto

#### `tests/unit/att/att007.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/att/att007.spec.ts
```

**Các test trong file:**
- `UT-ATT007-01` — Heartbeat đầu tiên tạo khóa hiện diện với IP hiện tại
- `UT-ATT007-02` — Cùng IP, lượt IN_PROGRESS chỉ gia hạn TTL
- `UT-ATT007-03` — Lượt DISCONNECTED được khôi phục IN_PROGRESS và thông báo
- `UT-ATT007-04` — Đổi IP ghi nhận IP_CHANGED; nếu reportFraud lỗi thì warn và vẫn khôi phục lượt
- `UT-ATT007-05` — Hết hạn khóa hiện diện chỉ xử lý lượt IN_PROGRESS
- `UT-ATT007-06` — reportFraud tăng warningCount và tính fraudLevel theo ngưỡng
- `UT-ATT007-07` — onModuleInit chịu lỗi khởi tạo và bỏ qua thông điệp không liên quan
- `UT-ATT007-08` — Heartbeat cho lượt không tồn tại / đã hoàn thành phải bị từ chối, không tạo khóa
- `UT-ATT007-09` — Nhịp heartbeat đầu tiên sau khi mất kết nối phải khôi phục lượt DISCONNECTED
- `UT-ATT007-10` — Đổi IP chỉ ghi 1 vi phạm và cập nhật IP mới vào khóa hiện diện

### MON — Giám sát

**Chạy toàn bộ phân hệ:** `npm run test:unit -- --runInBand tests/unit/mon`

#### `tests/unit/mon/mon001.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/mon/mon001.spec.ts
```

**Các test trong file:**
- `UT-MON001-01` — Bộ lọc status / fraudLevel chỉ nhận đúng giá trị enum
- `UT-MON001-02` — Ràng buộc phân trang page / limit và thuộc tính skip
- `UT-MON001-03` — findManyByExamSessionId trả dữ liệu và meta phân trang đúng
- `UT-MON001-04` — countByExamSessionIdWithFilters dựng điều kiện where theo bộ lọc
- `UT-MON001-05` — SSE chỉ gửi sự kiện vi phạm đến đúng ca thi; hủy đăng ký giảm subscriber

#### `tests/unit/mon/mon002.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/mon/mon002.spec.ts
```

**Các test trong file:**
- `UT-MON002-01` — Thiếu ảnh hoặc ảnh vượt 50 KB thì bỏ qua, không đưa vào hàng đợi
- `UT-MON002-02` — Lượt thi không tồn tại / không IN_PROGRESS thì bỏ qua êm, ghi warn
- `UT-MON002-03` — Ảnh hợp lệ được đưa vào hàng đợi đúng payload và trả về ngay
- `UT-MON002-04` — Lỗi hàng đợi không làm gián đoạn bài thi và không tạo vi phạm
- `UT-MON002-05` — Kết quả CONFIRMED / NEEDS_REVIEW không ghi vi phạm
- `UT-MON002-06` — Kết quả REJECTED ghi vi phạm FACE_MISMATCH với occurredAt từ job
- `UT-MON002-07` — Không có ảnh đăng ký thì bỏ qua; lỗi dịch vụ AI được ném lại để BullMQ thử lại
- `UT-MON002-08` — FaceVerificationService.verifyFace ánh xạ phản hồi / lỗi dịch vụ AI
- `UT-MON002-09` — Ràng buộc VerifyFacePeriodicallyDto
- `UT-MON002-10` — Producer đẩy job face-verification với cấu hình thử lại
- `UT-MON002-11` — Lượt thi đã kết thúc khi ghi vi phạm thì job kết thúc êm, không thử lại

#### `tests/unit/mon/mon003.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/mon/mon003.spec.ts
```

**Các test trong file:**
- `UT-MON003-01` — Tăng warningCount và ánh xạ fraudLevel theo ngưỡng
- `UT-MON003-02` — Chỉ NETWORK_DISRUPTION chuyển lượt sang DISCONNECTED
- `UT-MON003-03` — Từ chối ghi vi phạm khi lượt không tồn tại hoặc không IN_PROGRESS
- `UT-MON003-04` — Lỗi SSE sau khi commit không làm hỏng kết quả ghi vi phạm
- `UT-MON003-05` — Lỗi giao dịch được ném ra, không gửi thông báo vi phạm
- `UT-MON003-06` — Ràng buộc ReportFraudDto (whitelist + forbidNonWhitelisted)
- `UT-MON003-07` — Heartbeat xử lý IP thay đổi, cùng IP, khóa mới; đổi IP chỉ ghi 1 vi phạm
- `UT-MON003-08` — Hai vi phạm đồng thời phải tăng warningCount nguyên tử (không mất cập nhật)
- `UT-MON003-09` — warningCount vượt ngưỡng chỉ giữ mức HIGH, không tự nộp bài / đình chỉ

#### `tests/unit/mon/mon004.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/mon/mon004.spec.ts
```

**Các test trong file:**
- `UT-MON004-01` — Chỉ lập quyết định khi ca thi IN_PROGRESS
- `UT-MON004-02` — Giám thị không được phân công bị từ chối Forbidden
- `UT-MON004-03` — Thí sinh không có lượt thi trong ca thì NotFound
- `UT-MON004-04` — Loại quyết định ánh xạ đúng trạng thái lượt thi
- `UT-MON004-05` — Lưu quyết định WARNING đủ dữ liệu, thông báo thí sinh sau khi commit
- `UT-MON004-06` — Lỗi P2025 khi đổi trạng thái được ném ra, không thông báo
- `UT-MON004-07` — Mã lượt thi trên đường dẫn phải thuộc đúng thí sinh/ca thi (BR-MON-004-03)
- `UT-MON004-08` — Ràng buộc CreateExamSessionHandlingDto (whitelist + forbidNonWhitelisted)
- `UT-MON004-09` — FraudDetailService.findById ánh xạ chi tiết vi phạm, chịu dữ liệu thiếu
- `UT-MON004-10` — FraudDetailRepository.countWithSearch dựng điều kiện where theo bộ lọc
- `UT-MON004-11` — findAll ánh xạ danh sách quyết định và meta phân trang
- `UT-MON004-12` — Không đổi trạng thái lượt đã COMPLETED / TRANSFERRED

### NFR-PERF — Hiệu năng

**Chạy toàn bộ phân hệ:** `npm run test:unit -- --runInBand tests/unit/nfr-perf`

#### `tests/unit/nfr-perf/perf003.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/nfr-perf/perf003.spec.ts
```

**Các test trong file:**
- `UT-PERF003-01` — Bỏ qua thay đổi không hợp lệ, lưu nháp và đặt TTL khi hợp lệ

#### `tests/unit/nfr-perf/perf004.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/nfr-perf/perf004.spec.ts
```

**Các test trong file:**
- `UT-PERF004-01` — Lỗi lưu câu trả lời phải được chuyển tiếp, không ghi kết quả thành công
- `UT-PERF004-02` — Không đóng ca khi A3 thất bại, đóng ca khi cả 5 lượt thành công
- `UT-PERF004-03` — Giới hạn tối đa 10 tác vụ đồng thời khi thu bài 250 lượt

### REG — Đăng ký và giám thị

**Chạy toàn bộ phân hệ:** `npm run test:unit -- --runInBand tests/unit/reg`

#### `tests/unit/reg/reg001.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/reg/reg001.spec.ts
```

**Các test trong file:**
- `UT-REG001-01` — kiểm tra ca ở trạng thái NOT_STARTED và tạo danh sách đăng ký một lần
- `UT-REG001-02` — truyền lỗi khi ca thi không hợp lệ và không lưu đăng ký
- `UT-REG001-03` — ensureExamSessionValid từ chối ca không tồn tại hoặc sai trạng thái, chấp nhận trạng thái đúng
- `UT-REG001-04` — kiểm tra các trường bắt buộc và ngày theo định dạng ISO
- `UT-REG001-05` — chuyển đăng ký hiện có sang trạng thái CANCELLED
- `UT-REG001-06` — từ chối hủy đăng ký sau khi thí sinh đã bắt đầu làm bài
- `UT-REG001-07` — chuyển ngày sinh trước khi lưu và giữ mặc định DB

#### `tests/unit/reg/reg002.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/reg/reg002.spec.ts
```

**Các test trong file:**
- `UT-REG002-01` — ánh xạ mã sinh viên đã chuẩn hóa và trả về thông tin phân trang chính xác
- `UT-REG002-02` — kiểm tra trạng thái và chuẩn hóa chiều sắp xếp
- `UT-REG002-03` — tính tổng số trang và cờ điều hướng kể cả khi không có kết quả
- `UT-REG002-04` — list và count dùng cùng bộ lọc SQL
- `UT-REG002-05` — count lọc ba cột và chuyển bigint thành number

#### `tests/unit/reg/reg003.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/reg/reg003.spec.ts
```

**Các test trong file:**
- `UT-REG003-01` — từ chối DTO phân công rỗng hoặc chứa mã không phải UUID
- `UT-REG003-02` — loại mã giám thị trùng và trả về số phân công đã tạo
- `UT-REG003-03` — từ chối phân công đã tồn tại và không tạo bản ghi mới
- `UT-REG003-04` — từ chối giám thị bị trùng lịch và không tạo phân công
- `UT-REG003-05` — từ chối ca thi hoặc giám thị không hợp lệ trước khi tạo phân công
- `UT-REG003-06` — phân biệt ca không tồn tại, sai trạng thái, người dùng không phải giám thị và giám thị chưa được phân công
- `UT-REG003-07` — yêu cầu ca thi tồn tại trước khi lấy danh sách phân công
- `UT-REG003-08` — xóa phân công theo quy tắc nghiệp vụ

#### `tests/unit/reg/reg004.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/reg/reg004.spec.ts
```

**Các test trong file:**
- `UT-REG004-01` — chuyển chuỗi true/false đã cắt khoảng trắng thành boolean và từ chối giá trị sai
- `UT-REG004-02` — cắt khoảng trắng và kiểm tra mã sinh viên
- `UT-REG004-03` — cấp và thu hồi quyền truy cập cá nhân với đúng giá trị boolean
- `UT-REG004-04` — cấp và thu hồi quyền hàng loạt cho toàn bộ ca thi
- `UT-REG004-05` — từ chối đăng ký bị khóa, hủy hoặc ca PAUSE
- `UT-REG004-06` — kiểm tra ca đang diễn ra và đăng ký hợp lệ
- `UT-REG004-07` — quyền truy cập không vượt qua trạng thái ca hoặc đăng ký

### RES — Kết quả và chấm thi

**Chạy toàn bộ phân hệ:** `npm run test:unit -- --runInBand tests/unit/res`

#### `tests/unit/res/res001.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/res/res001.spec.ts
```

**Các test trong file:**
- `UT-RES001-01` — từ chối mã câu trùng
- `UT-RES001-02` — so khớp tổng điểm sau làm tròn
- `UT-RES001-03` — kiểm tra DTO chấm tự luận
- `UT-RES001-04` — chỉ chuyển ASSIGNED sang GRADING
- `UT-RES001-05` — từ chối thiếu mã giảng viên hoặc sai phân công
- `UT-RES001-06` — chỉ người duyệt cuối công bố kết quả
- `UT-RES001-07` — không cho điểm vượt điểm tối đa
- `UT-RES001-08` — không chấm lại hoặc duyệt trước phúc khảo
- `UT-RES001-09` — công bố tổng điểm tự động và tự luận
- `UT-RES001-10` — chấm một lựa chọn và đúng sai
- `UT-RES001-11` — chấm nhiều lựa chọn không tính điểm từng phần
- `UT-RES001-12` — chấm câu điền khuyết
- `UT-RES001-13` — tổng hợp điểm, bỏ tự luận và xử lý dữ liệu biên

#### `tests/unit/res/res002.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/res/res002.spec.ts
```

**Các test trong file:**
- `UT-RES002-01` — loại trùng và tạo đủ phân công
- `UT-RES002-02` — từ chối các phân công không hợp lệ
- `UT-RES002-03` — điều chuyển giảng viên và các nhánh từ chối
- `UT-RES002-04` — BR-RES-002-06 đề xuất không điều chuyển khi đang chấm hoặc đã chấm
- `UT-RES002-05` — kiểm tra DTO phân công, điều chuyển và tìm kiếm
- `UT-RES002-06` — RolesGuard áp dụng metadata vai trò
- `UT-RES002-07` — danh sách công việc theo giảng viên và phân trang

#### `tests/unit/res/res003.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/res/res003.spec.ts
```

**Các test trong file:**
- `UT-RES003-01` — nộp bài có và không có tự luận
- `UT-RES003-02` — kiểm tra quyền xem bảng điểm công bố
- `UT-RES003-03` — trích xuất điểm tổng từ JSON
- `UT-RES003-04` — lỗi công bố được chuyển tiếp ra ngoài giao dịch

#### `tests/unit/res/res004.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/res/res004.spec.ts
```

**Các test trong file:**
- `UT-RES004-01` — xây dựng điều kiện tìm kiếm theo từng bộ lọc
- `UT-RES004-02` — phân trang và sắp xếp theo điểm tổng
- `UT-RES004-03` — kiểm tra DTO tìm kiếm và phân trang
- `UT-RES004-04` — ánh xạ chi tiết và điểm tổng danh sách

#### `tests/unit/res/res005.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/res/res005.spec.ts
```

**Các test trong file:**
- `UT-RES005-01` — ánh xạ kết quả sinh viên và danh sách rỗng
- `UT-RES005-02` — từ chối tài khoản không phải sinh viên hoặc thiếu mã
- `UT-RES005-03` — giới hạn phạm vi truy vấn theo studentId
- `UT-RES005-04` — chấm điền khuyết tiếng Việt và câu không có điểm

### ROM — Phòng thi trực tuyến

**Chạy toàn bộ phân hệ:** `npm run test:unit -- --runInBand tests/unit/rom`

#### `tests/unit/rom/rom001.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/rom/rom001.spec.ts
```

**Các test trong file:**
- `UT-ROM001-01` — tham gia lần đầu tạo lượt thi và phát sự kiện
- `UT-ROM001-02` — kết nối lại giữ lượt thi, đề cũ và bài nháp
- `UT-ROM001-03` — từ chối lượt thi sai trạng thái
- `UT-ROM001-04` — từ chối ca không tồn tại hoặc không diễn ra
- `UT-ROM001-05` — cô lập sự kiện giữa ca thi và thí sinh
- `UT-ROM001-06` — hủy theo dõi và đóng kênh ca thi
- `UT-ROM001-07` — đóng ca thi giải phóng cả kênh giám thị và thí sinh
- `UT-ROM001-08` — không phát sự kiện khi tạo lượt thi thất bại
- `UT-ROM001-09` — kiểm tra MIME và dung lượng ảnh

#### `tests/unit/rom/rom002.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/rom/rom002.spec.ts
```

**Các test trong file:**
- `UT-ROM002-01` — tạm dừng cộng dồn thời gian trước khi phát sự kiện
- `UT-ROM002-02` — từ chối lượt thi không tồn tại hoặc sai trạng thái
- `UT-ROM002-03` — tiếp tục lượt thi PAUSE hoặc DISCONNECTED
- `UT-ROM002-04` — từ chối thu bài khi đăng ký hoặc lượt thi không hợp lệ
- `UT-ROM002-05` — thu bài đang tạm dừng, phát kết quả và xóa bài nháp
- `UT-ROM002-06` — kiểm tra DTO thu bài
- `UT-ROM002-07` — cấp thi lại, kiểm tra điều kiện và dọn dữ liệu cũ
- `UT-ROM002-08` — tính thời gian đúng tại các giá trị biên
- `UT-ROM002-09` — kiểm tra DTO tìm kiếm lượt thi và phân trang

#### `tests/unit/rom/rom003.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/rom/rom003.spec.ts
```

**Các test trong file:**
- `UT-ROM003-01` — chỉ phát sự kiện sau khi cập nhật trạng thái thành công
- `UT-ROM003-02` — tạm dừng ca thi hợp lệ trong giao dịch
- `UT-ROM003-03` — tiếp tục ca thi PAUSE và dùng cùng thời điểm resumedAt
- `UT-ROM003-04` — heartbeat tạo presence, khôi phục kết nối và phát hiện đổi IP
- `UT-ROM003-05` — chỉ xử lý hết presence khi lượt thi đang diễn ra
- `UT-ROM003-06` — phát cảnh báo 15 và 5 phút có timestamp
- `UT-ROM003-07` — 100 người theo dõi nhận sự kiện và được giải phóng
- `UT-ROM003-08` — gửi sự kiện tới kênh vắng không tạo kênh mới hoặc làm nhiễu ca khác
- `UT-ROM003-09` — thời gian tạm dừng không được cộng vào thời gian làm bài

### SES — Ca thi

**Chạy toàn bộ phân hệ:** `npm run test:unit -- --runInBand tests/unit/ses`

#### `tests/unit/ses/ses001.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/ses/ses001.spec.ts
```

**Các test trong file:**
- `UT-SES001-01` — Tạo ca thi trong transaction, ghi createdBy và cache đáp án lên Redis
- `UT-SES001-02` — Loại bỏ mã giám thị trùng lặp và lưu phân công trong transaction
- `UT-SES001-03` — Từ chối tạo ca thi khi bộ đề chưa có đề thi
- `UT-SES001-04` — Kiểm tra ràng buộc CreateExamSessionDto với dữ liệu hợp lệ và lỗi
- `UT-SES001-05` — Từ chối tạo hàng loạt ca thi khi danh sách rỗng hoặc undefined
- `UT-SES001-06` — Từ chối toàn bộ danh sách nếu một bộ đề chưa có đề thi
- `UT-SES001-07` — Tạo đủ ca thi hàng loạt, loại trùng giám thị và TTL theo ca muộn nhất
- `UT-SES001-08` — Trả về đúng lỗi khi transaction tạo ca thi thất bại
- `UT-SES001-09` — Từ chối tạo ca thi có ngày trong quá khứ

#### `tests/unit/ses/ses002.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/ses/ses002.spec.ts
```

**Các test trong file:**
- `UT-SES002-01` — trả phân trang từ danh sách và count
- `UT-SES002-02` — repository dựng điều kiện lọc UTC, search, status và sort
- `UT-SES002-03` — validate ranh giới phân trang, ngày, trạng thái, sort và whitelist
- `UT-SES002-04` — tra cứu theo sinh viên và từ chối khi thiếu studentCode
- `UT-SES002-05` — kiểm tra định danh phiên đăng nhập và bỏ qua role không hỗ trợ
- `UT-SES002-06` — giảng viên được tra cứu theo mã giảng viên và học phần
- `UT-SES002-07` — trả tóm tắt ca thi, từ chối khi không tồn tại
- `UT-SES002-08` — danh sách rút gọn chỉ trả ID và mã theo thứ tự repository

#### `tests/unit/ses/ses003.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/ses/ses003.spec.ts
```

**Các test trong file:**
- `UT-SES003-01` — từ chối khi yêu cầu camera nhưng không gửi ảnh
- `UT-SES003-02` — xử lý ảnh chưa đăng ký, không khớp và khớp
- `UT-SES003-03` — không yêu cầu xác minh khuôn mặt khi camera tắt
- `UT-SES003-04` — từ chối session, registration hoặc attempt không hợp lệ
- `UT-SES003-05` — chuẩn hóa boolean cho LockStateDto
- `UT-SES003-06` — cập nhật trạng thái khóa/mở khóa
- `UT-SES003-07` — ca đang diễn ra nhưng bị khóa không được vào lần đầu
- `UT-SES003-08` — thời gian dùng được tính bởi ExamAttemptService theo status và lastResumedAt
- `UT-SES003-09` — cache miss tải đáp án từ DB, tính điểm và cache lại

#### `tests/unit/ses/ses004.spec.ts`

**Chạy cả file:**

```powershell
npm run test:unit -- --runInBand tests/unit/ses/ses004.spec.ts
```

**Các test trong file:**
- `UT-SES004-01` — cập nhật trạng thái rồi phát SSE
- `UT-SES004-02` — từ chối chuyển trạng thái sai quy trình
- `UT-SES004-03` — validate status và pause DTO
- `UT-SES004-04` — pause cập nhật attempt và ca trong transaction, phát sự kiện
- `UT-SES004-05` — từ chối pause/close/resume khi ca không ở trạng thái phù hợp
- `UT-SES004-06` — đóng attempts trước khi đánh dấu FINISHED và đóng SSE
- `UT-SES004-07` — không đóng session nếu một attempt lỗi
- `UT-SES004-08` — không phát resumed event khi transaction lỗi
- `UT-SES004-09` — từ chối chuyển ngược hoặc bỏ qua trạng thái

## 2. Integration

**Chạy toàn bộ:** `npm run test:integration -- --runInBand` (4 file, 16 testcase).

**Chạy toàn bộ integration SES và xuất kết quả JSON:**

```powershell
npx jest --config config/jest/jest.integration.config.ts --runInBand --verbose --json --outputFile=reports/integration/ses-results.json tests/integration/ses
```

File JSON được ghi tại `reports/integration/ses-results.json`, gồm trạng thái suite và testcase để lưu trữ hoặc dùng làm báo cáo.

SES có 19 testcase trong 4 file: 16 ca chạy mặc định và 3 ca tùy điều kiện. Ba ca PostgreSQL và ca AI cần chạy riêng như dưới đây. Chạy từ thư mục `itest_testing`, bảo đảm môi trường test và backend đã sẵn sàng. Không chạy song song các ca này.

| Mã | Tình huống | Lệnh chạy riêng |
|---|---|---|
| `IT-SES001-04` | PostgreSQL từ chối khóa ngoại, xác minh rollback; chạy mặc định, không cần biến bật lỗi | `npx jest --config config/jest/jest.integration.config.ts --runInBand --verbose --json --outputFile=reports/integration/it-ses001-04-postgres-fk.json tests/integration/ses/ses001.spec.ts -t "IT-SES001-04"` |
| `IT-SES002-05` | Mô phỏng PostgreSQL dừng khi tra cứu; chỉ local `itest_test_postgres` | `$env:SES_DB_FAULT = "yes"; npx jest --config config/jest/jest.integration.config.ts --runInBand --verbose --json --outputFile=reports/integration/it-ses002-05-postgres.json tests/integration/ses/ses002.spec.ts -t "IT-SES002-05"; Remove-Item Env:SES_DB_FAULT` |
| `IT-SES003-05` | Mô phỏng PostgreSQL dừng khi khóa ca; chỉ local `itest_test_postgres` | `$env:SES_DB_FAULT = "yes"; npx jest --config config/jest/jest.integration.config.ts --runInBand --verbose --json --outputFile=reports/integration/it-ses003-05-postgres.json tests/integration/ses/ses003.spec.ts -t "IT-SES003-05"; Remove-Item Env:SES_DB_FAULT` |
| `IT-SES003-01` | Xác thực khuôn mặt qua AI thật; cần 2 ảnh và embedding JSON 128 số | Xem lệnh PowerShell đầy đủ trong [`SES_INTEGRATION_MANUAL.md`](SES_INTEGRATION_MANUAL.md#it-ses003-01--xác-thực-khuôn-mặt-qua-dịch-vụ-ai-thật). |

Hai ca ngắt PostgreSQL tự kiểm tra container, tên database và cổng trước khi dừng DB, rồi luôn thử khởi động lại trong `finally`. Không bật `SES_DB_FAULT` trên CI hoặc DB dùng chung. Khi chạy lệnh có `;`, nếu Jest thất bại PowerShell vẫn thực thi bước xóa biến môi trường.

#### `tests/integration/ses/ses001.spec.ts`

**Chạy cả file:**

```powershell
npm run test:integration -- --runInBand tests/integration/ses/ses001.spec.ts
```

**Các test trong file:**
- `IT-SES001-01` — Tạo ca thi, phân công giám thị và cache đáp án
- `IT-SES001-02` — Từ chối mã ca thi trùng
- `IT-SES001-03` — Tạo hàng loạt không hợp lệ phải từ chối toàn bộ
- `IT-SES001-04` — Rollback khi phân công giám thị lỗi khóa ngoại

Chạy riêng `IT-SES001-04` bằng lệnh trong bảng các ca PostgreSQL ở trên.

#### `tests/integration/ses/ses002.spec.ts`

**Chạy cả file:**

```powershell
npm run test:integration -- --runInBand tests/integration/ses/ses002.spec.ts
```

**Các test trong file:**
- `IT-SES002-01` — Lọc kết hợp và đối chiếu PostgreSQL
- `IT-SES002-02` — Hợp đồng tìm kiếm examSessionCode của Frontend
- `IT-SES002-03` — Danh sách ca thi của sinh viên
- `IT-SES002-04` — Giảng viên lọc ca theo học phần
- `IT-SES002-05` — Lỗi PostgreSQL khi tra cứu (chỉ chạy bật `SES_DB_FAULT=yes`)

#### `tests/integration/ses/ses003.spec.ts`

**Chạy cả file:**

```powershell
npm run test:integration -- --runInBand tests/integration/ses/ses003.spec.ts
```

**Các test trong file:**
- `IT-SES003-01` — Xác thực khuôn mặt qua AI thật (cần fixture và dịch vụ AI)
- `IT-SES003-02` — Khóa, mở khóa, dữ liệu sai và mã ca không tồn tại
- `IT-SES003-03` — Ca khóa từ chối người mới nhưng cho người đang thi lưu nháp
- `IT-SES003-04` — TTL đáp án và chấm điểm khi cache miss
- `IT-SES003-05` — Lỗi PostgreSQL khi khóa ca không làm đổi trạng thái (chỉ chạy bật `SES_DB_FAULT=yes`)

#### `tests/integration/ses/ses004.spec.ts`

**Chạy cả file:**

```powershell
npm run test:integration -- --runInBand tests/integration/ses/ses004.spec.ts
```

**Các test trong file:**
- `IT-SES004-02` — Tạm dừng và tiếp tục cập nhật thời gian và SSE
- `IT-SES004-03` — Đóng ca thu đủ ba bài, lưu điểm, xóa nháp và kết thúc SSE
- `IT-SES004-04` — Thu bài thất bại một phần và thử đóng lại
- `IT-SES004-05` — Từ chối chuyển trạng thái trái luồng
- `IT-SES004-06` — Pause/resume đồng bộ lưu nháp, nộp bài và SSE

## 3. System

**Chạy toàn bộ:** `npm run test:system` (1 file, 1 testcase).

#### `tests/system/ses/ses001.spec.ts`

**Chạy cả file:**

```powershell
npm run test:system -- tests/system/ses/ses001.spec.ts
```

**Các test trong file:**
- TC_SES_SYS_001: Admin đăng nhập và xem được danh sách ca thi đã seed

## 4. Security

Chưa có file `*.spec.ts` trong `tests/security/`; các thư mục ACC, ATT, EXM, MON, NFR-SEC, QST, REG, RES, ROM, SES và ZAP mới là placeholder. Lệnh dưới đây cho phép Jest kết thúc thành công khi chưa có test; điều đó không có nghĩa là security test đã chạy.

```powershell
npm run test:security -- --runInBand --passWithNoTests
```

## 5. Performance

### Unit test hiệu năng (NFR-PERF)

Hai file NFR-PERF nằm trong bộ unit. Chạy riêng:

```powershell
npm run test:unit -- --runInBand tests/unit/nfr-perf
```

### k6 smoke

`tests/performance/k6/smoke/smoke.js` gửi request chưa xác thực tới `GET /exam-sessions` và kiểm tra HTTP 401. Mặc định backend là `http://127.0.0.1:3000/api/v1`:

```powershell
k6 run tests/performance/k6/smoke/smoke.js
$env:BACKEND_URL = "http://localhost:3000/api/v1"
k6 run tests/performance/k6/smoke/smoke.js
```

Load, stress, soak, spike và Lighthouse hiện chỉ có thư mục placeholder, chưa có script thực thi.

## 6. Regression

Regression runner nhận `smoke`, `critical` hoặc `full`:

```powershell
npm run test:regression -- smoke
npm run test:regression -- critical
npm run test:regression -- full
```

| Suite | Unit | Integration | System |
|---|---|---|---|
| smoke | `ses004.spec.ts` | — | — |
| critical | `ses001.spec.ts`, `ses004.spec.ts` | `ses001.spec.ts` | — |
| full | `ses001`–`ses004.spec.ts` | `ses001.spec.ts` | `ses001.spec.ts` |

Danh sách file chuẩn xem trong `tests/regression/{smoke,critical,full}.json`. Regression hiện chỉ bao phủ SES.

## 7. Bootstrap runner

Hai test kiểm tra cấu hình runner, không phải testcase nghiệp vụ:

| File | Lệnh | Test |
|---|---|---|
| `tests/bootstrap/bootstrap.unit.spec.ts` | `npm run test:bootstrap:unit` | đọc cấu hình môi trường và path aliases |
| `tests/bootstrap/bootstrap.system.spec.ts` | `npm run test:bootstrap:system` | Bootstrap Playwright Runner |

## Quy ước cập nhật cẩm nang

Khi thêm hoặc đổi test, cập nhật danh mục cùng thay đổi mã nguồn: giữ mã testcase trong tên `it(...)`, kiểm tra lại lệnh chạy file và chỉ ghi các suite có file thực thi. Thư mục placeholder không được tính là test đã triển khai.
