# Cẩm nang danh sách test

> Danh mục test trong repository `itest_testing`. Chạy các lệnh từ thư mục gốc `itest_testing`. Hiện phần chi tiết được lập cho **Unit → SES**; các cấp độ khác bên dưới mới là chỉ mục.

## Lệnh chạy nhanh

Chạy toàn bộ unit test của phân hệ SES:

```powershell
npm run test:unit -- --runInBand tests/unit/ses
```

Chạy toàn bộ unit test trong repository:

```powershell
npm run test:unit
```

Chạy riêng một test `it` bằng cách truyền mã test vào bộ lọc tên Jest. Ví dụ chạy `UT-SES001-01` trong file `ses001.spec.ts`:

```powershell
npm run test:unit -- --runInBand tests/unit/ses/ses001.spec.ts -t "UT-SES001-01"
```

Tùy chọn `-t` cũng có thể lọc theo một đoạn trong tên mô tả của test. Nếu bỏ `-t`, Jest chạy tất cả test trong file được chỉ định.

## Mục lục

- [1. Unit](#1-unit)
  - [1.1. SES — Exam Session](#11-ses--exam-session)
    - [ses001.spec.ts](#ses001spects)
    - [ses002.spec.ts](#ses002spects)
    - [ses003.spec.ts](#ses003spects)
    - [ses004.spec.ts](#ses004spects)
  - [Các phân hệ Unit khác](#các-phân-hệ-unit-khác)
- [2. Integration](#2-integration)
- [3. System](#3-system)
- [4. Security](#4-security)
- [5. Performance](#5-performance)
- [6. Regression](#6-regression)

## 1. Unit

**Chạy tất cả Unit:** `npm run test:unit`

### 1.1. SES — Exam Session

Thư mục: `tests/unit/ses/`  
Chạy toàn bộ test SES Unit:

```powershell
npm run test:unit -- --runInBand tests/unit/ses
```

#### ses001.spec.ts

**Chạy toàn bộ test trong file:**

```powershell
npm run test:unit -- --runInBand tests/unit/ses/ses001.spec.ts
```

- `UT-SES001-01`: Tạo ca thi trong transaction, ghi createdBy và cache đáp án lên Redis.
- `UT-SES001-02`: Loại bỏ mã giám thị trùng lặp và lưu phân công trong transaction.
- `UT-SES001-03`: Từ chối tạo ca thi khi bộ đề chưa có đề thi.
- `UT-SES001-04`: Kiểm tra ràng buộc CreateExamSessionDto với dữ liệu hợp lệ và lỗi.
- `UT-SES001-05`: Từ chối tạo hàng loạt ca thi khi danh sách rỗng hoặc undefined.
- `UT-SES001-06`: Từ chối toàn bộ danh sách nếu một bộ đề chưa có đề thi.
- `UT-SES001-07`: Tạo đủ ca thi hàng loạt, loại trùng giám thị và TTL theo ca muộn nhất.
- `UT-SES001-08`: Trả về đúng lỗi khi transaction tạo ca thi thất bại.
- `UT-SES001-09`: Từ chối tạo ca thi có ngày trong quá khứ.

#### ses002.spec.ts

**Chạy toàn bộ test trong file:**

```powershell
npm run test:unit -- --runInBand tests/unit/ses/ses002.spec.ts
```

- `UT-SES002-01`: Trả phân trang từ danh sách và count.
- `UT-SES002-02`: Repository dựng điều kiện lọc UTC, search, status và sort.
- `UT-SES002-03`: Validate ranh giới phân trang, ngày, trạng thái, sort và whitelist.
- `UT-SES002-04`: Tra cứu theo sinh viên và từ chối khi thiếu studentCode.
- `UT-SES002-05`: Kiểm tra định danh phiên đăng nhập và bỏ qua role không hỗ trợ.
- `UT-SES002-06`: Giảng viên được tra cứu theo mã giảng viên và học phần.
- `UT-SES002-07`: Trả tóm tắt ca thi, từ chối khi không tồn tại.
- `UT-SES002-08`: Danh sách rút gọn chỉ trả ID và mã theo thứ tự repository.

#### ses003.spec.ts

**Chạy toàn bộ test trong file:**

```powershell
npm run test:unit -- --runInBand tests/unit/ses/ses003.spec.ts
```

- `UT-SES003-01`: Từ chối khi yêu cầu camera nhưng không gửi ảnh.
- `UT-SES003-02`: Xử lý ảnh chưa đăng ký, không khớp và khớp.
- `UT-SES003-03`: Không yêu cầu xác minh khuôn mặt khi camera tắt.
- `UT-SES003-04`: Từ chối session, registration hoặc attempt không hợp lệ.
- `UT-SES003-05`: Chuẩn hóa boolean cho LockStateDto.
- `UT-SES003-06`: Cập nhật trạng thái khóa/mở khóa.
- `UT-SES003-07`: Ca đang diễn ra nhưng bị khóa không được vào lần đầu.
- `UT-SES003-08`: Thời gian dùng được tính bởi ExamAttemptService theo status và lastResumedAt.
- `UT-SES003-09`: Cache miss tải đáp án từ DB, tính điểm và cache lại.
- `UT-SES003-10`: Validates status and pause DTOs.

#### ses004.spec.ts

**Chạy toàn bộ test trong file:**

```powershell
npm run test:unit -- --runInBand tests/unit/ses/ses004.spec.ts
```

- `UT-SES004-01`: Cập nhật trạng thái rồi phát SSE.
- `UT-SES004-02`: Từ chối chuyển trạng thái sai quy trình.
- `UT-SES004-03`: Validate status và pause DTO.
- `UT-SES004-04`: Pause cập nhật attempt và ca trong transaction, phát sự kiện.
- `UT-SES004-05`: Từ chối pause/close/resume khi ca không ở trạng thái phù hợp.
- `UT-SES004-06`: Đóng attempts trước khi đánh dấu FINISHED và đóng SSE.
- `UT-SES004-07`: Không đóng session nếu một attempt lỗi.
- `UT-SES004-08`: Không phát resumed event khi transaction lỗi.
- `UT-SES004-09`: Từ chối chuyển ngược hoặc bỏ qua trạng thái.

### Các phân hệ Unit khác

Chỉ mục theo thư mục hiện có; chưa lập danh sách test/hàm trong cẩm nang này:

- ACC — `tests/unit/acc/`
- ATT — `tests/unit/att/`
- EXM — `tests/unit/exm/`
- MON — `tests/unit/mon/`
- QST — `tests/unit/qst/`
- REG — `tests/unit/reg/`
- RES — `tests/unit/res/`
- ROM — `tests/unit/rom/`

## 2. Integration

Chỉ mục cấp độ: `tests/integration/`. Phân hệ và test case sẽ được bổ sung khi được kiểm kê.

## 3. System

Chỉ mục cấp độ: `tests/system/`. Phân hệ và test case sẽ được bổ sung khi được kiểm kê.

## 4. Security

Chỉ mục cấp độ: `tests/security/`. Phân hệ và test case sẽ được bổ sung khi được kiểm kê.

## 5. Performance

Chỉ mục cấp độ: `tests/performance/`. Phân hệ và test case sẽ được bổ sung khi được kiểm kê.

## 6. Regression

Chỉ mục cấp độ: `tests/regression/`. Phân hệ và test case sẽ được bổ sung khi được kiểm kê.
