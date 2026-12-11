# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: mon\mon001.spec.ts >> ST-MON001-02c - WINDOW_BLUR cập nhật giám sát và nhật ký không reload
- Location: tests\system\mon\mon001.spec.ts:4:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('Giám sát vi phạm: SV02 (WINDOW_BLUR)', { exact: true })
Expected: visible
Timeout: 20000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('Giám sát vi phạm: SV02 (WINDOW_BLUR)', { exact: true }) with timeout 20000ms
  - waiting for getByText('Giám sát vi phạm: SV02 (WINDOW_BLUR)', { exact: true })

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
  - 'heading "team Ca thi: STMON-3c6f8ec4-854ae2b3 Trực tuyến" [level=4]':
    - img "team"
    - text: "Ca thi: STMON-3c6f8ec4-854ae2b3 Trực tuyến"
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
      - status:
        - img "warning"
        - text: "Thí sinh cần chú ý: 1"
      - heading "Tất cả thí sinh trực tuyến" [level=5]
      - strong: STMON
      - text: "SV02 IP: 127.0.0.1 Đang làm bài"
      - img "warning"
      - text: "Vi phạm: 1 lần"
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
      - superscript: "1"
      - list:
        - listitem:
          - strong: Test Student Two
          - text: 04:19:31 Mất kết nối mạng SV02
- alert
```

# Test source

```ts
  1  | import { test, expect } from '../../../playwright/fixtures/mon.fixture';
  2  | import { monitoredExam, observeRealFocus } from './mon.system.helper';
  3  | 
  4  | test('ST-MON001-02c - WINDOW_BLUR cập nhật giám sát và nhật ký không reload', async ({ page, att, actorPage }) => {
  5  |   test.setTimeout(120000);
  6  |   test.skip(process.env.SYSTEM_REAL_FOCUS !== 'yes', 'Requires real desktop focus; run headed Chromium');
  7  |   const student = await actorPage(), other = await student.context().newPage();
  8  |   await other.goto('about:blank');
  9  |   const x = await monitoredExam(att, page, student, 1, 1);
  10 |   const before = await x.frauds(), ids = new Set(before.map(v => v.fraudDetailId));
  11 |   const nav: string[] = [];
  12 |   page.on('framenavigated', frame => { if (frame === page.mainFrame()) nav.push(frame.url()); });
  13 |   await test.step('Rời cửa sổ ba giây, phát sinh đúng một WINDOW_BLUR', async () => {
  14 |     const [start] = await Promise.all([
  15 |       observeRealFocus(student, other, 'WINDOW_BLUR', x.attempt.examAttemptId),
> 16 |       expect(page.getByText('Giám sát vi phạm: ' + x.sv.studentCode + ' (WINDOW_BLUR)', { exact: true })).toBeVisible({ timeout: 20000 }),
     |                                                                                                           ^ Error: expect(locator).toBeVisible() failed
  17 |     ]);
  18 |     await expect.poll(async () => (await x.frauds()).filter(v => !ids.has(v.fraudDetailId)).length).toBe(1);
  19 |     const added = (await x.frauds()).filter(v => !ids.has(v.fraudDetailId));
  20 |     expect(added[0].fraudType).toBe('WINDOW_BLUR');
  21 |     expect(added[0].occurredAt.getTime()).toBeGreaterThanOrEqual(start - 1000);
  22 |     expect(added[0].occurredAt.getTime()).toBeLessThanOrEqual(Date.now() + 1000);
  23 |     expect(await x.read()).toMatchObject({ warningCount: 2, fraudLevel: 'LOW' });
  24 |     await expect(x.card).toContainText('Vi phạm: 2 lần');
  25 |     await expect.soft(x.card).toContainText('Thấp');
  26 |   });
  27 |   await test.step('Mở nhật ký, kiểm tra vi phạm mới và không tải lại', async () => {
  28 |     await x.monitor.fraudLog();
  29 |     await expect(x.monitor.fraudCards(x.sv.studentCode, 'Rời cửa sổ thi')).toHaveCount(1);
  30 |     expect(nav).toEqual([]);
  31 |   });
  32 | });
  33 | 
```