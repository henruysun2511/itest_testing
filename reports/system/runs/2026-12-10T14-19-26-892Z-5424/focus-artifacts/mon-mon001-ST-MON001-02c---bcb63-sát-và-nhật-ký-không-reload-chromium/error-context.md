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
Expected substring: "Thấp"
Received string:    "STMONSV02IP: 127.0.0.1Đang làm bàiVi phạm: 2 lần"
Timeout: 5000ms

Call log:
  - Expect "soft toContainText" locator('[data-testid^="exam-attempt-"]').filter({ has: getByText('SV02', { exact: true }) }) with timeout 5000ms
  - waiting for locator('[data-testid^="exam-attempt-"]').filter({ has: getByText('SV02', { exact: true }) })
    13 × locator resolved to <div data-testid="exam-attempt-c9edcd84-8895-45cd-be99-a907378af3e9" class="ant-card ant-card-bordered ant-card-hoverable rounded-xl border-2 transition-all duration-300 border-red-500 bg-red-50 css-dev-only-do-not-override-1d8anct css-var-root">…</div>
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
  1  | import { test, expect } from '../../../playwright/fixtures/mon.fixture';
  2  | import { monitoredExam, observeRealFocus, captureTransientMessage } from './mon.system.helper';
  3  | 
  4  | test('ST-MON001-02c - WINDOW_BLUR cập nhật giám sát và nhật ký không reload', async ({ page, att, actorPage }) => {
  5  |   test.setTimeout(180000);
  6  |   test.skip(process.env.SYSTEM_REAL_FOCUS !== 'yes', 'Requires real desktop focus; run headed Chromium');
  7  |   // A different browser context creates a separate Chromium window, not a sibling tab.
  8  |   const student = await actorPage(), other = await actorPage();
  9  |   await other.goto('about:blank');
  10 |   const x = await monitoredExam(att, page, student, 1, 1);
  11 |   const before = await x.frauds(), ids = new Set(before.map(v => v.fraudDetailId));
  12 |   const nav: string[] = [];
  13 |   page.on('framenavigated', frame => { if (frame === page.mainFrame()) nav.push(frame.url()); });
  14 |   await test.step('Rời cửa sổ ba giây, phát sinh đúng một WINDOW_BLUR', async () => {
  15 |     const warning = await captureTransientMessage(page,'Giám sát vi phạm: ' + x.sv.studentCode + ' (WINDOW_BLUR)');
  16 |     let start: number;
  17 |     try {
  18 |       start = await observeRealFocus(student, other, 'WINDOW_BLUR', x.attempt.examAttemptId);
  19 |       await warning.assertSeen();
  20 |     } finally { await warning.dispose(); }
  21 |     await expect.poll(async () => (await x.frauds()).filter(v => !ids.has(v.fraudDetailId)).length).toBe(1);
  22 |     const added = (await x.frauds()).filter(v => !ids.has(v.fraudDetailId));
  23 |     expect(added[0].fraudType).toBe('WINDOW_BLUR');
  24 |     expect(added[0].occurredAt.getTime()).toBeGreaterThanOrEqual(start - 1000);
  25 |     expect(added[0].occurredAt.getTime()).toBeLessThanOrEqual(Date.now() + 1000);
  26 |     expect(await x.read()).toMatchObject({ warningCount: 2, fraudLevel: 'LOW' });
  27 |     await expect(x.card).toContainText('Vi phạm: 2 lần');
> 28 |     await expect.soft(x.card).toContainText('Thấp');
     |                               ^ Error: expect(locator).toContainText(expected) failed
  29 |   });
  30 |   await test.step('Mở nhật ký, kiểm tra vi phạm mới và không tải lại', async () => {
  31 |     await x.monitor.fraudLog();
  32 |     await expect(x.monitor.fraudCards(x.sv.studentCode, 'Rời cửa sổ thi')).toHaveCount(1);
  33 |     expect(nav).toEqual([]);
  34 |   });
  35 | });
  36 | 
```