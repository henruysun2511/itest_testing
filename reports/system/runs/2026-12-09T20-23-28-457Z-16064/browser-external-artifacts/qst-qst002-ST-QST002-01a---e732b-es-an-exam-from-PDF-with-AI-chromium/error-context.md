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
                      - text: STQST-ed0cfe4b-ai-created-exam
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
                    - generic [ref=f1e132]:
                      - generic: STQST-ed0cfe4b-set
                      - generic [ref=f1e133] [cursor=pointer]:
                        - generic [ref=f1e134]:
                          - generic "STQST-ed0cfe4b-set" [ref=f1e135]
                          - combobox "* Bộ đề thi" [active] [ref=f1e136]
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
                  - button "robot Phân tích bằng AI" [ref=f1e177] [cursor=pointer]:
                    - img "robot" [ref=f1e179]
                    - generic [ref=f1e182]: Phân tích bằng AI
              - generic [ref=f1e184]:
                - img "file-pdf" [ref=f1e186]
                - heading "Chưa có dữ liệu đề thi" [level=3] [ref=f1e189]
                - paragraph [ref=f1e190]: Điền thông tin bên trái và upload PDF để bắt đầu chỉnh sửa nội dung
  - button "Open Next.js Dev Tools" [ref=f1e196] [cursor=pointer]
  - alert [ref=f1e200]
```

# Test source

```ts
  1  | import { AdminExamListPage } from '../../../playwright/pages/admin/exam-list.page';
  2  | import { readFile } from 'node:fs/promises';
  3  | import { loginInBrowser } from '../../../helpers/browser/login.helper';
  4  | import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
  5  | import { environment } from '../../../config/environment';
  6  | import { AdminExamCreatePage } from '../../../playwright/pages/admin/exam-create.page';
  7  | import { test, expect } from '../../../playwright/fixtures/qst.fixture';
  8  | 
  9  | test('ST-QST002-01a - Admin creates an exam from PDF with AI', async ({ page, exm }) => {
  10 |   test.setTimeout(180000);
  11 |   test.skip(process.env.SYSTEM_AI_INTEGRATION !== 'yes', 'Requires the configured Gemini integration and source PDF');
  12 |   test.skip(process.env.SYSTEM_STORAGE_INTEGRATION !== 'yes', 'Requires the isolated Supabase test bucket');
  13 |   const pdfPath = process.env.SYSTEM_QST_EXAM_PDF;
  14 |   test.skip(!pdfPath, 'Set SYSTEM_QST_EXAM_PDF to the approved five-question fixture PDF');
  15 | 
  16 |   const set = await exm.set();
  17 |   const title = `${exm.namespace}-ai-created-exam`;
  18 |   const token = await exm.token(SEED_ACCOUNTS.ADMIN);
  19 |   let objectKey: string | undefined;
  20 |   await loginInBrowser(page, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD, 'admin');
  21 |   const editor = new AdminExamCreatePage(page);
  22 |   await editor.open();
  23 |   await editor.fillBasics({ title, codes: ['STQ2'], examSetName: set.name });
  24 | 
  25 |   try {
  26 |     const upload = await editor.uploadPdf({ name: 'system-ai-fixture.pdf', mimeType: 'application/pdf', buffer: await readFile(pdfPath!) });
  27 |     objectKey = upload.data.objectKey;
  28 |     const parsed = await editor.analyzePdf();
  29 |     expect(parsed.success).toBe(true);
  30 |     const data = parsed.data;
  31 |     expect(data.parts).toHaveLength(1);
  32 |     expect(data.parts[0].questionGroups).toHaveLength(2);
  33 |     expect(data.parts[0].questions).toHaveLength(5);
  34 |     await expect(editor.questionBlocks()).toHaveCount(5);
  35 |     await editor.fillAnswerAndPoints();
  36 |     const response = await editor.save();
  37 |     expect(response.ok()).toBe(true);
  38 |     const body = await response.json();
  39 |     expect(body.success).toBe(true);
  40 |     exm.examIds.push(body.data.examId);
  41 | 
  42 |     const saved = await exm.db.exam.findUniqueOrThrow({
  43 |       where: { examId: body.data.examId },
  44 |       include: { parts: { include: { questionGroup: { include: { questions: { include: { answers: true } } } } } } },
  45 |     });
  46 |     expect(saved.status).toBe('ACCEPTED');
  47 |     expect(saved.parts).toHaveLength(1);
  48 |     expect(saved.parts[0].questionGroup).toHaveLength(2);
  49 |     const questions = saved.parts.flatMap(part => part.questionGroup.flatMap(group => group.questions));
  50 |     expect(questions).toHaveLength(5);
  51 |     questions.forEach(question => exm.questionIds.push(question.questionId));
  52 |     const answers = await exm.db.questionAnswer.findMany({ where: { examId: saved.examId, questionId: { in: questions.map(q => q.questionId) } } });
  53 |     expect(answers).toHaveLength(5);
  54 |     for (const answer of answers) { expect(answer.correctAnswer).toEqual(['A']); expect(answer.points).toBe(2); }
  55 |     const list = new AdminExamListPage(page);
  56 |     await list.find(title);
  57 |     await expect(list.row(saved.examId)).toContainText(title);
  58 |     await expect(list.row(saved.examId)).toContainText('Đã duyệt');
  59 |   } finally {
  60 |     if (objectKey) {
> 61 |       await page.request.delete(`${environment.backendUrl}/storage/exam-pdf`, {
     |                                ^ Error: apiRequestContext.delete: Target page, context or browser has been closed
  62 |         headers: { Authorization: `Bearer ${token}` }, data: { filePath: objectKey },
  63 |       });
  64 |     }
  65 |   }
  66 | });
  67 | 
```