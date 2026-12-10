# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: mon\mon003.spec.ts >> ST-MON003-01a - Chuyển tab, cảnh báo sinh viên và ghi nhận TAB_SWITCHING
- Location: tests\system\mon\mon003.spec.ts:14:1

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
            - generic [ref=f1e160]: 00:58:34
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
  51  |   const otherCdp = await other.context().newCDPSession(other);
  52  |   try {
  53  |     await student.bringToFront();
  54  |     await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: false });
  55  |     await otherCdp.send('Emulation.setFocusEmulationEnabled', { enabled: false });
  56  |     await expect.poll(() => student.evaluate(() => ({ visible: document.visibilityState, focused: document.hasFocus() })))
  57  |       .toEqual({ visible: 'visible', focused: true });
  58  |     const start = Date.now();
  59  |     const responsePromise = student.waitForResponse(r => r.request().method() === 'POST'
  60  |       && new URL(r.url()).pathname.endsWith('/exam-attempts/' + attemptId + '/frauds')
  61  |       && r.request().postDataJSON()?.fraudType === kind, { timeout: 70000 });
  62  |     // Attach a rejection handler immediately, even if native focus fails first.
  63  |     void responsePromise.catch(() => {});
  64  |     await student.evaluate(() => {
  65  |       const w = window as any;
  66  |       const events: string[] = [];
  67  |       const blur = (e: Event) => { if (e.isTrusted) events.push('blur'); };
  68  |       const visibility = (e: Event) => {
  69  |         if (e.isTrusted && document.visibilityState === 'hidden') events.push('hidden');
  70  |       };
  71  |       window.addEventListener('blur', blur);
  72  |       document.addEventListener('visibilitychange', visibility);
  73  |       w.__itestRealFocus = { events, dispose: () => {
  74  |         window.removeEventListener('blur', blur);
  75  |         document.removeEventListener('visibilitychange', visibility);
  76  |       } };
  77  |     });
  78  |     try {
  79  |       console.log(`[focus] Activating other ${kind === 'TAB_SWITCHING' ? 'tab' : 'window'} for ${kind}. If OS activation is blocked, switch manually now.`);
  80  |       await otherCdp.send('Page.bringToFront');
  81  |       // Avoid clicking inside the target or polling through the test runner's
  82  |       // locator actions; inspect the native event history directly.
  83  |       if (kind === 'WINDOW_BLUR') await other.mouse.click(100, 100);
  84  |       await expect.poll(() => student.evaluate(focusKind => {
  85  |         const events: string[] = (window as any).__itestRealFocus.events;
  86  |         return focusKind === 'TAB_SWITCHING'
  87  |           ? events.includes('hidden')
  88  |           : events.includes('blur') && !document.hasFocus();
> 89  |       }, kind), { timeout: 60000, message: 'Expected trusted native Chromium focus/visibility event; use an unlocked headed desktop' }).toBe(true);
      |                                                                                                                                         ^ Error: Expected trusted native Chromium focus/visibility event; use an unlocked headed desktop
  90  |       await new Promise(r => setTimeout(r, 3000));
  91  |       if (kind === 'TAB_SWITCHING') {
  92  |         expect(await student.evaluate(() => document.visibilityState)).toBe('hidden');
  93  |       }
  94  |       const response = await responsePromise;
  95  |       expect(response.ok()).toBe(true);
  96  |       expect((await response.json()).success).toBe(true);
  97  |       return start;
  98  |     } catch (error) {
  99  |       console.log('[focus diagnostic]', JSON.stringify(await student.evaluate(() => ({
  100 |         events: (window as any).__itestRealFocus?.events,
  101 |         visibility: document.visibilityState,
  102 |         focused: document.hasFocus(),
  103 |         fullscreen: Boolean(document.fullscreenElement),
  104 |       })).catch(() => null)));
  105 |       throw error;
  106 |     } finally {
  107 |       await student.bringToFront();
  108 |       await student.evaluate(() => {
  109 |         const w = window as any;
  110 |         w.__itestRealFocus?.dispose();
  111 |         delete w.__itestRealFocus;
  112 |       });
  113 |     }
  114 |   } finally {
  115 |     try {
  116 |       await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  117 |       await otherCdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  118 |     } finally {
  119 |       await Promise.allSettled([cdp.detach(), otherCdp.detach()]);
  120 |     }
  121 |   }
  122 | }
  123 | 
  124 | /** Capture an actual rendered Ant message even if it disappears while the tab is hidden. */
  125 | export async function captureTransientMessage(page: Page, message: string) {
  126 |   await expect(page.getByText(message,{exact:true})).toHaveCount(0,{timeout:20000});
  127 |   await page.evaluate(text => {
  128 |     const w=window as any;
  129 |     w.__itestMessageObserver?.disconnect();
  130 |     w.__itestMessageSeen=false;
  131 |     const sample=()=>{
  132 |       for(const element of document.querySelectorAll('.ant-message-notice, .ant-notification-notice')){
  133 |         const html=element as HTMLElement;
  134 |         const style=getComputedStyle(html);
  135 |         if(html.innerText.trim()===text && html.getClientRects().length>0 &&
  136 |            style.display!=='none' && style.visibility!=='hidden')w.__itestMessageSeen=true;
  137 |       }
  138 |     };
  139 |     w.__itestMessageObserver=new MutationObserver(sample);
  140 |     w.__itestMessageObserver.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true});
  141 |     sample();
  142 |   },message);
  143 |   return {
  144 |     assertSeen:()=>expect.poll(()=>page.evaluate(()=>Boolean((window as any).__itestMessageSeen)),{timeout:15000}).toBe(true),
  145 |     dispose:()=>page.evaluate(()=>{(window as any).__itestMessageObserver?.disconnect();delete (window as any).__itestMessageObserver;delete (window as any).__itestMessageSeen;}),
  146 |   };
  147 | }
  148 | 
```