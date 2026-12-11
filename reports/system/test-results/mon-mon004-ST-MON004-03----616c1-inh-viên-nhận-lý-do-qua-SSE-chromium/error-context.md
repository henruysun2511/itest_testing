# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: mon\mon004.spec.ts >> ST-MON004-03 - Lập quyết định cảnh báo và sinh viên nhận lý do qua SSE
- Location: tests\system\mon\mon004.spec.ts:6:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('[data-testid^="exam-attempt-"]').filter({ has: getByText('SV02', { exact: true }) })
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('[data-testid^="exam-attempt-"]').filter({ has: getByText('SV02', { exact: true }) }) with timeout 5000ms
  - waiting for locator('[data-testid^="exam-attempt-"]').filter({ has: getByText('SV02', { exact: true }) })

```

```yaml
- banner:
  - text: i iTEST TEACHER
  - menu:
    - menuitem "solution Quản lý thi":
      - img "solution"
      - text: Quản lý thi
    - menuitem "database Ngân hàng đề":
      - img "database"
      - text: Ngân hàng đề
    - menuitem "form Chấm tự luận":
      - img "form"
      - text: Chấm tự luận
  - img "bell"
  - superscript
  - text: Test Teacher One Giảng viên
  - img "user"
- main:
  - 'heading "team Ca thi: STMON-d25471af-72ca1977 Trực tuyến" [level=4]':
    - img "team"
    - text: "Ca thi: STMON-d25471af-72ca1977 Trực tuyến"
  - text: "Phòng: P.A101 • Giám thị: Test Teacher One IN_PROGRESS"
  - button "lock Khóa ca thi":
    - img "lock"
    - text: Khóa ca thi
  - button "pause-circle Tạm dừng":
    - img "pause-circle"
    - text: Tạm dừng
  - button "stop Kết thúc & Thu bài":
    - img "stop"
    - text: Kết thúc & Thu bài
  - main:
    - tablist:
      - tab "thunderbolt Theo dõi trực tuyến" [selected]:
        - img "thunderbolt"
        - text: Theo dõi trực tuyến
      - tab "file-text Danh sách chi tiết (Table)":
        - img "file-text"
        - text: Danh sách chi tiết (Table)
      - tab "warning Nhật ký vi phạm":
        - img "warning"
        - text: Nhật ký vi phạm
      - tab "user Danh sách thí sinh":
        - img "user"
        - text: Danh sách thí sinh
      - tab "file-text Đề thi":
        - img "file-text"
        - text: Đề thi
    - tabpanel "thunderbolt Theo dõi trực tuyến":
      - img "team"
      - text: Tổng số
      - heading "1" [level=4]
      - img "thunderbolt"
      - text: Đang thi
      - heading "1" [level=4]
      - img "warning"
      - text: Có vi phạm
      - heading "1" [level=4]
      - img "check-circle"
      - text: Đã nộp
      - heading "0" [level=4]
      - heading "warning Thí sinh cần chú ý" [level=5]:
        - img "warning"
        - text: Thí sinh cần chú ý
      - strong: Test Student Two
      - text: "SV02 IP: 127.0.0.1 Đang làm bài"
      - img "warning"
      - text: "Vi phạm: 3 lần"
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
      - heading "Tất cả thí sinh trực tuyến" [level=5]
      - strong: Test Student Two
      - text: "SV02 IP: 127.0.0.1 Đang làm bài"
      - img "warning"
      - text: "Vi phạm: 3 lần"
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
      - img "history"
      - text: Vi phạm mới nhất
      - superscript: "3"
      - list:
        - listitem:
          - strong: Test Student Two
          - text: 23:00:01 Mất kết nối mạng SV02
        - listitem:
          - strong: Test Student Two
          - text: 22:59:01 Mất kết nối mạng SV02
        - listitem:
          - strong: Test Student Two
          - text: 22:58:01 Mất kết nối mạng SV02
- alert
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
> 31 |   await expect(card).toBeVisible();
     |                      ^ Error: expect(locator).toBeVisible() failed
  32 |   if (warningCount) await expect(card).toContainText('Vi phạm: ' + warningCount + ' lần');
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
  49 |       && r.request().postDataJSON()?.fraudType === kind, { timeout: 20000 }),
  50 |     (async () => {
  51 |       await other.bringToFront();
  52 |       try {
  53 |         await expect.poll(() => student.evaluate(() => kind === 'TAB_SWITCHING' ? document.visibilityState === 'hidden' : !document.hasFocus()),
  54 |           { timeout: 5000 }).toBe(true);
  55 |         // The prescribed three seconds is a real hold, not a synchronization sleep.
  56 |         await new Promise(r => setTimeout(r, 3000));
  57 |       } finally { await student.bringToFront(); }
  58 |     })(),
  59 |   ]);
  60 |   expect(response.ok()).toBe(true);
  61 |   expect((await response.json()).success).toBe(true);
  62 |   return start;
  63 | }
  64 | 
```