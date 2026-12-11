# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: att\att004.spec.ts >> ST-ATT004-01 - Tải lại trang giữa chừng khôi phục đáp án và thời gian còn lại
- Location: tests\system\att\att004.spec.ts:5:1

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: true
Received: false
```

# Page snapshot

```yaml
- generic [active] [ref=f3e1]:
  - generic [ref=f3e3]:
    - banner [ref=f3e4]:
      - generic [ref=f3e6]:
        - generic [ref=f3e7]: i
        - generic [ref=f3e8]: iTEST STUDENT
      - generic [ref=f3e9]:
        - generic [ref=f3e10]:
          - img "bell" [ref=f3e11] [cursor=pointer]
          - superscript [ref=f3e14]
        - generic [ref=f3e16] [cursor=pointer]:
          - generic [ref=f3e17]:
            - generic [ref=f3e18]: Test Student One
            - generic [ref=f3e19]: Sinh viên
          - img "user" [ref=f3e21]
    - main [ref=f3e24]:
      - generic [ref=f3e27]:
        - generic [ref=f3e28]:
          - heading "STATT-13ec1b05-ea05cf44-6396-445d-9140-5b568e6522d3" [level=1] [ref=f3e30]
          - generic [ref=f3e33]:
            - tablist [ref=f3e34]:
              - tab "PHẦN 1" [selected] [ref=f3e38] [cursor=pointer]
            - tabpanel "PHẦN 1" [ref=f3e41]:
              - generic [ref=f3e42]:
                - generic [ref=f3e43]: Phần 1
                - generic [ref=f3e45]:
                  - generic [ref=f3e46]:
                    - generic [ref=f3e47]: Thông tin nhóm câu hỏi
                    - generic [ref=f3e48]: Nhóm 1
                  - generic [ref=f3e49]:
                    - generic [ref=f3e50]: "1"
                    - generic [ref=f3e52]:
                      - generic [ref=f3e53]:
                        - generic [ref=f3e54]: Câu 1
                        - generic [ref=f3e55]: Trắc nghiệm (1 đáp án)
                      - radiogroup [ref=f3e57]:
                        - generic [ref=f3e58]:
                          - generic [ref=f3e59] [cursor=pointer]:
                            - radio "A. Lựa chọn A câu 1" [ref=f3e61]
                            - generic [ref=f3e63]:
                              - generic [ref=f3e64]: A.
                              - text: Lựa chọn A câu 1
                          - generic [ref=f3e65] [cursor=pointer]:
                            - radio "B. Lựa chọn B câu 1" [ref=f3e67]
                            - generic [ref=f3e69]:
                              - generic [ref=f3e70]: B.
                              - text: Lựa chọn B câu 1
                          - generic [ref=f3e71] [cursor=pointer]:
                            - radio "C. Lựa chọn C câu 1" [ref=f3e73]
                            - generic [ref=f3e75]:
                              - generic [ref=f3e76]: C.
                              - text: Lựa chọn C câu 1
                          - generic [ref=f3e77] [cursor=pointer]:
                            - radio "D. Lựa chọn D câu 1" [ref=f3e79]
                            - generic [ref=f3e81]:
                              - generic [ref=f3e82]: D.
                              - text: Lựa chọn D câu 1
                - generic [ref=f3e85]:
                  - generic [ref=f3e86]: "2"
                  - generic [ref=f3e88]:
                    - generic [ref=f3e89]:
                      - generic [ref=f3e90]: Câu 2
                      - generic [ref=f3e91]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f3e93]:
                      - generic [ref=f3e94]:
                        - generic [ref=f3e95] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 2" [ref=f3e97]
                          - generic [ref=f3e99]:
                            - generic [ref=f3e100]: A.
                            - text: Lựa chọn A câu 2
                        - generic [ref=f3e101] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 2" [ref=f3e103]
                          - generic [ref=f3e105]:
                            - generic [ref=f3e106]: B.
                            - text: Lựa chọn B câu 2
                        - generic [ref=f3e107] [cursor=pointer]:
                          - radio "C. Lựa chọn C câu 2" [ref=f3e109]
                          - generic [ref=f3e111]:
                            - generic [ref=f3e112]: C.
                            - text: Lựa chọn C câu 2
                        - generic [ref=f3e113] [cursor=pointer]:
                          - radio "D. Lựa chọn D câu 2" [ref=f3e115]
                          - generic [ref=f3e117]:
                            - generic [ref=f3e118]: D.
                            - text: Lựa chọn D câu 2
                - generic [ref=f3e121]:
                  - generic [ref=f3e122]: "3"
                  - generic [ref=f3e124]:
                    - generic [ref=f3e125]:
                      - generic [ref=f3e126]: Câu 3
                      - generic [ref=f3e127]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f3e129]:
                      - generic [ref=f3e130]:
                        - generic [ref=f3e131] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 3" [ref=f3e133]
                          - generic [ref=f3e135]:
                            - generic [ref=f3e136]: A.
                            - text: Lựa chọn A câu 3
                        - generic [ref=f3e137] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 3" [ref=f3e139]
                          - generic [ref=f3e141]:
                            - generic [ref=f3e142]: B.
                            - text: Lựa chọn B câu 3
                        - generic [ref=f3e143] [cursor=pointer]:
                          - radio "C. Lựa chọn C câu 3" [ref=f3e145]
                          - generic [ref=f3e147]:
                            - generic [ref=f3e148]: C.
                            - text: Lựa chọn C câu 3
                        - generic [ref=f3e149] [cursor=pointer]:
                          - radio "D. Lựa chọn D câu 3" [ref=f3e151]
                          - generic [ref=f3e153]:
                            - generic [ref=f3e154]: D.
                            - text: Lựa chọn D câu 3
                - generic [ref=f3e157]:
                  - generic [ref=f3e158]: "4"
                  - generic [ref=f3e160]:
                    - generic [ref=f3e161]:
                      - generic [ref=f3e162]: Câu 4
                      - generic [ref=f3e163]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f3e165]:
                      - generic [ref=f3e166]:
                        - generic [ref=f3e167] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 4" [ref=f3e169]
                          - generic [ref=f3e171]:
                            - generic [ref=f3e172]: A.
                            - text: Lựa chọn A câu 4
                        - generic [ref=f3e173] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 4" [ref=f3e175]
                          - generic [ref=f3e177]:
                            - generic [ref=f3e178]: B.
                            - text: Lựa chọn B câu 4
                        - generic [ref=f3e179] [cursor=pointer]:
                          - radio "C. Lựa chọn C câu 4" [ref=f3e181]
                          - generic [ref=f3e183]:
                            - generic [ref=f3e184]: C.
                            - text: Lựa chọn C câu 4
                        - generic [ref=f3e185] [cursor=pointer]:
                          - radio "D. Lựa chọn D câu 4" [ref=f3e187]
                          - generic [ref=f3e189]:
                            - generic [ref=f3e190]: D.
                            - text: Lựa chọn D câu 4
                - generic [ref=f3e193]:
                  - generic [ref=f3e194]: "5"
                  - generic [ref=f3e196]:
                    - generic [ref=f3e197]:
                      - generic [ref=f3e198]: Câu 5
                      - generic [ref=f3e199]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f3e201]:
                      - generic [ref=f3e202]:
                        - generic [ref=f3e203] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 5" [ref=f3e205]
                          - generic [ref=f3e207]:
                            - generic [ref=f3e208]: A.
                            - text: Lựa chọn A câu 5
                        - generic [ref=f3e209] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 5" [ref=f3e211]
                          - generic [ref=f3e213]:
                            - generic [ref=f3e214]: B.
                            - text: Lựa chọn B câu 5
                        - generic [ref=f3e215] [cursor=pointer]:
                          - radio "C. Lựa chọn C câu 5" [ref=f3e217]
                          - generic [ref=f3e219]:
                            - generic [ref=f3e220]: C.
                            - text: Lựa chọn C câu 5
                        - generic [ref=f3e221] [cursor=pointer]:
                          - radio "D. Lựa chọn D câu 5" [ref=f3e223]
                          - generic [ref=f3e225]:
                            - generic [ref=f3e226]: D.
                            - text: Lựa chọn D câu 5
        - generic [ref=f3e228]:
          - generic [ref=f3e230]:
            - paragraph [ref=f3e231]: Thời gian còn lại
            - generic [ref=f3e232]: 00:39:43
          - generic [ref=f3e235]:
            - generic [ref=f3e236]: Tiến độ làm bài
            - generic [ref=f3e239]:
              - generic [ref=f3e240]:
                - tablist [ref=f3e241]:
                  - tab "P.1" [selected] [ref=f3e245] [cursor=pointer]
                - tabpanel "P.1" [ref=f3e248]:
                  - generic [ref=f3e249]:
                    - button "1" [ref=f3e250]
                    - button "2" [ref=f3e251]
                    - button "3" [ref=f3e252]
                    - button "4" [ref=f3e253]
                    - button "5" [ref=f3e254]
              - generic [ref=f3e255]:
                - generic [ref=f3e256]:
                  - generic [ref=f3e257]: "Đã làm: 0"
                  - generic [ref=f3e258]: "Tổng: 5"
                - status
                - button "NỘP BÀI THI" [ref=f3e259] [cursor=pointer]
  - generic [ref=f3e265] [cursor=pointer]:
    - button "Open Next.js Dev Tools" [ref=f3e266]
    - generic [ref=f3e270]:
      - button "Open issues overlay" [ref=f3e271]:
        - generic [ref=f3e272]:
          - generic [aria-hidden] [ref=f3e273]: "2"
          - generic [ref=f3e274]: "3"
        - generic [ref=f3e275]:
          - text: Issue
          - generic [aria-hidden] [ref=f3e276]: s
      - button "Collapse issues badge" [ref=f3e277]
  - alert [ref=f3e280]
```

# Test source

```ts
  1  | import { test, expect, enterExam } from '../../../playwright/fixtures/att.fixture';
  2  | 
  3  | const ago = (min: number) => new Date(Date.now() - min * 60000);
  4  | 
  5  | test('ST-ATT004-01 - Tải lại trang giữa chừng khôi phục đáp án và thời gian còn lại', async ({ page, att }) => {
  6  |   test.setTimeout(150000);
  7  |   const set = await att.set([{ codes: ['101'], layout: [[5]], richOptions: true }]);
  8  |   const session = await att.session(set.examSetId, { duration: 60, date: ago(25) });
  9  |   const sv = att.students[0];
  10 |   await att.register(session.examSessionId, sv);
  11 |   // Đã làm 20 phút (bắt đầu 20 phút trước), vào lại để tiếp tục.
  12 |   await att.attempt(session.examSessionId, sv, set.exams[0].examId, { status: 'DISCONNECTED', startTime: ago(20), lastResumedAt: ago(20), consumedTime: 0 });
  13 |   const ui = await enterExam(page, att, session, sv.username);
  14 |   const labels = ['A', 'B', 'C', 'D', 'A'];
  15 |   for (const [i, label] of labels.entries()) await ui.choose(i + 1, label);
  16 | 
  17 |   const leftBefore = await ui.remainingSeconds();
  18 |   expect(Math.abs(leftBefore - 40 * 60)).toBeLessThanOrEqual(30);
  19 |   const t0 = Date.now();
  20 |   await ui.reload();
  21 | 
  22 |   for (const [i, label] of labels.entries()) expect(await ui.isChosen(i + 1, label)).toBe(true);
  23 |   const elapsed = Math.round((Date.now() - t0) / 1000);
  24 |   expect(Math.abs((await ui.remainingSeconds()) - (leftBefore - elapsed))).toBeLessThanOrEqual(5);
  25 |   await expect(page.getByRole('button', { name: /NỘP BÀI THI/ })).toBeEnabled();
  26 | 
  27 |   // Preserve the original immediate-reload scenario above. Independently verify
  28 |   // acknowledged server recovery with local answer storage cleared.
  29 |   await ui.assertDraftSaved();
  30 |   await page.evaluate(id => localStorage.removeItem('exam_progress_'+id),session.examSessionId);
  31 |   const serverBefore=await ui.remainingSeconds(), t1=Date.now();
  32 |   await ui.reload();
> 33 |   for (const [i,label] of labels.entries()) expect(await ui.isChosen(i+1,label)).toBe(true);
     |                                                                                  ^ Error: expect(received).toBe(expected) // Object.is equality
  34 |   expect(Math.abs((await ui.remainingSeconds())-(serverBefore-Math.round((Date.now()-t1)/1000)))).toBeLessThanOrEqual(5);
  35 |   await expect(page.getByRole('button',{name:/NỘP BÀI THI/})).toBeEnabled();
  36 | });
  37 | 
  38 | test('ST-ATT004-03 - Sửa exam_endtime trong localStorage không kéo dài được thời gian làm bài', async ({ page, att }) => {
  39 |   test.setTimeout(150000);
  40 |   const set = await att.set([{ codes: ['101'], layout: [[3]], richOptions: true }]);
  41 |   const session = await att.session(set.examSetId, { duration: 60, date: ago(35) });
  42 |   const sv = att.students[0];
  43 |   await att.register(session.examSessionId, sv);
  44 |   await att.attempt(session.examSessionId, sv, set.exams[0].examId, { status: 'DISCONNECTED', startTime: ago(30), lastResumedAt: ago(30), consumedTime: 0 });
  45 |   const ui = await enterExam(page, att, session, sv.username);
  46 |   const key = `exam_endtime_${session.examSessionId}`;
  47 |   const serverLeft = await ui.remainingSeconds();
  48 |   expect(Math.abs(serverLeft - 30 * 60)).toBeLessThanOrEqual(30);
  49 |   const original = Number(await page.evaluate((k) => localStorage.getItem(k), key));
  50 | 
  51 |   await page.evaluate(([k, v]) => localStorage.setItem(k as string, String(v)), [key, original + 3600000]);
  52 |   const t0 = Date.now();
  53 |   await ui.reload();
  54 |   await page.waitForTimeout(1500);
  55 | 
  56 |   const elapsed = Math.round((Date.now() - t0) / 1000);
  57 |   expect(Math.abs((await ui.remainingSeconds()) - (serverLeft - elapsed))).toBeLessThanOrEqual(5);
  58 |   const stored = Number(await page.evaluate((k) => localStorage.getItem(k), key));
  59 |   expect(Math.abs(stored - original)).toBeLessThanOrEqual(5000);
  60 | });
  61 | 
```