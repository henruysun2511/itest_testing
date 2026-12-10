# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: qst\qst003.spec.ts >> ST-QST003-05a - Đổi loại câu hỏi nhiều đáp án, điền khuyết, tự luận rồi lưu
- Location: tests\system\qst\qst003.spec.ts:10:1

# Error details

```
Test timeout of 60000ms exceeded.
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
            - generic [ref=f1e75]:
              - generic [ref=f1e76]:
                - heading "Tạo đề thi mới" [level=1] [ref=f1e77]
                - paragraph [ref=f1e78]: Upload PDF và để AI hỗ trợ bạn phân tích câu hỏi
              - generic [ref=f1e79]:
                - button "delete Xóa dữ liệu cũ" [ref=f1e80] [cursor=pointer]:
                  - img "delete" [ref=f1e82]
                  - generic [ref=f1e85]: Xóa dữ liệu cũ
                - button "save Lưu toàn bộ đề thi" [ref=f1e86] [cursor=pointer]:
                  - img "save" [ref=f1e88]
                  - generic [ref=f1e91]: Lưu toàn bộ đề thi
            - generic [ref=f1e92]:
              - generic [ref=f1e95]:
                - heading [level=3] [ref=f1e97]:
                  - img "edit" [ref=f1e98]
                  - text: Thông tin cơ bản
                - generic [ref=f1e101]:
                  - generic [ref=f1e103]:
                    - generic [ref=f1e105]:
                      - text: "*"
                      - generic [ref=f1e106]: Tiêu đề đề thi
                    - textbox "* Tiêu đề đề thi" [active] [ref=f1e110]:
                      - /placeholder: "Ví dụ: Đề thi THPT Quốc Gia 2024"
                      - text: STQST-f412a23a-question-type-editor
                  - generic [ref=f1e112]:
                    - generic [ref=f1e114]:
                      - text: "*"
                      - generic [ref=f1e115]: Mã đề (Nhiều mã)
                      - img "question-circle" [ref=f1e116]
                    - generic [ref=f1e123]:
                      - generic [ref=f1e124]:
                        - generic: Gõ hoặc dán mã đề rồi nhấn Enter
                        - combobox "* Mã đề (Nhiều mã) question-circle" [ref=f1e126]
                      - img "down" [ref=f1e128]
                  - generic [ref=f1e132]:
                    - generic [ref=f1e134]:
                      - text: "*"
                      - generic [ref=f1e135]: Bộ đề thi
                    - generic [ref=f1e139] [cursor=pointer]:
                      - generic [ref=f1e140]:
                        - generic: Chọn bộ đề
                        - combobox "* Bộ đề thi" [ref=f1e141]
                      - img "down" [ref=f1e143]
                  - generic [ref=f1e151] [cursor=pointer]:
                    - checkbox "Đề thi có phần tự luận (Essay)" [ref=f1e153]
                    - generic [ref=f1e155]: Đề thi có phần tự luận (Essay)
                  - generic [ref=f1e156]:
                    - generic [ref=f1e157]: File đề thi (PDF)
                    - button "file-pdf Chọn file PDF" [ref=f1e161] [cursor=pointer]:
                      - img "file-pdf" [ref=f1e163]
                      - generic [ref=f1e166]: Chọn file PDF
                  - button "robot Phân tích bằng AI" [ref=f1e167] [cursor=pointer]:
                    - img "robot" [ref=f1e169]
                    - generic [ref=f1e172]: Phân tích bằng AI
              - generic [ref=f1e174]:
                - generic [ref=f1e175]: Chế độ chỉnh sửa đang bật
                - generic [ref=f1e179]:
                  - generic [ref=f1e180]:
                    - generic [ref=f1e181]:
                      - generic [ref=f1e182]:
                        - img "book" [ref=f1e183]
                        - text: Phần số 1
                      - 'textbox "Tiêu đề phần (vd: Listening Section 1)" [ref=f1e186]': Part 1
                    - button "delete Xóa Part" [ref=f1e187] [cursor=pointer]:
                      - img "delete" [ref=f1e189]
                      - generic [ref=f1e192]: Xóa Part
                  - generic [ref=f1e193]:
                    - generic [ref=f1e194]:
                      - img "info-circle" [ref=f1e195]
                      - generic [ref=f1e199]: Hướng dẫn làm bài
                    - textbox "Mô tả hướng dẫn cho thí sinh..." [ref=f1e200]
                  - generic [ref=f1e201]:
                    - generic [ref=f1e202]: Media của Part (Audio/Hình ảnh chung)
                    - button "upload Thêm file (Ảnh/Audio)" [ref=f1e206] [cursor=pointer]:
                      - img "upload" [ref=f1e208]
                      - generic [ref=f1e211]: Thêm file (Ảnh/Audio)
                  - generic [ref=f1e212]:
                    - generic [ref=f1e213]:
                      - heading "Nhóm câu hỏi" [level=4] [ref=f1e214]
                      - button "plus Thêm nhóm" [ref=f1e215] [cursor=pointer]:
                        - img "plus" [ref=f1e217]
                        - generic [ref=f1e221]: Thêm nhóm
                    - generic [ref=f1e222]:
                      - generic [ref=f1e223]:
                        - generic [ref=f1e224]:
                          - generic [ref=f1e225]:
                            - img "tags" [ref=f1e226]
                            - generic [ref=f1e229]: "Nhóm câu:"
                          - generic [ref=f1e230]:
                            - generic [ref=f1e231]:
                              - generic "1" [ref=f1e233]:
                                - generic [aria-hidden] [ref=f1e235] [cursor=pointer]
                              - combobox [ref=f1e240]
                            - img "down" [ref=f1e242]
                        - button "delete Xóa nhóm" [ref=f1e245] [cursor=pointer]:
                          - img "delete" [ref=f1e247]
                          - generic [ref=f1e250]: Xóa nhóm
                      - textbox "Hướng dẫn hoặc văn bản đọc hiểu cho nhóm câu hỏi này..." [ref=f1e251]: Test group instruction
                      - button "upload Thêm file (Ảnh/Audio)" [ref=f1e256] [cursor=pointer]:
                        - img "upload" [ref=f1e258]
                        - generic [ref=f1e261]: Thêm file (Ảnh/Audio)
                  - generic [ref=f1e263]:
                    - generic [ref=f1e264]:
                      - generic [ref=f1e265]:
                        - generic [ref=f1e266]:
                          - generic [ref=f1e267]: CÂU 1
                          - generic [ref=f1e270] [cursor=pointer]:
                            - generic [ref=f1e271]:
                              - generic "Trắc nghiệm 1 đáp án" [ref=f1e272]
                              - combobox [ref=f1e273]
                            - img "setting" [ref=f1e275]
                        - generic [ref=f1e278]:
                          - button "plus Thêm câu phía trên" [ref=f1e279] [cursor=pointer]:
                            - img "plus" [ref=f1e281]
                            - generic [ref=f1e285]: Thêm câu phía trên
                          - button [ref=f1e286] [cursor=pointer]:
                            - img "delete" [ref=f1e288]
                      - generic [ref=f1e291]:
                        - generic [ref=f1e292]:
                          - img "question-circle" [ref=f1e293]
                          - text: Nội dung câu hỏi
                        - textbox "Nhập nội dung câu hỏi..." [ref=f1e297]: System question 1
                      - generic [ref=f1e298]:
                        - generic [ref=f1e299]:
                          - generic [ref=f1e300]: A
                          - textbox [ref=f1e301]: Answer A
                        - generic [ref=f1e302]:
                          - generic [ref=f1e303]: B
                          - textbox [ref=f1e304]: Answer B
                        - generic [ref=f1e305]:
                          - generic [ref=f1e306]: C
                          - textbox [ref=f1e307]: Answer C
                        - generic [ref=f1e308]:
                          - generic [ref=f1e309]: D
                          - textbox [ref=f1e310]: Answer D
                      - button "upload Thêm file (Ảnh/Audio)" [ref=f1e316] [cursor=pointer]:
                        - img "upload" [ref=f1e318]
                        - generic [ref=f1e321]: Thêm file (Ảnh/Audio)
                      - generic [ref=f1e323]:
                        - generic [ref=f1e324]:
                          - generic [ref=f1e325]: Đáp án đúng
                          - generic [ref=f1e326] [cursor=pointer]:
                            - generic [ref=f1e327]:
                              - generic: Chọn một đáp án đúng
                              - combobox [ref=f1e328]
                            - img "down" [ref=f1e330]
                        - generic [ref=f1e333]:
                          - generic [ref=f1e334]: Điểm
                          - spinbutton "0.0" [ref=f1e335]: "0"
                    - generic [ref=f1e336]:
                      - button "plus Thêm câu hỏi Trắc nghiệm" [ref=f1e337] [cursor=pointer]:
                        - img "plus" [ref=f1e339]
                        - generic [ref=f1e343]: Thêm câu hỏi Trắc nghiệm
                      - button "file-text Thêm câu hỏi Tự luận" [ref=f1e344] [cursor=pointer]:
                        - img "file-text" [ref=f1e346]
                        - generic [ref=f1e349]: Thêm câu hỏi Tự luận
                - button "plus-circle Thêm Part mới (Phần thi mới)" [ref=f1e350] [cursor=pointer]:
                  - img "plus-circle" [ref=f1e352]
                  - generic [ref=f1e356]: Thêm Part mới (Phần thi mới)
  - button "Open Next.js Dev Tools" [ref=f1e362] [cursor=pointer]
  - alert [ref=f1e366]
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