# iTEST test report snapshot

`index.html` và `summary.json` là bản tổng hợp đã lọc từ các báo cáo thực tế có sẵn khi xuất. Mở `index.html` trong trình duyệt; GitHub hiển thị mã HTML trong giao diện repo, không tự host trang.

Tạo lại từ repo testing sau khi chạy test:

```powershell
node scripts/publish-report-snapshot.cjs
```

Snapshot chỉ gồm các trường tổng hợp được cho phép. Log, video, screenshot, trace, dữ liệu sinh trắc học, URL có chữ ký và báo cáo thô được giữ local. Các workflow GitHub Actions hiện có upload artifact của từng lượt CI; chúng không tự tải report cũ từ máy phát triển. Kiểm tra phạm vi và thời hạn của artifact trong workflow tương ứng.

Kết quả chạy lại có thể trùng lượt gốc, không cộng tổng. Coverage Unit hiện chỉ phản ánh các file Jest thu thập, chưa chứng minh coverage toàn backend. Danh sách Performance chỉ cho biết có thư mục run, không xác nhận ngưỡng hay pass. ZAP là passive scan không đăng nhập, cảnh báo cần rà soát. Ca thủ công chưa đánh giá không được tính pass.
