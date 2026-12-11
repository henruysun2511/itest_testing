# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: qst\qst002.spec.ts >> ST-QST002-01a - Admin creates an exam from PDF with AI
- Location: tests\system\qst\qst002.spec.ts:9:1

# Error details

```
Test timeout of 180000ms exceeded.
```

```
Error: locator.fill: Target page, context or browser has been closed
Call log:
  - waiting for getByPlaceholder('Gõ hoặc dán mã đề rồi nhấn Enter')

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
                    - textbox "* Tiêu đề đề thi" [active] [ref=f1e97]:
                      - /placeholder: "Ví dụ: Đề thi THPT Quốc Gia 2024"
                      - text: STQST-5eeac9ad-ai-created-exam
                  - generic [ref=f1e99]:
                    - generic [ref=f1e101]:
                      - text: "*"
                      - generic [ref=f1e102]: Mã đề (Nhiều mã)
                      - img "question-circle" [ref=f1e103]
                    - generic [ref=f1e110]:
                      - generic [ref=f1e111]:
                        - generic: Gõ hoặc dán mã đề rồi nhấn Enter
                        - combobox "* Mã đề (Nhiều mã) question-circle" [ref=f1e113]
                      - img "down" [ref=f1e115]
                  - generic [ref=f1e119]:
                    - generic [ref=f1e121]:
                      - text: "*"
                      - generic [ref=f1e122]: Bộ đề thi
                    - generic [ref=f1e126] [cursor=pointer]:
                      - generic [ref=f1e127]:
                        - generic: Chọn bộ đề
                        - combobox "* Bộ đề thi" [ref=f1e128]
                      - img "down" [ref=f1e130]
                  - generic [ref=f1e138] [cursor=pointer]:
                    - checkbox "Đề thi có phần tự luận (Essay)" [ref=f1e140]
                    - generic [ref=f1e142]: Đề thi có phần tự luận (Essay)
                  - generic [ref=f1e143]:
                    - generic [ref=f1e144]: File đề thi (PDF)
                    - button "file-pdf Chọn file PDF" [ref=f1e148] [cursor=pointer]:
                      - img "file-pdf" [ref=f1e150]
                      - generic [ref=f1e153]: Chọn file PDF
                  - button "robot Phân tích bằng AI" [ref=f1e154] [cursor=pointer]:
                    - img "robot" [ref=f1e156]
                    - generic [ref=f1e159]: Phân tích bằng AI
              - generic [ref=f1e161]:
                - img "file-pdf" [ref=f1e163]
                - heading "Chưa có dữ liệu đề thi" [level=3] [ref=f1e166]
                - paragraph [ref=f1e167]: Điền thông tin bên trái và upload PDF để bắt đầu chỉnh sửa nội dung
  - button "Open Next.js Dev Tools" [ref=f1e173] [cursor=pointer]
  - alert [ref=f1e177]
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
  14 |     const codes = this.page.getByPlaceholder('Gõ hoặc dán mã đề rồi nhấn Enter');
  15 |     for (const code of values.codes) {
> 16 |       await codes.fill(code);
     |                   ^ Error: locator.fill: Target page, context or browser has been closed
  17 |       await codes.press('Enter');
  18 |     }
  19 |     const set = this.page.locator('.ant-form-item').filter({ hasText: 'Bộ đề thi' }).locator('.ant-select');
  20 |     await set.click();
  21 |     await selectAntOption(this.page, values.examSetName);
  22 |   }
  23 | 
  24 |   async uploadPdf(file: string | { name: string; mimeType: string; buffer: Buffer }) {
  25 |     const uploadResponse = this.page.waitForResponse(response => response.request().method() === 'POST'
  26 |       && new URL(response.url()).pathname.endsWith('/storage/exam-pdf-exams'));
  27 |     await this.page.locator('input[type="file"]').first().setInputFiles(file);
  28 |     const response = await uploadResponse;
  29 |     expect(response.ok()).toBe(true);
  30 |     await expect(this.page.getByText('Upload thành công', { exact: true })).toBeVisible();
  31 |     return response.json();
  32 |   }
  33 | 
  34 |   async analyzePdf() {
  35 |     const response = this.page.waitForResponse(res => res.request().method() === 'POST'
  36 |       && new URL(res.url()).pathname.endsWith('/gemini/parse-exam'));
  37 |     await this.page.getByRole('button', { name: 'Phân tích bằng AI', exact: true }).click();
  38 |     const result = await response;
  39 |     expect(result.ok()).toBe(true);
  40 |     return result.json();
  41 |   }
  42 | 
  43 |   questionBlocks() {
  44 |     return this.page.locator('div.relative.group');
  45 |   }
  46 | 
  47 |   async fillAnswerAndPoints(answer = 'A', points = '2') {
  48 |     const blocks = this.questionBlocks();
  49 |     const count = await blocks.count();
  50 |     if (!count) throw new Error('AI/editor draft contains no question blocks');
  51 |     for (let i = 0; i < count; i++) {
  52 |       const block = blocks.nth(i);
  53 |       const controls = block.locator('.ant-select');
  54 |       if (await controls.count() > 1) {
  55 |         const answerSelect = controls.nth(1);
  56 |         await answerSelect.click();
  57 |         await selectAntOption(this.page, new RegExp('^'+answer+'\\.'));
  58 |       } else {
  59 |         const answerInput = block.getByPlaceholder('Nhập nội dung đáp án...');
  60 |         await answerInput.fill(answer);
  61 |       }
  62 |       await block.locator('input[type="number"]').fill(points);
  63 |     }
  64 |   }
  65 | 
  66 |   async save() {
  67 |     const response = this.page.waitForResponse(res => res.request().method() === 'POST'
  68 |       && new URL(res.url()).pathname.endsWith('/exams'));
  69 |     await this.page.getByRole('button', { name: 'Lưu toàn bộ đề thi', exact: true }).click();
  70 |     return response;
  71 |   }
  72 | }
  73 | 
```