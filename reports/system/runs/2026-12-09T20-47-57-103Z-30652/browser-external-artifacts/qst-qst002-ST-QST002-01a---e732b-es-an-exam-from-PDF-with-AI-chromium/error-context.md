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
Error: apiRequestContext.delete: Target page, context or browser has been closed
```

# Page snapshot

```yaml
- generic [ref=f2e1]:
  - generic [ref=f2e3]:
    - complementary [ref=f2e4]:
      - generic [ref=f2e6]:
        - generic [ref=f2e8]:
          - generic [ref=f2e9]: i
          - generic [ref=f2e10]: iTEST ADMIN
        - menu [ref=f2e12]:
          - menuitem "dashboard Tổng quan" [ref=f2e13] [cursor=pointer]:
            - img "dashboard" [ref=f2e14]
            - generic [ref=f2e17]: Tổng quan
          - menuitem "user Quản lý người dùng" [ref=f2e18] [cursor=pointer]:
            - img "user" [ref=f2e19]
            - generic [ref=f2e22]: Quản lý người dùng
          - menuitem "bank Quản lý chung" [ref=f2e23] [cursor=pointer]:
            - img "bank" [ref=f2e24]
            - generic [ref=f2e27]: Quản lý chung
          - menuitem "database Ngân hàng đề thi" [ref=f2e28] [cursor=pointer]:
            - img "database" [ref=f2e29]
            - generic [ref=f2e32]: Ngân hàng đề thi
          - menuitem "schedule Quản lý thi" [ref=f2e33] [cursor=pointer]:
            - img "schedule" [ref=f2e34]
            - generic [ref=f2e37]: Quản lý thi
          - menuitem "form Phân công chấm tự luận" [ref=f2e38] [cursor=pointer]:
            - img "form" [ref=f2e39]
            - generic [ref=f2e43]: Phân công chấm tự luận
          - menuitem "setting Cài đặt chung" [ref=f2e44] [cursor=pointer]:
            - img "setting" [ref=f2e45]
            - generic [ref=f2e48]: Cài đặt chung
        - button [ref=f2e50] [cursor=pointer]:
          - img "logout" [ref=f2e51]
          - text: Đăng xuất
    - generic [ref=f2e54]:
      - banner [ref=f2e55]:
        - button [ref=f2e56] [cursor=pointer]:
          - img "menu-fold" [ref=f2e58]
      - main [ref=f2e61]:
        - generic [ref=f2e63]:
          - generic [ref=f2e64]:
            - tablist [ref=f2e65]:
              - generic [ref=f2e67]:
                - tab "Danh sách đề thi" [selected] [ref=f2e69] [cursor=pointer]
                - tab "Tạo đề thi mới" [ref=f2e71] [cursor=pointer]
            - generic:
              - generic:
                - tabpanel "Danh sách đề thi"
          - generic [ref=f2e73]:
            - generic [ref=f2e74]:
              - generic [ref=f2e75]:
                - generic [ref=f2e77]:
                  - strong [ref=f2e79]: "Bộ đề:"
                  - generic [ref=f2e80] [cursor=pointer]:
                    - generic [ref=f2e81]:
                      - generic "STQST-c469c045-set" [ref=f2e82]
                      - combobox [ref=f2e83]
                    - img "down" [ref=f2e85]
                - generic [ref=f2e89]:
                  - strong [ref=f2e91]: "Trạng thái:"
                  - generic [ref=f2e92] [cursor=pointer]:
                    - generic [ref=f2e93]:
                      - generic: Chọn trạng thái
                      - combobox [ref=f2e94]
                    - img "down" [ref=f2e96]
                - generic [ref=f2e100]:
                  - generic [ref=f2e101]:
                    - searchbox "Tìm kiếm đề thi..." [active] [ref=f2e102]: STQST-c469c045-ai-created-exam
                    - button [ref=f2e104] [cursor=pointer]:
                      - img "close-circle" [ref=f2e105]
                  - button [ref=f2e108] [cursor=pointer]:
                    - img "search" [ref=f2e110]
              - generic [ref=f2e113]:
                - strong [ref=f2e116]: "Sắp xếp:"
                - generic [ref=f2e118] [cursor=pointer]:
                  - generic [ref=f2e119]:
                    - generic "Ngày tạo" [ref=f2e120]
                    - combobox [ref=f2e121]
                  - img "down" [ref=f2e123]
                - generic [ref=f2e127] [cursor=pointer]:
                  - generic [ref=f2e128]:
                    - generic "Giảm dần" [ref=f2e129]
                    - combobox [ref=f2e130]
                  - img "down" [ref=f2e132]
            - generic [ref=f2e137]:
              - table [ref=f2e141]:
                - rowgroup [ref=f2e145]:
                  - row [ref=f2e146]:
                    - columnheader "Tiêu đề" [ref=f2e147]
                    - columnheader "Trạng thái" [ref=f2e148]
                    - columnheader "Hành động" [ref=f2e149]
                - rowgroup [ref=f2e150]:
                  - row [ref=f2e151]:
                    - cell "STQST-c469c045-ai-created-exam" [ref=f2e152]
                    - cell "Đã duyệt" [ref=f2e153]
                    - cell [ref=f2e156]:
                      - button "file-pdf Xem đề PDF" [ref=f2e159] [cursor=pointer]:
                        - img "file-pdf" [ref=f2e161]
                        - generic [ref=f2e164]: Xem đề PDF
              - list [ref=f2e165]:
                - listitem "Previous Page" [ref=f2e166]:
                  - button [disabled] [ref=f2e167]:
                    - img "left" [ref=f2e168]
                - listitem "1" [ref=f2e171] [cursor=pointer]
                - listitem "Next Page" [ref=f2e173]:
                  - button [disabled] [ref=f2e174]:
                    - img "right" [ref=f2e175]
                - listitem [ref=f2e178]:
                  - generic [ref=f2e179]:
                    - generic [ref=f2e180]:
                      - generic "10 / page" [ref=f2e181]
                      - combobox "Page Size" [ref=f2e182]
                    - img "down" [ref=f2e184]
  - button "Open Next.js Dev Tools" [ref=f2e192] [cursor=pointer]
  - alert [ref=f2e196]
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