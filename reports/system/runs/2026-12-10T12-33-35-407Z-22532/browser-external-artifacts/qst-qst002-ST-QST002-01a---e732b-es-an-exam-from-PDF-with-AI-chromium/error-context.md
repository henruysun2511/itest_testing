# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: qst\qst002.spec.ts >> ST-QST002-01a - Admin creates an exam from PDF with AI
- Location: tests\system\qst\qst002.spec.ts:9:1

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: true
Received: false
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
                      - text: STQST-9b0bfac0-ai-created-exam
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
                        - generic "STQST-9b0bfac0-set" [ref=f1e135]
                        - combobox "* Bộ đề thi" [ref=f1e136]
                      - img "down" [ref=f1e138]
                  - generic [ref=f1e146] [cursor=pointer]:
                    - checkbox "Đề thi có phần tự luận (Essay)" [ref=f1e148]
                    - generic [ref=f1e150]: Đề thi có phần tự luận (Essay)
                  - generic [ref=f1e151]:
                    - generic [ref=f1e152]: File đề thi (PDF)
                    - generic [ref=f1e153]:
                      - button "file-pdf Chọn file PDF" [ref=f1e156] [cursor=pointer]:
                        - img "file-pdf" [ref=f1e158]
                        - generic [ref=f1e161]: Chọn file PDF
                      - generic [ref=f1e164]:
                        - img "paper-clip" [ref=f1e166]
                        - generic "system-ai-fixture.pdf" [ref=f1e169]
                        - button [ref=f1e171] [cursor=pointer]:
                          - img "delete" [ref=f1e173]
                    - paragraph [ref=f1e176]: ✓ Đã sẵn sàng để phân tích
                  - button "robot Phân tích bằng AI" [active] [ref=f1e177] [cursor=pointer]:
                    - img "robot" [ref=f1e179]
                    - generic [ref=f1e182]: Phân tích bằng AI
              - generic [ref=f1e184]:
                - img "file-pdf" [ref=f1e186]
                - heading "Chưa có dữ liệu đề thi" [level=3] [ref=f1e189]
                - paragraph [ref=f1e190]: Điền thông tin bên trái và upload PDF để bắt đầu chỉnh sửa nội dung
  - button "Open Next.js Dev Tools" [ref=f1e196] [cursor=pointer]
  - alert [ref=f1e200]
  - generic [ref=f1e202]:
    - img "close-circle" [ref=f1e203]
    - generic [ref=f1e206]: Phân tích đề thất bại
```

# Test source

```ts
  1  | import { selectAntOption } from '../../../helpers/browser/antd-select.helper';
  2  | import { expect, type Page } from '@playwright/test';
  3  | 
  4  | export class AdminExamCreatePage {
  5  |   constructor(private readonly page: Page) {}
  6  | 
  7  |   async open() {
  8  |     await this.page.goto('/admin/exam/create');
  9  |     await expect(this.page.getByRole('heading', { name: 'Tạo đề thi mới' })).toBeVisible();
  10 |   }
  11 | 
  12 |   async fillBasics(values: { title: string; codes: string[]; examSetName: string }) {
  13 |     await this.page.locator('.ant-form-item').filter({ hasText: 'Tiêu đề đề thi' }).locator('input').fill(values.title);
  14 |     const codes = this.page.locator('.ant-form-item')
  15 |       .filter({ hasText: 'Mã đề (Nhiều mã)' })
  16 |       .getByRole('combobox');
  17 |     for (const code of values.codes) {
  18 |       await codes.fill(code);
  19 |       await codes.press('Enter');
  20 |     }
  21 |     const set = this.page.locator('.ant-form-item').filter({ hasText: 'Bộ đề thi' }).locator('.ant-select');
  22 |     await set.click();
  23 |     await selectAntOption(this.page, values.examSetName);
  24 |   }
  25 | 
  26 |   async uploadPdf(file: string | { name: string; mimeType: string; buffer: Buffer }) {
  27 |     const uploadResponse = this.page.waitForResponse(response => response.request().method() === 'POST'
  28 |       && new URL(response.url()).pathname.endsWith('/storage/exam-pdf-exams'));
  29 |     await this.page.locator('input[type="file"]').first().setInputFiles(file);
  30 |     const response = await uploadResponse;
  31 |     expect(response.ok()).toBe(true);
  32 |     // The upload produces both an Ant message and an inline success message.
  33 |     await expect(this.page.getByText('Upload thành công', { exact: true }).first()).toBeVisible();
  34 |     return response.json();
  35 |   }
  36 | 
  37 |   async analyzePdf() {
  38 |     const response = this.page.waitForResponse(res => res.request().method() === 'POST'
  39 |       && new URL(res.url()).pathname.endsWith('/gemini/parse-exam'));
  40 |     await this.page.getByRole('button', { name: /Phân tích bằng AI/ }).click();
  41 |     const result = await response;
> 42 |     expect(result.ok()).toBe(true);
     |                         ^ Error: expect(received).toBe(expected) // Object.is equality
  43 |     return result.json();
  44 |   }
  45 | 
  46 |   questionBlocks() {
  47 |     return this.page.locator('div.relative.group');
  48 |   }
  49 | 
  50 |   async fillAnswerAndPoints(answer = 'A', points = '2') {
  51 |     const blocks = this.questionBlocks();
  52 |     const count = await blocks.count();
  53 |     if (!count) throw new Error('AI/editor draft contains no question blocks');
  54 |     for (let i = 0; i < count; i++) {
  55 |       const block = blocks.nth(i);
  56 |       const controls = block.locator('.ant-select');
  57 |       if (await controls.count() > 1) {
  58 |         const answerSelect = controls.nth(1);
  59 |         await answerSelect.click();
  60 |         await selectAntOption(this.page, new RegExp('^'+answer+'\\.'));
  61 |       } else {
  62 |         const answerInput = block.getByPlaceholder('Nhập nội dung đáp án...');
  63 |         await answerInput.fill(answer);
  64 |       }
  65 |       await block.locator('input[type="number"]').fill(points);
  66 |     }
  67 |   }
  68 | 
  69 |   async save() {
  70 |     const response = this.page.waitForResponse(res => res.request().method() === 'POST'
  71 |       && new URL(res.url()).pathname.endsWith('/exams'));
  72 |     // Ant Design includes the icon's accessible name ("save") in the button name.
  73 |     await this.page.getByRole('button', { name: /Lưu toàn bộ đề thi/ }).click();
  74 |     return response;
  75 |   }
  76 | }
  77 | 
```