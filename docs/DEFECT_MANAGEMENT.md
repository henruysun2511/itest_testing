# Quản lý lỗi và nhiệm vụ iTEST

Căn cứ: Kế hoạch triển khai kiểm thử iTEST mục 10; Hướng dẫn triển khai mục 03. Excel trên Drive và RTM là nguồn chính thức cho mã ca và trạng thái thực thi; Project theo dõi tiến độ nhiệm vụ, không thay thế kết quả test.

## Phân loại
- Testing Task: nhóm ca theo module và mức kiểm thử.
- Bug: lỗi sản phẩm đã xác minh; ưu tiên repo FE/BE chịu trách nhiệm sửa, repo Testing nếu chưa xác định.
- Environment: sự cố môi trường, dữ liệu hoặc script; không tính là lỗi sản phẩm nếu chưa xác minh.

## Vòng đời
Todo → In Progress → In Review → Retest → Done. Khi retest không đạt, quay lại In Progress. Chỉ đóng bug sau khi QA xác nhận retest và hồi quy liên quan thành công; không tự đóng khi merge PR. Task không cần retest nếu không có lỗi sửa, nhưng phải có bằng chứng và cập nhật Excel/RTM.

## Severity và Priority
Severity (chỉ lỗi): S1 Blocker (chặn luồng chính), S2 Critical (ảnh hưởng nghiêm trọng), S3 Major (sai chức năng đáng kể), S4 Minor (ảnh hưởng nhỏ). Priority: Cao, Trung bình, Thấp, đối chiếu Excel và thống nhất khi triage; độc lập với Severity. Nhãn severity:critical bao gồm S1/S2, severity:major và severity:minor tương ứng S3/S4.

## Truy vết
Ghi mã test case gốc, FR/NFR, môi trường, commit FE/BE, tiền điều kiện, bước tái hiện, expected/actual, bằng chứng và liên kết PR. Dùng Ref # thay cho từ khóa tự đóng lỗi. Xác minh cảnh báo ZAP trước khi tạo bug. Chỉ kiểm thử bảo mật/hiệu năng trên môi trường được phép. Không đăng secret, dữ liệu sinh viên hoặc bằng chứng nhạy cảm lên repo công khai.

## Project
Project dùng chung iTEST – Testing & QA; Status, Work Type, Module, Test Level, Priority, Severity, Test Case IDs, Requirement ID và Assignees. Board nhóm theo Status; Table lọc Module, Assignee, Test Level. Iteration/Due date chỉ khi nhóm có lịch thực tế. Dùng script .github/scripts/setup-qa-project.py để tạo Project/fields/labels; sau đó cấu hình views và workflow trên giao diện. Các trường trong Issue Form không tự đồng bộ sang Project; cập nhật khi triage. Không tạo lỗi giả hoặc Issue cho từng ca.

## Khởi tạo Project và Labels bằng GitHub CLI

Yêu cầu: Python 3.9+, GitHub CLI, đăng nhập tài khoản henruysun2511 có quyền ghi repo và Project. Chạy tại thư mục gốc repo:

```powershell
gh auth login
gh auth refresh -h github.com -s project
gh auth status
python .github/scripts/setup-qa-project.py
python .github/scripts/setup-qa-project.py --apply
```

Lệnh không có --apply chỉ đọc và hiển thị dự kiến. Script tạo hoặc tái sử dụng Project private đúng tên, bổ sung trường và tùy chọn thiếu, tạo 25 labels trong repo Testing, thử liên kết ba repo, gắn labels và đưa các Issue nhiệm vụ đã tạo vào Project. Không tạo thêm Issue, không xóa field/label, không ghi đè giá trị field đã có. Nếu gặp lỗi quyền hoặc field khác kiểu, dừng và xử lý trước khi chạy lại. Không đưa token lên GitHub hoặc chia sẻ trong chat. Priority/Severity/Assignee/Due date không tự gán khi chưa triage. Các tùy chọn Status cũ nếu có được giữ lại để tránh mất dữ liệu.

### Cấu hình giao diện sau khi chạy script
- Board: đặt layout Board, group by Status; kiểm tra Todo, In Progress, In Review, Retest, Done.
- Table: bật Module, Test Level, Work Type, Priority, Severity, Assignees, Test Case IDs, Requirement ID; lọc theo nhu cầu.
- Bug Tracking: table lọc Work Type = Bug; phân loại và cập nhật Severity/Priority khi triage.
- Roadmap tùy chọn: chỉ tạo khi nhóm thống nhất lịch thực tế.
- Workflows: item added → Todo; issue reopened → Todo hoặc In Progress theo triage; issue closed → Done. Không bật cơ chế tự đóng bug khi merge PR. Chuyển Retest khi bản sửa sẵn sàng và QA xác nhận trước khi Done.
- Mẫu Issue Form không tự đồng bộ field/label của Issue mới; gắn nhãn, thêm vào Project và điền field trong triage. Label ở FE/BE cần được tạo riêng nếu nhóm muốn thống nhất cả ba repo.

## Backlog khởi tạo
Issue #1 môi trường; #2–12 Unit (371), #13–23 Integration (245), #24–32 System (760), #33–42 Security (233), #43 Performance (28), #44 Automation/Regression (257 tham chiếu ca gốc), #45 tổng hợp kết quả/RTM. Tổng 45 nhiệm vụ, 1.637 ca duy nhất theo bộ Excel 02–06. Không dùng số Issue đóng để suy ra số test case Pass. Mã đầu/cuối là phạm vi sheet, không phải dãy mã liên tục. [Drive chính thức](https://drive.google.com/drive/folders/19hxPLFDNAmpuoNqAI14SEdKAk6PqecwF).
