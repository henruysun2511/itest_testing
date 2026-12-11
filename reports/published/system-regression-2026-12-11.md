# Báo cáo System, Regression và Retest — 11/12/2026

Bản tổng hợp từ các lần chạy cục bộ; không chứa artifact thô. Các kết quả không đại diện trạng thái chính thức của toàn bộ ca trong Sheet/RTM.

## System

Lượt System extended `2026-12-11T04-24-18-085Z-13352`: Playwright có 40/41 ca đạt và một ca không đạt, sau khi đối chiếu profile mặc định, focus và external theo ID; API System đạt 3/3 khi tính cả lượt storage riêng. Ca `ST-MON003-01a` không nhận được sự kiện visibility cần thiết. Đây là kết quả của lượt đó, không phải kết quả mới nhất cho từng ca focus.

Retest focus `2026-12-11T06-11-08-333Z-24264`: `ST-MON001-02c` không đạt vì bước chuẩn bị thấy 2 vi phạm thay vì 1; `ST-MON003-01a` không nhận được visibility hidden. Lượt focus sau đó `2026-12-11T06-26-53-519Z-10812`: `ST-MON001-02c` đạt, `ST-MON003-01a` không đạt. Chưa đủ căn cứ xác định lỗi sản phẩm cho các thất bại này.

## Regression và retest

| Suite / nhóm | Đạt | Không đạt | Bỏ qua |
|---|---:|---:|---:|
| Smoke — unit | 9 | 0 | 0 |
| Critical — unit | 18 | 0 | 0 |
| Critical — integration | 4 | 0 | 0 |
| Full — unit | 35 | 0 | 0 |
| Full — integration | 4 | 0 | 0 |
| Full — System UI | 35 | 3 | 3 |

Full FAILED và runner dừng trước System API. Lượt API bổ sung đầu tiên lỗi kết nối backend; lượt tiếp theo đạt 2, bỏ qua 1. Ca storage bỏ qua từng đạt trong profile riêng của lượt System extended. Không cộng các suite trùng phạm vi hoặc coi lượt bổ sung là full nguyên vẹn.

Ba ca UI thất bại trong full là `ST-MON001-02c`, `ST-MON003-01a`, `ST-SES004-04`. Ca SES đạt hai lần retest riêng; hai ca MON có lịch sử như trên. Ba ca QST bị bỏ qua trong full từng đạt trong profile external riêng. Evidence, JSON và trace gốc lưu tại môi trường chạy; không có trong bản tổng hợp này.

## Phạm vi và giới hạn

Smoke và critical chỉ bao gồm các file SES theo cấu hình; full không tương đương toàn bộ ca nghiệp vụ. Không cộng ca bỏ qua hoặc chạy lại vào số pass của lần chạy gốc. Chưa đối chiếu issue, severity, priority, ca thủ công và trạng thái chính thức với Sheet/RTM.
