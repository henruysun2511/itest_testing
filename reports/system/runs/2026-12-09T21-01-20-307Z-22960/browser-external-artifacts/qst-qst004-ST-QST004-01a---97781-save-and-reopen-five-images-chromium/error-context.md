# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: qst\qst004.spec.ts >> ST-QST004-01a - Upload, preview, save and reopen five images
- Location: tests\system\qst\qst004.spec.ts:9:1

# Error details

```
Error: expect(received).toBeGreaterThan(expected)

Expected: > 0
Received:   0

Call Log:
- Timeout 15000ms exceeded while waiting on the predicate
```

# Page snapshot

```yaml
- generic [active] [ref=f1e1]:
  - generic [ref=f1e3]:
    - banner [ref=f1e4]:
      - generic [ref=f1e6]:
        - generic [ref=f1e7]: i
        - generic [ref=f1e8]: iTEST STUDENT
      - generic [ref=f1e9]:
        - generic [ref=f1e10]:
          - img "bell" [ref=f1e11] [cursor=pointer]
          - superscript [ref=f1e14]
        - generic [ref=f1e16] [cursor=pointer]:
          - generic [ref=f1e17]:
            - generic [ref=f1e18]: Test Student One
            - generic [ref=f1e19]: Sinh viên
          - img "user" [ref=f1e21]
    - main [ref=f1e24]:
      - generic [ref=f1e27]:
        - generic [ref=f1e28]:
          - heading "BÀI THI" [level=1] [ref=f1e30]
          - generic [ref=f1e33]:
            - tablist [ref=f1e34]:
              - tab "PHẦN 1" [selected] [ref=f1e38] [cursor=pointer]
            - tabpanel "PHẦN 1" [ref=f1e41]:
              - generic [ref=f1e42]:
                - generic [ref=f1e43]: Part 1
                - generic [ref=f1e45]:
                  - generic [ref=f1e46]:
                    - generic [ref=f1e47]: Thông tin nhóm câu hỏi
                    - generic [ref=f1e48]: Test group instruction
                  - generic [ref=f1e49]:
                    - generic [ref=f1e50]: "1"
                    - generic [ref=f1e52]:
                      - generic [ref=f1e53]:
                        - generic [ref=f1e54]: System question 1
                        - generic [ref=f1e55]: Trắc nghiệm (1 đáp án)
                      - radiogroup [ref=f1e57]:
                        - generic [ref=f1e58]:
                          - generic [ref=f1e59] [cursor=pointer]:
                            - radio "A. Answer A" [ref=f1e61]
                            - generic [ref=f1e63]:
                              - generic [ref=f1e64]: A.
                              - text: Answer A
                          - generic [ref=f1e65] [cursor=pointer]:
                            - radio "B. Answer B" [ref=f1e67]
                            - generic [ref=f1e69]:
                              - generic [ref=f1e70]: B.
                              - text: Answer B
                          - generic [ref=f1e71] [cursor=pointer]:
                            - radio "C. Answer C" [ref=f1e73]
                            - generic [ref=f1e75]:
                              - generic [ref=f1e76]: C.
                              - text: Answer C
                          - generic [ref=f1e77] [cursor=pointer]:
                            - radio "D. Answer D" [ref=f1e79]
                            - generic [ref=f1e81]:
                              - generic [ref=f1e82]: D.
                              - text: Answer D
        - generic [ref=f1e84]:
          - generic [ref=f1e86]:
            - paragraph [ref=f1e87]: Thời gian còn lại
            - generic [ref=f1e88]: 01:29:32
          - generic [ref=f1e91]:
            - generic [ref=f1e92]: Tiến độ làm bài
            - generic [ref=f1e95]:
              - generic [ref=f1e96]:
                - tablist [ref=f1e97]:
                  - tab "P.1" [selected] [ref=f1e101] [cursor=pointer]
                - tabpanel "P.1" [ref=f1e104]:
                  - button "1" [ref=f1e106]
              - generic [ref=f1e107]:
                - generic [ref=f1e108]:
                  - generic [ref=f1e109]: "Đã làm: 0"
                  - generic [ref=f1e110]: "Tổng: 1"
                - button "NỘP BÀI THI" [ref=f1e111] [cursor=pointer]
  - generic [ref=f1e117] [cursor=pointer]:
    - button "Open Next.js Dev Tools" [ref=f1e118]
    - generic [ref=f1e122]:
      - button "Open issues overlay" [ref=f1e123]:
        - generic [ref=f1e124]:
          - generic [aria-hidden] [ref=f1e125]: "3"
          - generic [ref=f1e126]: "4"
        - generic [ref=f1e127]:
          - text: Issue
          - generic [aria-hidden] [ref=f1e128]: s
      - button "Collapse issues badge" [ref=f1e129]
  - alert [ref=f1e132]
```

# Test source

```ts
  1  | import { TakeExamPage } from '../../../playwright/pages/student/take-exam.page';
  2  | import { loginInBrowser } from '../../../helpers/browser/login.helper';
  3  | import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
  4  | import { environment } from '../../../config/environment';
  5  | import { AdminExamCreatePage } from '../../../playwright/pages/admin/exam-create.page';
  6  | import { test, expect } from '../../../playwright/fixtures/qst.fixture';
  7  | import { installParsedDraft, tinyPdf, tinyPng } from './qst.system.helpers';
  8  | 
  9  | test('ST-QST004-01a - Upload, preview, save and reopen five images', async ({ page, exm, actorPage }) => {
  10 |   test.setTimeout(120000);
  11 |   test.skip(process.env.SYSTEM_MEDIA_INTEGRATION !== 'yes', 'Requires the configured Cloudinary test account');
  12 |   test.skip(process.env.SYSTEM_STORAGE_INTEGRATION !== 'yes', 'Requires the isolated Supabase test bucket');
  13 | 
  14 |   const set = await exm.set();
  15 |   const title = `${exm.namespace}-five-media`;
  16 |   const token = await exm.token(SEED_ACCOUNTS.ADMIN);
  17 |   const uploadedPublicIds: string[] = [];
  18 |   let pdfObjectKey: string | undefined;
  19 |   await installParsedDraft(page, 1);
  20 |   await loginInBrowser(page, SEED_ACCOUNTS.ADMIN, SEED_PASSWORD, 'admin');
  21 |   const editor = new AdminExamCreatePage(page);
  22 |   await editor.open();
  23 |   await editor.fillBasics({ title, codes: ['STQ4'], examSetName: set.name });
  24 | 
  25 |   try {
  26 |     const pdf = await editor.uploadPdf(tinyPdf);
  27 |     pdfObjectKey = pdf.data.objectKey;
  28 |     const part = page.locator('div.mb-10.bg-white').first();
  29 |     const fileInputs = part.locator('input[type="file"]');
  30 |     for (let index = 1; index <= 5; index++) {
  31 |       const responsePromise = page.waitForResponse(response => response.request().method() === 'POST'
  32 |         && new URL(response.url()).pathname.endsWith('/cloudinaries/media'));
  33 |       await fileInputs.first().setInputFiles({
  34 |         name: `system-image-${index}.png`, mimeType: 'image/png', buffer: tinyPng,
  35 |       });
  36 |       const response = await responsePromise;
  37 |       expect(response.ok()).toBe(true);
  38 |       const body = await response.json();
  39 |       expect(body.success).toBe(true);
  40 |       const publicId = body.data.publicId ?? body.data.public_id;
  41 |       expect(typeof publicId).toBe('string');
  42 |       uploadedPublicIds.push(publicId);
  43 |       await expect(page.getByText('Upload thành công', { exact: true }).first()).toBeVisible();
  44 |       await expect(part.locator('img[alt="media"]')).toHaveCount(index);
  45 |     }
  46 | 
  47 |     await editor.fillAnswerAndPoints();
  48 |     const saveResponse = await editor.save();
  49 |     expect(saveResponse.ok()).toBe(true);
  50 |     const saveBody = await saveResponse.json();
  51 |     expect(saveBody.success).toBe(true);
  52 |     exm.examIds.push(saveBody.data.examId);
  53 |     const saved = await exm.db.exam.findUniqueOrThrow({
  54 |       where: { examId: saveBody.data.examId },
  55 |       include: { parts: { include: { questionGroup: { include: { questions: true } } } } },
  56 |     });
  57 |     exm.questionIds.push(...saved.parts.flatMap(part => part.questionGroup.flatMap(group => group.questions.map(question => question.questionId))));
  58 |     expect(saved.parts).toHaveLength(1);
  59 |     expect(saved.parts[0].mediaUrls).toHaveLength(5);
  60 |     expect(saved.parts[0].mediaUrls.every(url => url.startsWith('https://'))).toBe(true);
  61 | 
  62 |     const detailResponse = await page.request.get(`${environment.backendUrl}/exams/${saved.examId}/detail`, {
  63 |       headers: { Authorization: `Bearer ${token}` },
  64 |     });
  65 |     expect(detailResponse.ok()).toBe(true);
  66 |     const detail = await detailResponse.json();
  67 |     expect(detail.data.parts[0].mediaUrls).toEqual(saved.parts[0].mediaUrls);
  68 |     const session = await exm.prepareStudentView(set.examSetId, saved.examId);
  69 |     const student = await actorPage();
  70 |     await loginInBrowser(student, SEED_ACCOUNTS.STUDENT_1, SEED_PASSWORD, 'student');
  71 |     await new TakeExamPage(student).joinFromSchedule(session.examSessionCode, session.examSessionId);
  72 |     const partView = student.locator('.ant-tabs-tabpane-active');
  73 |     for (const url of saved.parts[0].mediaUrls) {
  74 |       const images = partView.locator('img').filter({ visible: true });
> 75 |       await expect.poll(async () => images.evaluateAll((items, expected) => items.filter(i => (i as HTMLImageElement).src === expected && (i as HTMLImageElement).naturalWidth > 0).length, url), { timeout: 15000 }).toBeGreaterThan(0);
     |                                                                                                                                                                                                                       ^ Error: expect(received).toBeGreaterThan(expected)
  76 |     }
  77 |   } finally {
  78 |     for (const publicId of uploadedPublicIds) {
  79 |       await page.request.delete(`${environment.backendUrl}/cloudinaries/media`, {
  80 |         headers: { Authorization: `Bearer ${token}` },
  81 |         data: { publicId, resourceType: 'image' },
  82 |       });
  83 |     }
  84 |     if (pdfObjectKey) {
  85 |       await page.request.delete(`${environment.backendUrl}/storage/exam-pdf`, {
  86 |         headers: { Authorization: `Bearer ${token}` }, data: { filePath: pdfObjectKey },
  87 |       });
  88 |     }
  89 |   }
  90 | });
  91 | 
```