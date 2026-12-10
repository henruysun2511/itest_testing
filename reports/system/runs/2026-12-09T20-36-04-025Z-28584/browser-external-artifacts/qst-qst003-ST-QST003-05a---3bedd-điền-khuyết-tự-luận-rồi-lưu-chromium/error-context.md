# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: qst\qst003.spec.ts >> ST-QST003-05a - Đổi loại câu hỏi nhiều đáp án, điền khuyết, tự luận rồi lưu
- Location: tests\system\qst\qst003.spec.ts:10:1

# Error details

```
Test timeout of 120000ms exceeded.
```

```
Error: page.waitForResponse: Target page, context or browser has been closed
```

```
Error: apiRequestContext.delete: Target page, context or browser has been closed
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
                    - textbox "* Tiêu đề đề thi" [ref=f1e110]:
                      - /placeholder: "Ví dụ: Đề thi THPT Quốc Gia 2024"
                      - text: STQST-cb25737f-question-type-editor
                  - generic [ref=f1e112]:
                    - generic [ref=f1e114]:
                      - text: "*"
                      - generic [ref=f1e115]: Mã đề (Nhiều mã)
                      - img "question-circle" [ref=f1e116]
                    - generic [ref=f1e123]:
                      - generic [ref=f1e124]:
                        - generic "STQ1" [ref=f1e126]:
                          - generic [aria-hidden] [ref=f1e128] [cursor=pointer]
                        - combobox "* Mã đề (Nhiều mã) question-circle" [ref=f1e133]
                      - img "down" [ref=f1e135]
                  - generic [ref=f1e139]:
                    - generic [ref=f1e141]:
                      - text: "*"
                      - generic [ref=f1e142]: Bộ đề thi
                    - generic [ref=f1e146] [cursor=pointer]:
                      - generic [ref=f1e147]:
                        - generic "STQST-cb25737f-set" [ref=f1e148]
                        - combobox "* Bộ đề thi" [ref=f1e149]
                      - img "down" [ref=f1e151]
                  - generic [ref=f1e159] [cursor=pointer]:
                    - checkbox "Đề thi có phần tự luận (Essay)" [checked] [active] [ref=f1e161]
                    - generic [ref=f1e163]: Đề thi có phần tự luận (Essay)
                  - generic [ref=f1e164]:
                    - generic [ref=f1e165]: File đề thi (PDF)
                    - generic [ref=f1e166]:
                      - button "file-pdf Chọn file PDF" [ref=f1e169] [cursor=pointer]:
                        - img "file-pdf" [ref=f1e171]
                        - generic [ref=f1e174]: Chọn file PDF
                      - generic [ref=f1e177]:
                        - img "paper-clip" [ref=f1e179]
                        - generic "system-fixture.pdf" [ref=f1e182]
                        - button [ref=f1e184] [cursor=pointer]:
                          - img "delete" [ref=f1e186]
                    - paragraph [ref=f1e189]: ✓ Đã sẵn sàng để phân tích
                  - button "robot Phân tích bằng AI" [ref=f1e190] [cursor=pointer]:
                    - img "robot" [ref=f1e192]
                    - generic [ref=f1e195]: Phân tích bằng AI
              - generic [ref=f1e197]:
                - generic [ref=f1e198]: Chế độ chỉnh sửa đang bật
                - generic [ref=f1e202]:
                  - generic [ref=f1e203]:
                    - generic [ref=f1e204]:
                      - generic [ref=f1e205]:
                        - img "book" [ref=f1e206]
                        - text: Phần số 1
                      - 'textbox "Tiêu đề phần (vd: Listening Section 1)" [ref=f1e209]': Part 1
                    - button "delete Xóa Part" [ref=f1e210] [cursor=pointer]:
                      - img "delete" [ref=f1e212]
                      - generic [ref=f1e215]: Xóa Part
                  - generic [ref=f1e216]:
                    - generic [ref=f1e217]:
                      - img "info-circle" [ref=f1e218]
                      - generic [ref=f1e222]: Hướng dẫn làm bài
                    - textbox "Mô tả hướng dẫn cho thí sinh..." [ref=f1e223]
                  - generic [ref=f1e224]:
                    - generic [ref=f1e225]: Media của Part (Audio/Hình ảnh chung)
                    - button "upload Thêm file (Ảnh/Audio)" [ref=f1e229] [cursor=pointer]:
                      - img "upload" [ref=f1e231]
                      - generic [ref=f1e234]: Thêm file (Ảnh/Audio)
                  - generic [ref=f1e235]:
                    - generic [ref=f1e236]:
                      - heading "Nhóm câu hỏi" [level=4] [ref=f1e237]
                      - button "plus Thêm nhóm" [ref=f1e238] [cursor=pointer]:
                        - img "plus" [ref=f1e240]
                        - generic [ref=f1e244]: Thêm nhóm
                    - generic [ref=f1e245]:
                      - generic [ref=f1e246]:
                        - generic [ref=f1e247]:
                          - generic [ref=f1e248]:
                            - img "tags" [ref=f1e249]
                            - generic [ref=f1e252]: "Nhóm câu:"
                          - generic [ref=f1e253]:
                            - generic [ref=f1e254]:
                              - generic "1" [ref=f1e256]:
                                - generic [aria-hidden] [ref=f1e258] [cursor=pointer]
                              - combobox [ref=f1e263]
                            - img "down" [ref=f1e265]
                        - button "delete Xóa nhóm" [ref=f1e268] [cursor=pointer]:
                          - img "delete" [ref=f1e270]
                          - generic [ref=f1e273]: Xóa nhóm
                      - textbox "Hướng dẫn hoặc văn bản đọc hiểu cho nhóm câu hỏi này..." [ref=f1e274]: Test group instruction
                      - button "upload Thêm file (Ảnh/Audio)" [ref=f1e279] [cursor=pointer]:
                        - img "upload" [ref=f1e281]
                        - generic [ref=f1e284]: Thêm file (Ảnh/Audio)
                  - generic [ref=f1e286]:
                    - generic [ref=f1e287]:
                      - generic [ref=f1e288]:
                        - generic [ref=f1e289]:
                          - generic [ref=f1e290]: CÂU 1
                          - generic [ref=f1e293] [cursor=pointer]:
                            - generic [ref=f1e294]:
                              - generic "Tự luận" [ref=f1e295]
                              - combobox [ref=f1e296]
                            - img "setting" [ref=f1e298]
                        - generic [ref=f1e301]:
                          - button "plus Thêm câu phía trên" [ref=f1e302] [cursor=pointer]:
                            - img "plus" [ref=f1e304]
                            - generic [ref=f1e308]: Thêm câu phía trên
                          - button [ref=f1e309] [cursor=pointer]:
                            - img "delete" [ref=f1e311]
                      - generic [ref=f1e314]:
                        - generic [ref=f1e315]:
                          - img "question-circle" [ref=f1e316]
                          - text: Nội dung câu hỏi
                        - textbox "Nhập nội dung câu hỏi..." [ref=f1e320]: System question 1
                      - button "upload Thêm file (Ảnh/Audio)" [ref=f1e326] [cursor=pointer]:
                        - img "upload" [ref=f1e328]
                        - generic [ref=f1e331]: Thêm file (Ảnh/Audio)
                      - generic [ref=f1e333]:
                        - generic [ref=f1e334]:
                          - generic [ref=f1e335]: Gợi ý / Từ khóa đáp án
                          - textbox "Nhập nội dung đáp án..." [ref=f1e336]: system essay keyword
                        - generic [ref=f1e337]:
                          - generic [ref=f1e338]: Điểm
                          - spinbutton "0.0" [ref=f1e339]: "2"
                    - generic [ref=f1e340]:
                      - button "plus Thêm câu hỏi Trắc nghiệm" [ref=f1e341] [cursor=pointer]:
                        - img "plus" [ref=f1e343]
                        - generic [ref=f1e347]: Thêm câu hỏi Trắc nghiệm
                      - button "file-text Thêm câu hỏi Tự luận" [ref=f1e348] [cursor=pointer]:
                        - img "file-text" [ref=f1e350]
                        - generic [ref=f1e353]: Thêm câu hỏi Tự luận
                - button "plus-circle Thêm Part mới (Phần thi mới)" [ref=f1e354] [cursor=pointer]:
                  - img "plus-circle" [ref=f1e356]
                  - generic [ref=f1e360]: Thêm Part mới (Phần thi mới)
  - button "Open Next.js Dev Tools" [ref=f1e366] [cursor=pointer]
  - alert [ref=f1e370]
```

# Test source

```ts
  1  | import { selectAntOption } from '../../../helpers/browser/antd-select.helper';
  2  | import { TakeExamPage } from '../../../playwright/pages/student/take-exam.page';
  3  | import { loginInBrowser } from '../../../helpers/browser/login.helper';
  4  | import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
  5  | import { environment } from '../../../config/environment';
  6  | import { AdminExamCreatePage } from '../../../playwright/pages/admin/exam-create.page';
  7  | import { test, expect } from '../../../playwright/fixtures/qst.fixture';
  8  | import { installParsedDraft, tinyPdf } from './qst.system.helpers';
  9  | 
  10 | test('ST-QST003-05a - Đổi loại câu hỏi nhiều đáp án, điền khuyết, tự luận rồi lưu', async ({ page, exm, actorPage }) => {
  11 |   test.setTimeout(120000);
  12 |   test.skip(process.env.SYSTEM_STORAGE_INTEGRATION !== 'yes', 'Requires the isolated Supabase test bucket');
  13 |   const set = await exm.set();
  14 |   const title = `${exm.namespace}-question-type-editor`;
  15 |   const adminToken = await exm.token(SEED_ACCOUNTS.ADMIN);
  16 |   let objectKey: string | undefined;
  17 | 
  18 |   await installParsedDraft(page, 1);
  19 |   await loginInBrowser(page, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD, 'admin');
  20 |   const editor = new AdminExamCreatePage(page);
  21 |   await editor.open();
  22 |   await editor.fillBasics({ title, codes: ['STQ1'], examSetName: set.name });
  23 | 
  24 |   try {
  25 |     const upload = await editor.uploadPdf(tinyPdf);
  26 |     objectKey = upload.data.objectKey;
  27 |     await expect(editor.questionBlocks()).toHaveCount(1);
  28 |     const question = editor.questionBlocks().first();
  29 |     const typeSelect = question.locator('.ant-select').first();
  30 | 
  31 |     await typeSelect.click();
  32 |     await selectAntOption(page, 'Trắc nghiệm nhiều đáp án');
  33 |     await expect(question.locator('.ant-select').nth(1)).toHaveClass(/ant-select-multiple/);
  34 | 
  35 |     await question.locator('.ant-select').first().click();
  36 |     await selectAntOption(page, 'Điền vào chỗ trống');
  37 |     await expect(question.getByPlaceholder('Nhập nội dung đáp án...')).toBeVisible();
  38 | 
  39 |     await question.locator('.ant-select').first().click();
  40 |     await selectAntOption(page, 'Tự luận');
  41 |     await expect(question.getByText('Gợi ý / Từ khóa đáp án', { exact: true })).toBeVisible();
  42 |     await expect(question.locator('.grid .ant-tag')).toHaveCount(0);
  43 |     await question.getByPlaceholder('Nhập nội dung đáp án...').fill('system essay keyword');
  44 |     await question.locator('input[type="number"]').fill('2');
  45 |     await page.getByRole('checkbox', { name: /Đề thi có phần tự luận/ }).check();
  46 | 
  47 |     const saveRequest = editor.save();
  48 |     const response = await saveRequest;
  49 |     expect(response.ok()).toBe(true);
  50 |     const body = await response.json();
  51 |     expect(body.success).toBe(true);
  52 |     exm.examIds.push(body.data.examId);
  53 |     await expect(page.getByText('Tạo đề thi thành công! Dữ liệu đề được giữ nguyên.', { exact: true })).toBeVisible();
  54 | 
  55 |     const saved = await exm.db.exam.findUniqueOrThrow({
  56 |       where: { examId: body.data.examId },
  57 |       include: { parts: { include: { questionGroup: { include: { questions: true } } } } },
  58 |     });
  59 |     const savedQuestion = saved.parts[0].questionGroup[0].questions[0];
  60 |     exm.questionIds.push(savedQuestion.questionId);
  61 |     expect(savedQuestion.questionType).toBe('ESSAY');
  62 |     expect(await exm.db.questionAnswer.findUniqueOrThrow({ where: { questionId: savedQuestion.questionId } }))
  63 |       .toMatchObject({ correctAnswer: ['system essay keyword'], points: 2 });
  64 |     const session = await exm.prepareStudentView(set.examSetId, saved.examId);
  65 |     const student = await actorPage();
  66 |     await loginInBrowser(student, SEED_ACCOUNTS.STUDENT_1, SEED_PASSWORD, 'student');
  67 |     await new TakeExamPage(student).joinFromSchedule(session.examSessionCode, session.examSessionId);
  68 |     await student.getByRole('tab', { name: /TỰ LUẬN/ }).click();
  69 |     await expect(student.getByText(savedQuestion.content, { exact: true })).toBeVisible();
  70 |     await expect(student.locator('.ant-tabs-tabpane-active textarea')).toBeVisible();
  71 |     await expect(student.locator('.ant-tabs-tabpane-active input[type=radio]')).toHaveCount(0);
  72 |   } finally {
  73 |     if (objectKey) {
> 74 |       await page.request.delete(`${environment.backendUrl}/storage/exam-pdf`, {
     |                                ^ Error: apiRequestContext.delete: Target page, context or browser has been closed
  75 |         headers: { Authorization: `Bearer ${adminToken}` }, data: { filePath: objectKey },
  76 |       });
  77 |     }
  78 |   }
  79 | });
  80 | 
```