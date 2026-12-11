# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: qst\qst002.spec.ts >> ST-QST002-01a - Admin creates an exam from PDF with AI
- Location: tests\system\qst\qst002.spec.ts:9:1

# Error details

```
Error: Expected one visible dropdown option: STQST-b792ff13-set

expect(locator).toHaveCount(expected) failed

Locator:  locator('.ant-select-dropdown:visible').last().locator('.ant-select-item-option:not(.ant-select-item-option-disabled):visible').filter({ has: getByText('STQST-b792ff13-set', { exact: true }) })
Expected: 1
Received: 0
Timeout:  20000ms

Call log:
  - Expected one visible dropdown option: STQST-b792ff13-set locator('.ant-select-dropdown:visible').last().locator('.ant-select-item-option:not(.ant-select-item-option-disabled):visible').filter({ has: getByText('STQST-b792ff13-set', { exact: true }) }) with timeout 20000ms
  - waiting for locator('.ant-select-dropdown:visible').last().locator('.ant-select-item-option:not(.ant-select-item-option-disabled):visible').filter({ has: getByText('STQST-b792ff13-set', { exact: true }) })
    43 × locator resolved to 0 elements
       - unexpected value "0"

```

# Page snapshot

```yaml
- generic [ref=f1e1]:
  - generic [ref=f1e3]:
    - complementary [ref=f1e4]:
      - generic [ref=f1e6]:
        - generic [ref=f1e8]:
          - generic [ref=f1e9]: i
          - generic [ref=f1e10]: iTEST ADMIN
        - menu [ref=f1e12]:
          - menuitem "dashboard Tổng quan" [ref=f1e13] [cursor=pointer]:
            - img "dashboard" [ref=f1e14]
            - generic [ref=f1e17]: Tổng quan
          - menuitem "user Quản lý người dùng" [ref=f1e18] [cursor=pointer]:
            - img "user" [ref=f1e19]
            - generic [ref=f1e22]: Quản lý người dùng
          - menuitem "bank Quản lý chung" [ref=f1e23] [cursor=pointer]:
            - img "bank" [ref=f1e24]
            - generic [ref=f1e27]: Quản lý chung
          - menuitem "database Ngân hàng đề thi" [ref=f1e28] [cursor=pointer]:
            - img "database" [ref=f1e29]
            - generic [ref=f1e32]: Ngân hàng đề thi
          - menuitem "schedule Quản lý thi" [ref=f1e33] [cursor=pointer]:
            - img "schedule" [ref=f1e34]
            - generic [ref=f1e37]: Quản lý thi
          - menuitem "form Phân công chấm tự luận" [ref=f1e38] [cursor=pointer]:
            - img "form" [ref=f1e39]
            - generic [ref=f1e43]: Phân công chấm tự luận
          - menuitem "setting Cài đặt chung" [ref=f1e44] [cursor=pointer]:
            - img "setting" [ref=f1e45]
            - generic [ref=f1e48]: Cài đặt chung
        - button [ref=f1e50] [cursor=pointer]:
          - img "logout" [ref=f1e51]
          - text: Đăng xuất
    - generic [ref=f1e54]:
      - banner [ref=f1e55]:
        - button [ref=f1e56] [cursor=pointer]:
          - img "menu-fold" [ref=f1e58]
      - main [ref=f1e61]:
        - generic [ref=f1e63]:
          - generic [ref=f1e64]:
            - tablist [ref=f1e65]:
              - generic [ref=f1e67]:
                - tab "Danh sách đề thi" [ref=f1e69] [cursor=pointer]
                - tab "Tạo đề thi mới" [selected] [ref=f1e71] [cursor=pointer]
            - generic:
              - generic:
                - tabpanel "Tạo đề thi mới"
          - generic [ref=f1e74]:
            - generic [ref=f1e76]:
              - heading "Tạo đề thi mới" [level=1] [ref=f1e77]
              - paragraph [ref=f1e78]: Upload PDF và để AI hỗ trợ bạn phân tích câu hỏi
            - generic [ref=f1e79]:
              - generic [ref=f1e82]:
                - heading [level=3] [ref=f1e84]:
                  - img "edit" [ref=f1e85]
                  - text: Thông tin cơ bản
                - generic [ref=f1e88]:
                  - generic [ref=f1e90]:
                    - generic [ref=f1e92]:
                      - text: "*"
                      - generic [ref=f1e93]: Tiêu đề đề thi
                    - textbox "* Tiêu đề đề thi" [ref=f1e97]:
                      - /placeholder: "Ví dụ: Đề thi THPT Quốc Gia 2024"
                      - text: STQST-b792ff13-ai-created-exam
                  - generic [ref=f1e99]:
                    - generic [ref=f1e101]:
                      - text: "*"
                      - generic [ref=f1e102]: Mã đề (Nhiều mã)
                      - img "question-circle" [ref=f1e103]
                    - generic [ref=f1e110]:
                      - generic [ref=f1e111]:
                        - generic "STQ2" [ref=f1e113]:
                          - generic [aria-hidden] [ref=f1e115] [cursor=pointer]
                        - combobox "* Mã đề (Nhiều mã) question-circle" [ref=f1e120]
                      - img "down" [ref=f1e122]
                  - generic [ref=f1e126]:
                    - generic [ref=f1e128]:
                      - text: "*"
                      - generic [ref=f1e129]: Bộ đề thi
                    - generic [ref=f1e133] [cursor=pointer]:
                      - generic [ref=f1e134]:
                        - generic: Chọn bộ đề
                        - combobox "* Bộ đề thi" [expanded] [active] [ref=f1e135]:
                          - listbox [ref=f1e136]:
                            - generic [ref=f1e137]:
                              - img "No data" [ref=f1e139]
                              - generic [ref=f1e145]: No data
                      - img "down" [ref=f1e147]
                  - generic [ref=f1e155] [cursor=pointer]:
                    - checkbox "Đề thi có phần tự luận (Essay)" [ref=f1e157]
                    - generic [ref=f1e159]: Đề thi có phần tự luận (Essay)
                  - generic [ref=f1e160]:
                    - generic [ref=f1e161]: File đề thi (PDF)
                    - button "file-pdf Chọn file PDF" [ref=f1e165] [cursor=pointer]:
                      - img "file-pdf" [ref=f1e167]
                      - generic [ref=f1e170]: Chọn file PDF
                  - button "robot Phân tích bằng AI" [ref=f1e171] [cursor=pointer]:
                    - img "robot" [ref=f1e173]
                    - generic [ref=f1e176]: Phân tích bằng AI
              - generic [ref=f1e178]:
                - img "file-pdf" [ref=f1e180]
                - heading "Chưa có dữ liệu đề thi" [level=3] [ref=f1e183]
                - paragraph [ref=f1e184]: Điền thông tin bên trái và upload PDF để bắt đầu chỉnh sửa nội dung
  - button "Open Next.js Dev Tools" [ref=f1e190] [cursor=pointer]
  - alert [ref=f1e194]
```

# Test source

```ts
  1  | import { expect, type Page } from '@playwright/test';
  2  | 
  3  | /** Ant Design's virtual list exposes hidden accessibility options. Click the
  4  |  * actual visible list item and never force-click the hidden proxy element. */
  5  | export async function selectAntOption(page: Page, label: string | RegExp) {
  6  |   // During Ant Design's exit animation, the previous popup can remain visible
  7  |   // briefly. The most recently opened visible popup owns the active selection.
  8  |   const dropdown = page.locator('.ant-select-dropdown:visible').last();
  9  |   const options = dropdown.locator('.ant-select-item-option:not(.ant-select-item-option-disabled):visible');
  10 |   const target = options.filter({has: page.getByText(label, {exact: typeof label === 'string'})});
> 11 |   await expect(target, 'Expected one visible dropdown option: ' + label).toHaveCount(1, {timeout: 20000});
     |                                                                          ^ Error: Expected one visible dropdown option: STQST-b792ff13-set
  12 |   // Ant Design can replace a virtual option between the count check and action.
  13 |   // Locator.click re-resolves it and waits for the refreshed option to stabilize.
  14 |   await target.click({ timeout: 10000 });
  15 | }
  16 | 
```