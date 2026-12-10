# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: mon\mon001.spec.ts >> ST-MON001-02c - WINDOW_BLUR cập nhật giám sát và nhật ký không reload
- Location: tests\system\mon\mon001.spec.ts:4:1

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: locator('[data-testid^="exam-attempt-"]').filter({ has: getByText('SV02', { exact: true }) })
Expected substring: "Vi phạm: 1 lần"
Received string:    "STMONSV02IP: 127.0.0.1Đang làm bàiVi phạm: 2 lần"
Timeout: 5000ms

Call log:
  - Expect "toContainText" locator('[data-testid^="exam-attempt-"]').filter({ has: getByText('SV02', { exact: true }) }) with timeout 5000ms
  - waiting for locator('[data-testid^="exam-attempt-"]').filter({ has: getByText('SV02', { exact: true }) })
    10 × locator resolved to <div data-testid="exam-attempt-e6f0db4e-c3f9-4a2d-88ea-210d08549419" class="ant-card ant-card-bordered ant-card-hoverable rounded-xl border-2 transition-all duration-300 border-red-500 bg-red-50 css-dev-only-do-not-override-1d8anct css-var-root">…</div>
       - unexpected value "STMONSV02IP: 127.0.0.1Đang làm bàiVi phạm: 2 lần"

```

```yaml
- strong: STMON
- text: "SV02 IP: 127.0.0.1 Đang làm bài"
- img "warning"
- text: "Vi phạm: 2 lần"
- list:
  - listitem:
    - img "pause-circle"
  - listitem:
    - img "logout"
  - listitem:
    - img "save"
  - listitem:
    - img "thunderbolt"
  - listitem:
    - img "alert"
```

# Test source

```ts
  1  | import { expect, type Page } from '@playwright/test';
  2  | import type { AttFixture } from '../../integration/att/att.helper';
  3  | import { enterExam } from '../../../playwright/fixtures/mon.fixture';
  4  | import { MonitorExamPage } from '../../../playwright/pages/teacher/monitor-exam.page';
  5  | import { loginInBrowser } from '../../../helpers/browser/login.helper';
  6  | import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';
  7  | 
  8  | export async function monitoredExam(att: AttFixture, teacher: Page, student: Page, index: number, warningCount: number) {
  9  |   const set = await att.set([{ codes: ['101'], layout: [[3]], richOptions: true }]);
  10 |   const session = await att.session(set.examSetId, { duration: 60 });
  11 |   const sv = att.students[index];
  12 |   await att.register(session.examSessionId, sv);
  13 |   await student.bringToFront();
  14 |   await enterExam(student, att, session, sv.username);
  15 |   const attempt = await att.db.examAttempt.findUniqueOrThrow({
  16 |     where: { studentId_examSessionId: { studentId: sv.studentId, examSessionId: session.examSessionId } },
  17 |   });
  18 |   await loginInBrowser(teacher, SEED_ACCOUNTS.TEACHER_1, SEED_PASSWORD, 'teacher');
  19 |   // Restore only the requested historical baseline after initial browser focus changes.
  20 |   await att.db.fraudDetail.deleteMany({ where: { examAttemptId: attempt.examAttemptId } });
  21 |   for (let i = 0; i < warningCount; i++) {
  22 |     await att.db.fraudDetail.create({ data: { examAttemptId: attempt.examAttemptId, fraudType: 'NETWORK_DISRUPTION', occurredAt: new Date(Date.now() - (i + 1) * 60000) } });
  23 |   }
  24 |   await att.db.examAttempt.update({
  25 |     where: { examAttemptId: attempt.examAttemptId },
  26 |     data: { warningCount, fraudLevel: warningCount >= 3 ? 'MEDIUM' : warningCount >= 2 ? 'LOW' : null, status: 'IN_PROGRESS' },
  27 |   });
  28 |   const monitor = new MonitorExamPage(teacher);
  29 |   await monitor.open(session.examSessionId, session.examSessionCode);
  30 |   const card = monitor.studentCard(sv.studentCode);
  31 |   await expect(card).toBeVisible();
> 32 |   if (warningCount) await expect(card).toContainText('Vi phạm: ' + warningCount + ' lần');
     |                                        ^ Error: expect(locator).toContainText(expected) failed
  33 |   return {
  34 |     session, sv, attempt, monitor, card,
  35 |     read: () => att.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: attempt.examAttemptId } }),
  36 |     frauds: () => att.db.fraudDetail.findMany({ where: { examAttemptId: attempt.examAttemptId }, orderBy: { occurredAt: 'asc' } }),
  37 |   };
  38 | }
  39 | 
  40 | /** Actual browser focus/visibility changes; no synthetic events or direct violation API. */
  41 | export async function observeRealFocus(student: Page, other: Page, kind: 'WINDOW_BLUR' | 'TAB_SWITCHING', attemptId: string) {
  42 |   await student.bringToFront();
  43 |   await expect.poll(() => student.evaluate(() => ({ visible: document.visibilityState, focused: document.hasFocus() })))
  44 |     .toEqual({ visible: 'visible', focused: true });
  45 |   const start = Date.now();
  46 |   const [response] = await Promise.all([
  47 |     student.waitForResponse(r => r.request().method() === 'POST'
  48 |       && new URL(r.url()).pathname.endsWith('/exam-attempts/' + attemptId + '/frauds')
  49 |       && r.request().postDataJSON()?.fraudType === kind, { timeout: 70000 }),
  50 |     (async () => {
  51 |       console.log(`[focus] Switch to the about:blank tab now for ${kind}; return to the exam after about 3 seconds.`);
  52 |       await other.bringToFront();
  53 |       // A real browser input focuses the second page's window/tab on platforms
  54 |       // where target activation alone does not transfer desktop focus.
  55 |       await other.mouse.click(100, 100);
  56 |       try {
  57 |         await expect.poll(() => student.evaluate(focusKind => focusKind === 'TAB_SWITCHING' ? document.visibilityState === 'hidden' : !document.hasFocus(), kind),
  58 |           { timeout: 60000 }).toBe(true);
  59 |         // The prescribed three seconds is a real hold, not a synchronization sleep.
  60 |         await new Promise(r => setTimeout(r, 3000));
  61 |       } finally { await student.bringToFront(); }
  62 |     })(),
  63 |   ]);
  64 |   expect(response.ok()).toBe(true);
  65 |   expect((await response.json()).success).toBe(true);
  66 |   return start;
  67 | }
  68 | 
```