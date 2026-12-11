import { test, expect } from '../../../playwright/fixtures/mon.fixture';
import { monitoredExam, observeRealFocus, captureTransientMessage } from './mon.system.helper';

// Preserve native background/visibility behavior for this spec only.
test.use({
  launchOptions: {
    ignoreDefaultArgs: [
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
    ],
  },
});

test('ST-MON003-01a - Chuyển tab, cảnh báo sinh viên và ghi nhận TAB_SWITCHING', async ({ page, att, actorPage }) => {
  test.setTimeout(180000);
  test.skip(process.env.SYSTEM_REAL_FOCUS !== 'yes', 'Requires real tab visibility changes; run headed Chromium');
  test.skip(test.info().project.use.headless !== false, 'Requires headed Chromium; run npm run test:system:focus');
  const student = await actorPage();
  // Open a real sibling tab from the browser, not a new automation target.
  const [other] = await Promise.all([
    student.waitForEvent('popup'),
    student.evaluate(() => { window.open('about:blank', '_blank'); }),
  ]);
  const windowId = async (p: typeof student) => {
    const cdp = await p.context().newCDPSession(p);
    try { return (await cdp.send('Browser.getWindowForTarget')).windowId; }
    finally { await cdp.detach(); }
  };
  expect(await windowId(other), 'Both pages must share the same native Chromium window').toBe(await windowId(student));
  const x = await monitoredExam(att, page, student, 0, 0);
  const ids = new Set((await x.frauds()).map(v => v.fraudDetailId));
  await test.step('Chuyển tab ba giây và quay lại, quan sát cảnh báo', async () => {
    const warning = await captureTransientMessage(student,'Cảnh báo: Bạn vừa rời khỏi trang thi!');
    let start: number;
    try {
      start = await observeRealFocus(student, other, 'TAB_SWITCHING', x.attempt.examAttemptId);
      await warning.assertSeen();
    } finally { await warning.dispose(); }
    const added = (await x.frauds()).filter(v => !ids.has(v.fraudDetailId) && v.fraudType === 'TAB_SWITCHING');
    expect(added).toHaveLength(1);
    expect(added[0].occurredAt.getTime()).toBeGreaterThanOrEqual(start - 1000);
    expect(added[0].occurredAt.getTime()).toBeLessThanOrEqual(Date.now() + 1000);
    expect((await x.read()).warningCount).toBeGreaterThan(0);
  });
  await test.step('Đối chiếu nhật ký vi phạm của giám thị', async () => {
    await x.monitor.fraudLog();
    await expect(x.monitor.fraudCards(x.sv.studentCode, 'Chuyển Tab')).toHaveCount(1);
  });
});
