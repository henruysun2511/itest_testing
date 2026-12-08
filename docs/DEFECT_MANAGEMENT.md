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
Project dùng chung iTEST – Testing & QA; Status, Type, Module, Test Level, Priority, Severity, Test Case IDs, Requirement ID và Assignees. Board nhóm theo Status; Table lọc Module, Assignee, Test Level. Iteration/Due date chỉ khi nhóm có lịch thực tế. Dùng script .github/scripts/setup-qa-project.sh để tạo Project/fields/labels; sau đó cấu hình views và workflow trên giao diện. Các trường trong Issue Form không tự đồng bộ sang Project; cập nhật khi triage. Không tạo lỗi giả hoặc Issue cho từng ca.
