import { test, expect } from '../../../playwright/fixtures/mon.fixture';
import { monitoredExam, observeRealFocus, captureTransientMessage } from './mon.system.helper';

test('ST-MON001-02c - WINDOW_BLUR cập nhật giám sát và nhật ký không reload', async ({ page, att, actorPage }) => {
  test.setTimeout(180000);
  test.skip(process.env.SYSTEM_REAL_FOCUS !== 'yes', 'Requires real desktop focus; run headed Chromium');
  test.skip(test.info().project.use.headless !== false, 'Requires headed Chromium; run npm run test:system:focus');
  // A different browser context creates a separate Chromium window, not a sibling tab.
  const student = await actorPage(), other = await actorPage();
  await other.goto('about:blank');
  const x = await monitoredExam(att, page, student, 1, 1);
  const before = await x.frauds(), ids = new Set(before.map(v => v.fraudDetailId));
  const nav: string[] = [];
  page.on('framenavigated', frame => { if (frame === page.mainFrame()) nav.push(frame.url()); });
  await test.step('Rời cửa sổ ba giây, phát sinh đúng một WINDOW_BLUR', async () => {
    const warning = await captureTransientMessage(page,'Giám sát vi phạm: ' + x.sv.studentCode + ' (WINDOW_BLUR)');
    let start: number;
    try {
      start = await observeRealFocus(student, other, 'WINDOW_BLUR', x.attempt.examAttemptId);
      await warning.assertSeen();
    } finally { await warning.dispose(); }
    await expect.poll(async () => (await x.frauds()).filter(v => !ids.has(v.fraudDetailId)).length).toBe(1);
    const added = (await x.frauds()).filter(v => !ids.has(v.fraudDetailId));
    expect(added[0].fraudType).toBe('WINDOW_BLUR');
    expect(added[0].occurredAt.getTime()).toBeGreaterThanOrEqual(start - 1000);
    expect(added[0].occurredAt.getTime()).toBeLessThanOrEqual(Date.now() + 1000);
    expect(await x.read()).toMatchObject({ warningCount: 2, fraudLevel: 'LOW' });
    await expect(x.card).toContainText('Vi phạm: 2 lần');
    await expect.soft(x.card).toContainText('Thấp');
  });
  await test.step('Mở nhật ký, kiểm tra vi phạm mới và không tải lại', async () => {
    await x.monitor.fraudLog();
    await expect(x.monitor.fraudCards(x.sv.studentCode, 'Rời cửa sổ thi')).toHaveCount(1);
    expect(nav).toEqual([]);
  });
});
