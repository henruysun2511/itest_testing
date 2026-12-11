# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: mon\mon003.spec.ts >> ST-MON003-01a - Chuyển tab, cảnh báo sinh viên và ghi nhận TAB_SWITCHING
- Location: tests\system\mon\mon003.spec.ts:4:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('Cảnh báo: Bạn vừa rời khỏi trang thi!', { exact: true })
Expected: visible
Timeout: 20000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('Cảnh báo: Bạn vừa rời khỏi trang thi!', { exact: true }) with timeout 20000ms
  - waiting for getByText('Cảnh báo: Bạn vừa rời khỏi trang thi!', { exact: true })

```

```yaml
- banner:
  - text: i iTEST STUDENT
  - img "bell"
  - superscript
  - text: Test Student One Sinh viên
  - img "user"
- main:
  - heading "BÀI THI" [level=1]
  - tablist:
    - tab "PHẦN 1" [selected]
  - tabpanel "PHẦN 1":
    - text: Phần 1 Thông tin nhóm câu hỏi Nhóm 1 1 Câu 1 Trắc nghiệm (1 đáp án)
    - radiogroup:
      - radio "A. Lựa chọn A câu 1"
      - text: A. Lựa chọn A câu 1
      - radio "B. Lựa chọn B câu 1"
      - text: B. Lựa chọn B câu 1
      - radio "C. Lựa chọn C câu 1"
      - text: C. Lựa chọn C câu 1
      - radio "D. Lựa chọn D câu 1"
      - text: D. Lựa chọn D câu 1
    - text: 2 Câu 2 Trắc nghiệm (1 đáp án)
    - radiogroup:
      - radio "A. Lựa chọn A câu 2"
      - text: A. Lựa chọn A câu 2
      - radio "B. Lựa chọn B câu 2"
      - text: B. Lựa chọn B câu 2
      - radio "C. Lựa chọn C câu 2"
      - text: C. Lựa chọn C câu 2
      - radio "D. Lựa chọn D câu 2"
      - text: D. Lựa chọn D câu 2
    - text: 3 Câu 3 Trắc nghiệm (1 đáp án)
    - radiogroup:
      - radio "A. Lựa chọn A câu 3"
      - text: A. Lựa chọn A câu 3
      - radio "B. Lựa chọn B câu 3"
      - text: B. Lựa chọn B câu 3
      - radio "C. Lựa chọn C câu 3"
      - text: C. Lựa chọn C câu 3
      - radio "D. Lựa chọn D câu 3"
      - text: D. Lựa chọn D câu 3
  - paragraph: Thời gian còn lại
  - text: 00:59:29 Tiến độ làm bài
  - tablist:
    - tab "P.1" [selected]
  - tabpanel "P.1":
    - button "1"
    - button "2"
    - button "3"
  - text: "Đã làm: 0 Tổng: 3"
  - button "NỘP BÀI THI"
- alert
```

# Test source

```ts
  1  | import { test, expect } from '../../../playwright/fixtures/mon.fixture';
  2  | import { monitoredExam, observeRealFocus } from './mon.system.helper';
  3  | 
  4  | test('ST-MON003-01a - Chuyển tab, cảnh báo sinh viên và ghi nhận TAB_SWITCHING', async ({ page, att, actorPage }) => {
  5  |   test.setTimeout(120000);
  6  |   test.skip(process.env.SYSTEM_REAL_FOCUS !== 'yes', 'Requires real tab visibility changes; run headed Chromium');
  7  |   const student = await actorPage();
  8  |   const other = await student.context().newPage();
  9  |   await other.goto('about:blank');
  10 |   const x = await monitoredExam(att, page, student, 0, 0);
  11 |   const ids = new Set((await x.frauds()).map(v => v.fraudDetailId));
  12 |   await test.step('Chuyển tab ba giây và quay lại, quan sát cảnh báo', async () => {
  13 |     const [start] = await Promise.all([
  14 |       observeRealFocus(student, other, 'TAB_SWITCHING', x.attempt.examAttemptId),
> 15 |       expect(student.getByText('Cảnh báo: Bạn vừa rời khỏi trang thi!', { exact: true })).toBeVisible({ timeout: 20000 }),
     |                                                                                           ^ Error: expect(locator).toBeVisible() failed
  16 |     ]);
  17 |     const added = (await x.frauds()).filter(v => !ids.has(v.fraudDetailId) && v.fraudType === 'TAB_SWITCHING');
  18 |     expect(added).toHaveLength(1);
  19 |     expect(added[0].occurredAt.getTime()).toBeGreaterThanOrEqual(start - 1000);
  20 |     expect(added[0].occurredAt.getTime()).toBeLessThanOrEqual(Date.now() + 1000);
  21 |     expect((await x.read()).warningCount).toBeGreaterThan(0);
  22 |   });
  23 |   await test.step('Đối chiếu nhật ký vi phạm của giám thị', async () => {
  24 |     await x.monitor.fraudLog();
  25 |     await expect(x.monitor.fraudCards(x.sv.studentCode, 'Chuyển Tab')).toHaveCount(1);
  26 |   });
  27 | });
  28 | 
```