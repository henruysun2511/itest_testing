# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: qst\qst004.spec.ts >> ST-QST004-01a - Upload, preview, save and reopen five images
- Location: tests\system\qst\qst004.spec.ts:9:1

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
                      - text: STQST-ec1a5f7c-five-media
                  - generic [ref=f1e112]:
                    - generic [ref=f1e114]:
                      - text: "*"
                      - generic [ref=f1e115]: Mã đề (Nhiều mã)
                      - img "question-circle" [ref=f1e116]
                    - generic [ref=f1e123]:
                      - generic [ref=f1e124]:
                        - generic "STQ4" [ref=f1e126]:
                          - generic [aria-hidden] [ref=f1e128] [cursor=pointer]
                        - combobox "* Mã đề (Nhiều mã) question-circle" [ref=f1e133]
                      - img "down" [ref=f1e135]
                  - generic [ref=f1e139]:
                    - generic [ref=f1e141]:
                      - text: "*"
                      - generic [ref=f1e142]: Bộ đề thi
                    - generic [ref=f1e146] [cursor=pointer]:
                      - generic [ref=f1e147]:
                        - generic "STQST-ec1a5f7c-set" [ref=f1e148]
                        - combobox "* Bộ đề thi" [ref=f1e149]
                      - img "down" [ref=f1e151]
                  - generic [ref=f1e159] [cursor=pointer]:
                    - checkbox "Đề thi có phần tự luận (Essay)" [ref=f1e161]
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
                    - generic [ref=f1e226]:
                      - generic [ref=f1e227]:
                        - button [ref=f1e228] [cursor=pointer]:
                          - img "delete" [ref=f1e230]
                        - img "media" [ref=f1e233]
                      - generic [ref=f1e234]:
                        - button [ref=f1e235] [cursor=pointer]:
                          - img "delete" [ref=f1e237]
                        - img "media" [ref=f1e240]
                      - generic [ref=f1e241]:
                        - button [ref=f1e242] [cursor=pointer]:
                          - img "delete" [ref=f1e244]
                        - img "media" [ref=f1e247]
                      - generic [ref=f1e248]:
                        - button [ref=f1e249] [cursor=pointer]:
                          - img "delete" [ref=f1e251]
                        - img "media" [ref=f1e254]
                      - generic [ref=f1e255]:
                        - button [ref=f1e256] [cursor=pointer]:
                          - img "delete" [ref=f1e258]
                        - img "media" [ref=f1e261]
                    - button "upload Thêm file (Ảnh/Audio)" [ref=f1e265] [cursor=pointer]:
                      - img "upload" [ref=f1e267]
                      - generic [ref=f1e270]: Thêm file (Ảnh/Audio)
                  - generic [ref=f1e271]:
                    - generic [ref=f1e272]:
                      - heading "Nhóm câu hỏi" [level=4] [ref=f1e273]
                      - button "plus Thêm nhóm" [ref=f1e274] [cursor=pointer]:
                        - img "plus" [ref=f1e276]
                        - generic [ref=f1e280]: Thêm nhóm
                    - generic [ref=f1e281]:
                      - generic [ref=f1e282]:
                        - generic [ref=f1e283]:
                          - generic [ref=f1e284]:
                            - img "tags" [ref=f1e285]
                            - generic [ref=f1e288]: "Nhóm câu:"
                          - generic [ref=f1e289]:
                            - generic [ref=f1e290]:
                              - generic "1" [ref=f1e292]:
                                - generic [aria-hidden] [ref=f1e294] [cursor=pointer]
                              - combobox [ref=f1e299]
                            - img "down" [ref=f1e301]
                        - button "delete Xóa nhóm" [ref=f1e304] [cursor=pointer]:
                          - img "delete" [ref=f1e306]
                          - generic [ref=f1e309]: Xóa nhóm
                      - textbox "Hướng dẫn hoặc văn bản đọc hiểu cho nhóm câu hỏi này..." [ref=f1e310]: Test group instruction
                      - button "upload Thêm file (Ảnh/Audio)" [ref=f1e315] [cursor=pointer]:
                        - img "upload" [ref=f1e317]
                        - generic [ref=f1e320]: Thêm file (Ảnh/Audio)
                  - generic [ref=f1e322]:
                    - generic [ref=f1e323]:
                      - generic [ref=f1e324]:
                        - generic [ref=f1e325]:
                          - generic [ref=f1e326]: CÂU 1
                          - generic [ref=f1e329] [cursor=pointer]:
                            - generic [ref=f1e330]:
                              - generic "Trắc nghiệm 1 đáp án" [ref=f1e331]
                              - combobox [ref=f1e332]
                            - img "setting" [ref=f1e334]
                        - generic [ref=f1e337]:
                          - button "plus Thêm câu phía trên" [ref=f1e338] [cursor=pointer]:
                            - img "plus" [ref=f1e340]
                            - generic [ref=f1e344]: Thêm câu phía trên
                          - button [ref=f1e345] [cursor=pointer]:
                            - img "delete" [ref=f1e347]
                      - generic [ref=f1e350]:
                        - generic [ref=f1e351]:
                          - img "question-circle" [ref=f1e352]
                          - text: Nội dung câu hỏi
                        - textbox "Nhập nội dung câu hỏi..." [ref=f1e356]: System question 1
                      - generic [ref=f1e357]:
                        - generic [ref=f1e358]:
                          - generic [ref=f1e359]: A
                          - textbox [ref=f1e360]: Answer A
                        - generic [ref=f1e361]:
                          - generic [ref=f1e362]: B
                          - textbox [ref=f1e363]: Answer B
                        - generic [ref=f1e364]:
                          - generic [ref=f1e365]: C
                          - textbox [ref=f1e366]: Answer C
                        - generic [ref=f1e367]:
                          - generic [ref=f1e368]: D
                          - textbox [ref=f1e369]: Answer D
                      - button "upload Thêm file (Ảnh/Audio)" [ref=f1e375] [cursor=pointer]:
                        - img "upload" [ref=f1e377]
                        - generic [ref=f1e380]: Thêm file (Ảnh/Audio)
                      - generic [ref=f1e382]:
                        - generic [ref=f1e383]:
                          - generic [ref=f1e384]: Đáp án đúng
                          - generic [ref=f1e385] [cursor=pointer]:
                            - generic [ref=f1e386]:
                              - generic "A. Answer A" [ref=f1e387]
                              - combobox [ref=f1e388]
                            - img "down" [ref=f1e390]
                        - generic [ref=f1e393]:
                          - generic [ref=f1e394]: Điểm
                          - spinbutton "0.0" [active] [ref=f1e395]: "2"
                    - generic [ref=f1e396]:
                      - button "plus Thêm câu hỏi Trắc nghiệm" [ref=f1e397] [cursor=pointer]:
                        - img "plus" [ref=f1e399]
                        - generic [ref=f1e403]: Thêm câu hỏi Trắc nghiệm
                      - button "file-text Thêm câu hỏi Tự luận" [ref=f1e404] [cursor=pointer]:
                        - img "file-text" [ref=f1e406]
                        - generic [ref=f1e409]: Thêm câu hỏi Tự luận
                - button "plus-circle Thêm Part mới (Phần thi mới)" [ref=f1e410] [cursor=pointer]:
                  - img "plus-circle" [ref=f1e412]
                  - generic [ref=f1e416]: Thêm Part mới (Phần thi mới)
  - button "Open Next.js Dev Tools" [ref=f1e422] [cursor=pointer]
  - alert [ref=f1e426]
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
  75 |       await expect.poll(async () => images.evaluateAll((items, expected) => items.filter(i => (i as HTMLImageElement).src === expected && (i as HTMLImageElement).naturalWidth > 0).length, url), { timeout: 15000 }).toBeGreaterThan(0);
  76 |     }
  77 |   } finally {
  78 |     for (const publicId of uploadedPublicIds) {
> 79 |       await page.request.delete(`${environment.backendUrl}/cloudinaries/media`, {
     |                                ^ Error: apiRequestContext.delete: Target page, context or browser has been closed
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