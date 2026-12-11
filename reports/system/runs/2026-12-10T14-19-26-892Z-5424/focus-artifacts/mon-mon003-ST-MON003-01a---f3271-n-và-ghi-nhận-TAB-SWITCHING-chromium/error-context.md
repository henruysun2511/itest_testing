# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: mon\mon003.spec.ts >> ST-MON003-01a - Chuyển tab, cảnh báo sinh viên và ghi nhận TAB_SWITCHING
- Location: tests\system\mon\mon003.spec.ts:4:1

# Error details

```
Error: Expected trusted native Chromium focus/visibility event; use an unlocked headed desktop

Expected trusted native Chromium focus/visibility event; use an unlocked headed desktop

expect(received).toBe(expected) // Object.is equality

Expected: true
Received: false

Call Log:
- Timeout 60000ms exceeded while waiting on the predicate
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
                - generic [ref=f1e43]: Phần 1
                - generic [ref=f1e45]:
                  - generic [ref=f1e46]:
                    - generic [ref=f1e47]: Thông tin nhóm câu hỏi
                    - generic [ref=f1e48]: Nhóm 1
                  - generic [ref=f1e49]:
                    - generic [ref=f1e50]: "1"
                    - generic [ref=f1e52]:
                      - generic [ref=f1e53]:
                        - generic [ref=f1e54]: Câu 1
                        - generic [ref=f1e55]: Trắc nghiệm (1 đáp án)
                      - radiogroup [ref=f1e57]:
                        - generic [ref=f1e58]:
                          - generic [ref=f1e59] [cursor=pointer]:
                            - radio "A. Lựa chọn A câu 1" [ref=f1e61]
                            - generic [ref=f1e63]:
                              - generic [ref=f1e64]: A.
                              - text: Lựa chọn A câu 1
                          - generic [ref=f1e65] [cursor=pointer]:
                            - radio "B. Lựa chọn B câu 1" [ref=f1e67]
                            - generic [ref=f1e69]:
                              - generic [ref=f1e70]: B.
                              - text: Lựa chọn B câu 1
                          - generic [ref=f1e71] [cursor=pointer]:
                            - radio "C. Lựa chọn C câu 1" [ref=f1e73]
                            - generic [ref=f1e75]:
                              - generic [ref=f1e76]: C.
                              - text: Lựa chọn C câu 1
                          - generic [ref=f1e77] [cursor=pointer]:
                            - radio "D. Lựa chọn D câu 1" [ref=f1e79]
                            - generic [ref=f1e81]:
                              - generic [ref=f1e82]: D.
                              - text: Lựa chọn D câu 1
                - generic [ref=f1e85]:
                  - generic [ref=f1e86]: "2"
                  - generic [ref=f1e88]:
                    - generic [ref=f1e89]:
                      - generic [ref=f1e90]: Câu 2
                      - generic [ref=f1e91]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e93]:
                      - generic [ref=f1e94]:
                        - generic [ref=f1e95] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 2" [ref=f1e97]
                          - generic [ref=f1e99]:
                            - generic [ref=f1e100]: A.
                            - text: Lựa chọn A câu 2
                        - generic [ref=f1e101] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 2" [ref=f1e103]
                          - generic [ref=f1e105]:
                            - generic [ref=f1e106]: B.
                            - text: Lựa chọn B câu 2
                        - generic [ref=f1e107] [cursor=pointer]:
                          - radio "C. Lựa chọn C câu 2" [ref=f1e109]
                          - generic [ref=f1e111]:
                            - generic [ref=f1e112]: C.
                            - text: Lựa chọn C câu 2
                        - generic [ref=f1e113] [cursor=pointer]:
                          - radio "D. Lựa chọn D câu 2" [ref=f1e115]
                          - generic [ref=f1e117]:
                            - generic [ref=f1e118]: D.
                            - text: Lựa chọn D câu 2
                - generic [ref=f1e121]:
                  - generic [ref=f1e122]: "3"
                  - generic [ref=f1e124]:
                    - generic [ref=f1e125]:
                      - generic [ref=f1e126]: Câu 3
                      - generic [ref=f1e127]: Trắc nghiệm (1 đáp án)
                    - radiogroup [ref=f1e129]:
                      - generic [ref=f1e130]:
                        - generic [ref=f1e131] [cursor=pointer]:
                          - radio "A. Lựa chọn A câu 3" [ref=f1e133]
                          - generic [ref=f1e135]:
                            - generic [ref=f1e136]: A.
                            - text: Lựa chọn A câu 3
                        - generic [ref=f1e137] [cursor=pointer]:
                          - radio "B. Lựa chọn B câu 3" [ref=f1e139]
                          - generic [ref=f1e141]:
                            - generic [ref=f1e142]: B.
                            - text: Lựa chọn B câu 3
                        - generic [ref=f1e143] [cursor=pointer]:
                          - radio "C. Lựa chọn C câu 3" [ref=f1e145]
                          - generic [ref=f1e147]:
                            - generic [ref=f1e148]: C.
                            - text: Lựa chọn C câu 3
                        - generic [ref=f1e149] [cursor=pointer]:
                          - radio "D. Lựa chọn D câu 3" [ref=f1e151]
                          - generic [ref=f1e153]:
                            - generic [ref=f1e154]: D.
                            - text: Lựa chọn D câu 3
        - generic [ref=f1e156]:
          - generic [ref=f1e158]:
            - paragraph [ref=f1e159]: Thời gian còn lại
            - generic [ref=f1e160]: 00:58:44
          - generic [ref=f1e163]:
            - generic [ref=f1e164]: Tiến độ làm bài
            - generic [ref=f1e167]:
              - generic [ref=f1e168]:
                - tablist [ref=f1e169]:
                  - tab "P.1" [selected] [ref=f1e173] [cursor=pointer]
                - tabpanel "P.1" [ref=f1e176]:
                  - generic [ref=f1e177]:
                    - button "1" [ref=f1e178]
                    - button "2" [ref=f1e179]
                    - button "3" [ref=f1e180]
              - generic [ref=f1e181]:
                - generic [ref=f1e182]:
                  - generic [ref=f1e183]: "Đã làm: 0"
                  - generic [ref=f1e184]: "Tổng: 3"
                - status
                - button "NỘP BÀI THI" [ref=f1e185] [cursor=pointer]
  - generic [ref=f1e191] [cursor=pointer]:
    - button "Open Next.js Dev Tools" [ref=f1e192]
    - generic [ref=f1e196]:
      - button "Open issues overlay" [ref=f1e197]:
        - generic [ref=f1e198]:
          - generic [aria-hidden] [ref=f1e199]: "3"
          - generic [ref=f1e200]: "4"
        - generic [ref=f1e201]:
          - text: Issue
          - generic [aria-hidden] [ref=f1e202]: s
      - button "Collapse issues badge" [ref=f1e203]
  - alert [ref=f1e206]
```

# Test source

```ts
  1   | import { expect, type Page } from '@playwright/test';
  2   | import type { AttFixture } from '../../integration/att/att.helper';
  3   | import { enterExam } from '../../../playwright/fixtures/mon.fixture';
  4   | import { MonitorExamPage } from '../../../playwright/pages/teacher/monitor-exam.page';
  5   | import { loginInBrowser } from '../../../helpers/browser/login.helper';
  6   | import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
  7   | 
  8   | export async function monitoredExam(att: AttFixture, teacher: Page, student: Page, index: number, warningCount: number) {
  9   |   const set = await att.set([{ codes: ['101'], layout: [[3]], richOptions: true }]);
  10  |   const session = await att.session(set.examSetId, { duration: 60 });
  11  |   const sv = att.students[index];
  12  |   await att.register(session.examSessionId, sv);
  13  |   await student.bringToFront();
  14  |   await enterExam(student, att, session, sv.username);
  15  |   const attempt = await att.db.examAttempt.findUniqueOrThrow({
  16  |     where: { studentId_examSessionId: { studentId: sv.studentId, examSessionId: session.examSessionId } },
  17  |   });
  18  |   // Switching from the student context to the teacher page can emit one real
  19  |   // blur report during setup. Wait for it before restoring the baseline so the
  20  |   // request cannot race the baseline write.
  21  |   const setupFocusReport = student.waitForResponse(r => r.request().method() === 'POST'
  22  |     && new URL(r.url()).pathname.endsWith('/exam-attempts/' + attempt.examAttemptId + '/frauds'), { timeout: 5000 }).catch(() => null);
  23  |   await loginInBrowser(teacher, SEED_ACCOUNTS.TEACHER_1, SEED_PASSWORD, 'teacher');
  24  |   await setupFocusReport;
  25  |   // Restore only the requested historical baseline after initial browser focus changes.
  26  |   await att.db.fraudDetail.deleteMany({ where: { examAttemptId: attempt.examAttemptId } });
  27  |   for (let i = 0; i < warningCount; i++) {
  28  |     await att.db.fraudDetail.create({ data: { examAttemptId: attempt.examAttemptId, fraudType: 'NETWORK_DISRUPTION', occurredAt: new Date(Date.now() - (i + 1) * 60000) } });
  29  |   }
  30  |   await att.db.examAttempt.update({
  31  |     where: { examAttemptId: attempt.examAttemptId },
  32  |     data: { warningCount, fraudLevel: warningCount >= 3 ? 'MEDIUM' : warningCount >= 2 ? 'LOW' : null, status: 'IN_PROGRESS' },
  33  |   });
  34  |   const monitor = new MonitorExamPage(teacher);
  35  |   await monitor.open(session.examSessionId, session.examSessionCode);
  36  |   const card = monitor.studentCard(sv.studentCode);
  37  |   await expect(card).toBeVisible();
  38  |   if (warningCount) await expect(card).toContainText('Vi phạm: ' + warningCount + ' lần');
  39  |   return {
  40  |     session, sv, attempt, monitor, card,
  41  |     read: () => att.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: attempt.examAttemptId } }),
  42  |     frauds: () => att.db.fraudDetail.findMany({ where: { examAttemptId: attempt.examAttemptId }, orderBy: { occurredAt: 'asc' } }),
  43  |   };
  44  | }
  45  | 
  46  | /** Actual Chromium focus/visibility changes; no synthetic events or direct violation API. */
  47  | export async function observeRealFocus(student: Page, other: Page, kind: 'WINDOW_BLUR' | 'TAB_SWITCHING', attemptId: string) {
  48  |   // Playwright enables per-page focus emulation by default, which can keep
  49  |   // background tabs visible/focused. Disable it only for this real-focus step.
  50  |   const cdp = await student.context().newCDPSession(student);
  51  |   try {
  52  |     await student.bringToFront();
  53  |     await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: false });
  54  |     await expect.poll(() => student.evaluate(() => ({ visible: document.visibilityState, focused: document.hasFocus() })))
  55  |       .toEqual({ visible: 'visible', focused: true });
  56  |     const start = Date.now();
  57  |     const responsePromise = student.waitForResponse(r => r.request().method() === 'POST'
  58  |       && new URL(r.url()).pathname.endsWith('/exam-attempts/' + attemptId + '/frauds')
  59  |       && r.request().postDataJSON()?.fraudType === kind, { timeout: 70000 });
  60  |     // Attach a rejection handler immediately, even if native focus fails first.
  61  |     void responsePromise.catch(() => {});
  62  |     await student.evaluate(() => {
  63  |       const w = window as any;
  64  |       const events: string[] = [];
  65  |       const blur = (e: Event) => { if (e.isTrusted) events.push('blur'); };
  66  |       const visibility = (e: Event) => {
  67  |         if (e.isTrusted && document.visibilityState === 'hidden') events.push('hidden');
  68  |       };
  69  |       window.addEventListener('blur', blur);
  70  |       document.addEventListener('visibilitychange', visibility);
  71  |       w.__itestRealFocus = { events, dispose: () => {
  72  |         window.removeEventListener('blur', blur);
  73  |         document.removeEventListener('visibilitychange', visibility);
  74  |       } };
  75  |     });
  76  |     try {
  77  |       console.log(`[focus] Activating other ${kind === 'TAB_SWITCHING' ? 'tab' : 'window'} for ${kind}. If OS activation is blocked, switch manually now.`);
  78  |       await other.bringToFront();
  79  |       await other.mouse.click(100, 100);
  80  |       await expect.poll(() => student.evaluate(focusKind => {
  81  |         const events: string[] = (window as any).__itestRealFocus.events;
  82  |         return focusKind === 'TAB_SWITCHING'
  83  |           ? events.includes('hidden') && document.visibilityState === 'hidden'
  84  |           : events.includes('blur') && !document.hasFocus();
> 85  |       }, kind), { timeout: 60000, message: 'Expected trusted native Chromium focus/visibility event; use an unlocked headed desktop' }).toBe(true);
      |                                                                                                                                         ^ Error: Expected trusted native Chromium focus/visibility event; use an unlocked headed desktop
  86  |       await new Promise(r => setTimeout(r, 3000));
  87  |       const response = await responsePromise;
  88  |       expect(response.ok()).toBe(true);
  89  |       expect((await response.json()).success).toBe(true);
  90  |       return start;
  91  |     } finally {
  92  |       await student.bringToFront();
  93  |       await student.evaluate(() => {
  94  |         const w = window as any;
  95  |         w.__itestRealFocus?.dispose();
  96  |         delete w.__itestRealFocus;
  97  |       });
  98  |     }
  99  |   } finally {
  100 |     try { await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }); }
  101 |     finally { await cdp.detach(); }
  102 |   }
  103 | }
  104 | 
  105 | /** Capture an actual rendered Ant message even if it disappears while the tab is hidden. */
  106 | export async function captureTransientMessage(page: Page, message: string) {
  107 |   await expect(page.getByText(message,{exact:true})).toHaveCount(0,{timeout:20000});
  108 |   await page.evaluate(text => {
  109 |     const w=window as any;
  110 |     w.__itestMessageObserver?.disconnect();
  111 |     w.__itestMessageSeen=false;
  112 |     const sample=()=>{
  113 |       for(const element of document.querySelectorAll('.ant-message-notice, .ant-notification-notice')){
  114 |         const html=element as HTMLElement;
  115 |         const style=getComputedStyle(html);
  116 |         if(html.innerText.trim()===text && html.getClientRects().length>0 &&
  117 |            style.display!=='none' && style.visibility!=='hidden')w.__itestMessageSeen=true;
  118 |       }
  119 |     };
  120 |     w.__itestMessageObserver=new MutationObserver(sample);
  121 |     w.__itestMessageObserver.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true});
  122 |     sample();
  123 |   },message);
  124 |   return {
  125 |     assertSeen:()=>expect.poll(()=>page.evaluate(()=>Boolean((window as any).__itestMessageSeen)),{timeout:15000}).toBe(true),
  126 |     dispose:()=>page.evaluate(()=>{(window as any).__itestMessageObserver?.disconnect();delete (window as any).__itestMessageObserver;delete (window as any).__itestMessageSeen;}),
  127 |   };
  128 | }
  129 | 
```