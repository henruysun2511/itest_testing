# System Test RES

Bộ Playwright triển khai năm ca đánh dấu **Tự động** trong bảng System Test RES. 79 ca đánh dấu **Thủ công** tiếp tục theo bảng nguồn.

| Mã | Phạm vi |
| --- | --- |
| `ST-RES002-01` | Admin phân công hai giảng viên phúc khảo ba bài. Đối chiếu danh sách trên UI, API và sáu bản ghi PostgreSQL. |
| `ST-RES003-08a` | Sinh viên xem kết quả chưa công bố trên hồ sơ và trang chi tiết, đồng thời kiểm tra API cá nhân. |
| `ST-RES004-02d` | Admin kết hợp bộ lọc mã sinh viên, ca thi và khoảng điểm, sau đó xóa bộ lọc và tìm mã không tồn tại. |
| `ST-RES005-01` | Hồ sơ trả đúng hai kết quả đã công bố theo thứ tự ngày, với điểm 8 và 7. |
| `ST-RES005-04b` | Sinh viên nộp bài thật qua UI, rồi tải lại và mở cùng URL ở tab mới để kiểm tra 8 điểm, 8/10 câu đúng và 80%. |

Chạy từ `itest_testing` với frontend local cổng 3001, backend cổng 3000, PostgreSQL `itest_test` cổng 5433, Redis cổng 6380 và dữ liệu seed. Cần cài Chromium cho Playwright.

```powershell
npx playwright install chromium
npm run test:system -- tests/system/res --workers=1 --timeout=90000
```

Fixture dùng tài khoản quản trị và giảng viên seed. Các ca kiểm tra lịch sử dùng tài khoản sinh viên riêng, với mã ca và mã sinh viên có tiền tố `STRES-`. Ca tải lại dùng tài khoản sinh viên seed và tự nộp bài 10 câu để tạo trạng thái ban đầu, nên có thể chạy riêng. Khi kết thúc mỗi ca, fixture đóng browser context trước rồi dọn dữ liệu thử nghiệm. Các request frontend đi tới backend thật.
