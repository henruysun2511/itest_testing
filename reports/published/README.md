# iTEST test report snapshot

`index.html` và `summary.json` là bản tổng hợp đã lọc từ các báo cáo thực tế có sẵn khi xuất. Mở `index.html` trong trình duyệt; GitHub hiển thị mã HTML trong giao diện repo, không tự host trang.

Snapshot bao gồm Unit, Integration, System, Security, Automation, Performance và Regression/retest. Automation lấy `reports/automation/all/latest.json`, gồm trạng thái từng ID của lượt mới nhất trong scope `all`; scope/lượt khác không tự gộp. Xem thêm `system-regression-2026-12-11.md` cho các retest focus sau lượt System tổng hợp. Snapshot không chứng minh toàn bộ ca thiết kế đã chạy.

`automation-dashboard.html` và `automation-summary.json` là bản Automation tổng hợp riêng theo ID từ nhiều lượt thực thi và retest, có thể mới hơn snapshot `summary.json`. Để tái xuất, tổng hợp các lượt cục bộ bằng `scripts/automation-consolidate.cjs`, sau đó chạy `node scripts/publish-automation-dashboard.cjs`. Bản chia sẻ không chứa attachment hoặc evidence thô.

Tạo lại từ repo testing sau khi chạy test:

```powershell
node scripts/publish-report-snapshot.cjs
```

Snapshot tổng hợp chỉ gồm các trường được cho phép. Report thô gốc, video, screenshot, trace và dữ liệu sinh trắc học được giữ local. Các workflow GitHub Actions hiện có upload artifact của từng lượt CI; chúng không tự tải report cũ từ máy phát triển. Kiểm tra phạm vi và thời hạn của artifact trong workflow tương ứng.

`full/` chứa bản chia sẻ của các file text, JSON và HTML thuộc Unit, Integration, System và Security. Dữ liệu xác thực và địa chỉ email khớp mẫu được thay bằng `[REDACTED]`; xem `full/manifest.json` để biết số file và danh sách loại trừ. Ảnh, video, archive, file nhị phân và file lớn hơn 5 MiB không có trong bản này; liên kết tới chúng có thể không hoạt động. Các report thô gốc vẫn ở máy chạy test.

Kết quả chạy lại có thể trùng lượt gốc, không cộng tổng. Coverage Unit hiện chỉ phản ánh các file Jest thu thập, chưa chứng minh coverage toàn backend. Danh sách Performance chỉ cho biết có thư mục run, không xác nhận ngưỡng hay pass. ZAP là passive scan không đăng nhập, cảnh báo cần rà soát. Ca thủ công chưa đánh giá không được tính pass.
