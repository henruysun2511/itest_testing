import { test, expect } from '../../../playwright/fixtures/mon.fixture';
import { monitoredExam, observeRealFocus } from './mon.system.helper';

test('ST-MON003-01a - Chuyển tab, cảnh báo sinh viên và ghi nhận TAB_SWITCHING', async ({ page, att, actorPage }) => {
  test.setTimeout(120000);
  test.skip(process.env.SYSTEM_REAL_FOCUS !== 'yes', 'Requires real tab visibility changes; run headed Chromium');
  const student = await actorPage();
  const other = await student.context().newPage();
  await other.goto('about:blank');
  const x = await monitoredExam(att, page, student, 0, 0);
  const ids = new Set((await x.frauds()).map(v => v.fraudDetailId));
  await test.step('Chuyển tab ba giây và quay lại, quan sát cảnh báo', async () => {
    const [start] = await Promise.all([
      observeRealFocus(student, other, 'TAB_SWITCHING', x.attempt.examAttemptId),
      expect(student.getByText('Cảnh báo: Bạn vừa rời khỏi trang thi!', { exact: true })).toBeVisible({ timeout: 20000 }),
    ]);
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
