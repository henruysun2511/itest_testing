# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: att\att006.spec.ts >> ST-ATT006-02a - Giám thị tạm dừng lượt làm bài: màn sinh viên bị khóa, đồng hồ dừng
- Location: tests\system\att\att006.spec.ts:8:1

# Error details

```
Error: expect(received).toEqual(expected) // deep equality

- Expected  - 2
+ Received  + 2

  Object {
-   "clockAtPause": "≈40:00",
+   "clockAtPause": "39:29",
    "clockFrozenFor3Minutes": true,
-   "consumedTimeAbout20Min": true,
+   "consumedTimeAbout20Min": false,
    "dbStatus": "PAUSE",
    "notAutoSubmitted": true,
  }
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
      - generic [ref=f1e25]:
        - generic [ref=f1e27]:
          - img "warning" [ref=f1e29]
          - generic [ref=f1e32]: BÀI THI ĐANG TẠM DỪNG
          - generic [ref=f1e33]: Giám thị đã tạm dừng bài thi của bạn. Vui lòng chờ cho đến khi được tiếp tục.
        - generic [ref=f1e35]:
          - generic [ref=f1e36]:
            - heading "STATT-f29aa0a0-ce2c2700-5c51-4863-b885-8169c9354fd2" [level=1] [ref=f1e38]
            - generic [ref=f1e41]:
              - tablist [ref=f1e42]:
                - tab "PHẦN 1" [selected] [ref=f1e46] [cursor=pointer]
              - tabpanel "PHẦN 1" [ref=f1e49]:
                - generic [ref=f1e50]:
                  - generic [ref=f1e51]: Phần 1
                  - generic [ref=f1e53]:
                    - generic [ref=f1e54]:
                      - generic [ref=f1e55]: Thông tin nhóm câu hỏi
                      - generic [ref=f1e56]: Nhóm 1
                    - generic [ref=f1e57]:
                      - generic [ref=f1e58]: "1"
                      - generic [ref=f1e60]:
                        - generic [ref=f1e61]:
                          - generic [ref=f1e62]: Câu 1
                          - generic [ref=f1e63]: Trắc nghiệm (1 đáp án)
                        - radiogroup [ref=f1e65]:
                          - generic [ref=f1e66]:
                            - generic [ref=f1e67] [cursor=pointer]:
                              - radio "A. Lựa chọn A câu 1" [ref=f1e69]
                              - generic [ref=f1e71]:
                                - generic [ref=f1e72]: A.
                                - text: Lựa chọn A câu 1
                            - generic [ref=f1e73] [cursor=pointer]:
                              - radio "B. Lựa chọn B câu 1" [ref=f1e75]
                              - generic [ref=f1e77]:
                                - generic [ref=f1e78]: B.
                                - text: Lựa chọn B câu 1
                            - generic [ref=f1e79] [cursor=pointer]:
                              - radio "C. Lựa chọn C câu 1" [ref=f1e81]
                              - generic [ref=f1e83]:
                                - generic [ref=f1e84]: C.
                                - text: Lựa chọn C câu 1
                            - generic [ref=f1e85] [cursor=pointer]:
                              - radio "D. Lựa chọn D câu 1" [ref=f1e87]
                              - generic [ref=f1e89]:
                                - generic [ref=f1e90]: D.
                                - text: Lựa chọn D câu 1
                  - generic [ref=f1e93]:
                    - generic [ref=f1e94]: "2"
                    - generic [ref=f1e96]:
                      - generic [ref=f1e97]:
                        - generic [ref=f1e98]: Câu 2
                        - generic [ref=f1e99]: Trắc nghiệm (1 đáp án)
                      - radiogroup [ref=f1e101]:
                        - generic [ref=f1e102]:
                          - generic [ref=f1e103] [cursor=pointer]:
                            - radio "A. Lựa chọn A câu 2" [ref=f1e105]
                            - generic [ref=f1e107]:
                              - generic [ref=f1e108]: A.
                              - text: Lựa chọn A câu 2
                          - generic [ref=f1e109] [cursor=pointer]:
                            - radio "B. Lựa chọn B câu 2" [ref=f1e111]
                            - generic [ref=f1e113]:
                              - generic [ref=f1e114]: B.
                              - text: Lựa chọn B câu 2
                          - generic [ref=f1e115] [cursor=pointer]:
                            - radio "C. Lựa chọn C câu 2" [ref=f1e117]
                            - generic [ref=f1e119]:
                              - generic [ref=f1e120]: C.
                              - text: Lựa chọn C câu 2
                          - generic [ref=f1e121] [cursor=pointer]:
                            - radio "D. Lựa chọn D câu 2" [ref=f1e123]
                            - generic [ref=f1e125]:
                              - generic [ref=f1e126]: D.
                              - text: Lựa chọn D câu 2
                  - generic [ref=f1e129]:
                    - generic [ref=f1e130]: "3"
                    - generic [ref=f1e132]:
                      - generic [ref=f1e133]:
                        - generic [ref=f1e134]: Câu 3
                        - generic [ref=f1e135]: Trắc nghiệm (1 đáp án)
                      - radiogroup [ref=f1e137]:
                        - generic [ref=f1e138]:
                          - generic [ref=f1e139] [cursor=pointer]:
                            - radio "A. Lựa chọn A câu 3" [ref=f1e141]
                            - generic [ref=f1e143]:
                              - generic [ref=f1e144]: A.
                              - text: Lựa chọn A câu 3
                          - generic [ref=f1e145] [cursor=pointer]:
                            - radio "B. Lựa chọn B câu 3" [ref=f1e147]
                            - generic [ref=f1e149]:
                              - generic [ref=f1e150]: B.
                              - text: Lựa chọn B câu 3
                          - generic [ref=f1e151] [cursor=pointer]:
                            - radio "C. Lựa chọn C câu 3" [ref=f1e153]
                            - generic [ref=f1e155]:
                              - generic [ref=f1e156]: C.
                              - text: Lựa chọn C câu 3
                          - generic [ref=f1e157] [cursor=pointer]:
                            - radio "D. Lựa chọn D câu 3" [ref=f1e159]
                            - generic [ref=f1e161]:
                              - generic [ref=f1e162]: D.
                              - text: Lựa chọn D câu 3
          - generic [ref=f1e164]:
            - generic [ref=f1e166]:
              - paragraph [ref=f1e167]: Thời gian còn lại
              - generic [ref=f1e168]: 00:39:29
            - generic [ref=f1e171]:
              - generic [ref=f1e172]: Tiến độ làm bài
              - generic [ref=f1e175]:
                - generic [ref=f1e176]:
                  - tablist [ref=f1e177]:
                    - tab "P.1" [selected] [ref=f1e181] [cursor=pointer]
                  - tabpanel "P.1" [ref=f1e184]:
                    - generic [ref=f1e185]:
                      - button "1" [ref=f1e186]
                      - button "2" [ref=f1e187]
                      - button "3" [ref=f1e188]
                - generic [ref=f1e189]:
                  - generic [ref=f1e190]:
                    - generic [ref=f1e191]: "Đã làm: 0"
                    - generic [ref=f1e192]: "Tổng: 3"
                  - status
                  - button "NỘP BÀI THI" [ref=f1e193] [cursor=pointer]
  - generic [ref=f1e199] [cursor=pointer]:
    - button "Open Next.js Dev Tools" [ref=f1e200]
    - generic [ref=f1e204]:
      - button "Open issues overlay" [ref=f1e205]:
        - generic [ref=f1e206]:
          - generic [aria-hidden] [ref=f1e207]: "3"
          - generic [ref=f1e208]: "4"
        - generic [ref=f1e209]:
          - text: Issue
          - generic [aria-hidden] [ref=f1e210]: s
      - button "Collapse issues badge" [ref=f1e211]
  - alert [ref=f1e214]
```

# Test source

```ts
  1  | import { test, expect, enterExam } from '../../../playwright/fixtures/att.fixture';
  2  | import { MonitorExamPage } from '../../../playwright/pages/teacher/monitor-exam.page';
  3  | import { loginInBrowser } from '../../../helpers/browser/login.helper';
  4  | import { SEED_PASSWORD } from '../../../helpers/database/seed.constants';
  5  | 
  6  | const ago = (min: number) => new Date(Date.now() - min * 60000);
  7  | 
  8  | test('ST-ATT006-02a - Giám thị tạm dừng lượt làm bài: màn sinh viên bị khóa, đồng hồ dừng', async ({ page, actorPage, att }) => {
  9  |   test.setTimeout(330000);
  10 |   const set = await att.set([{ codes: ['101'], layout: [[3]], richOptions: true }]);
  11 |   const session = await att.session(set.examSetId, { duration: 60, date: ago(25) });
  12 |   const sv = att.students[0];
  13 |   await att.register(session.examSessionId, sv);
  14 |   const attempt = await att.attempt(session.examSessionId, sv, set.exams[0].examId, { status: 'DISCONNECTED', startTime: ago(20), lastResumedAt: ago(20), consumedTime: 0 });
  15 |   const ui = await enterExam(page, att, session, sv.username);
  16 | 
  17 |   const teacher = await actorPage();
  18 |   try {
  19 |     await test.step('GV01 mở màn giám sát, tạm dừng lượt của sinh viên A', async () => {
  20 |       await loginInBrowser(teacher, 'gv01', SEED_PASSWORD, 'teacher');
  21 |       const monitor = new MonitorExamPage(teacher);
  22 |       await monitor.open(session.examSessionId, session.examSessionCode);
  23 |       const card = monitor.studentCard(sv.studentCode);
  24 |       await expect(card).toBeVisible({ timeout: 20000 });
  25 |       await card.getByRole('img', { name: 'pause-circle' }).click();
  26 |       await teacher.getByRole('button', { name: 'Xác nhận' }).click();
  27 |     });
  28 | 
  29 |     await test.step('Màn sinh viên bị khóa, đồng hồ dừng trong 3 phút, không tự nộp', async () => {
  30 |       await expect(page.getByText('Bài thi của bạn đang bị tạm dừng!')).toBeVisible({ timeout: 15000 });
  31 |       await expect(page.getByText('BÀI THI ĐANG TẠM DỪNG')).toBeVisible();
  32 |       const left0 = await ui.remainingSeconds();
  33 |       await page.waitForTimeout(180000);
  34 |       const left1 = await ui.remainingSeconds();
  35 |       const row = await att.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: attempt.examAttemptId } });
  36 |       const mmss = (x: number) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
  37 |       expect({
  38 |         clockAtPause: Math.abs(left0 - 40 * 60) <= 30 ? '≈40:00' : mmss(left0),
  39 |         clockFrozenFor3Minutes: Math.abs(left1 - left0) <= 2 ? true : `${mmss(left0)} → ${mmss(left1)}`,
  40 |         notAutoSubmitted: !new URL(page.url()).pathname.endsWith('/result') && row.status !== 'COMPLETED',
  41 |         dbStatus: row.status,
  42 |         consumedTimeAbout20Min: Math.abs(row.consumedTime - 20 * 60) <= 30,
> 43 |       }).toEqual({ clockAtPause: '≈40:00', clockFrozenFor3Minutes: true, notAutoSubmitted: true, dbStatus: 'PAUSE', consumedTimeAbout20Min: true });
     |          ^ Error: expect(received).toEqual(expected) // deep equality
  44 |     });
  45 |   } finally {
  46 |     await teacher.close();
  47 |   }
  48 | });
  49 | 
```