import { expect, type Page } from '@playwright/test';
import type { AttFixture } from '../../integration/att/att.helper';
import { enterExam } from '../../../playwright/fixtures/mon.fixture';
import { MonitorExamPage } from '../../../playwright/pages/teacher/monitor-exam.page';
import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD } from '../../../helpers/database/seed.constants';

export async function monitoredExam(att: AttFixture, teacher: Page, student: Page, index: number, warningCount: number) {
  const set = await att.set([{ codes: ['101'], layout: [[3]], richOptions: true }]);
  const session = await att.session(set.examSetId, { duration: 60 });
  const sv = att.students[index];
  await att.register(session.examSessionId, sv);
  await student.bringToFront();
  await enterExam(student, att, session, sv.username);
  const attempt = await att.db.examAttempt.findUniqueOrThrow({
    where: { studentId_examSessionId: { studentId: sv.studentId, examSessionId: session.examSessionId } },
  });
  // Switching from the student context to the teacher page can emit one real
  // blur report during setup. Wait for it before restoring the baseline so the
  // request cannot race the baseline write.
  const setupFocusReport = student.waitForResponse(r => r.request().method() === 'POST'
    && new URL(r.url()).pathname.endsWith('/exam-attempts/' + attempt.examAttemptId + '/frauds'), { timeout: 5000 }).catch(() => null);
  await loginInBrowser(teacher, SEED_ACCOUNTS.TEACHER_1, SEED_PASSWORD, 'teacher');
  await setupFocusReport;
  // Restore only the requested historical baseline after initial browser focus changes.
  await att.db.fraudDetail.deleteMany({ where: { examAttemptId: attempt.examAttemptId } });
  for (let i = 0; i < warningCount; i++) {
    await att.db.fraudDetail.create({ data: { examAttemptId: attempt.examAttemptId, fraudType: 'NETWORK_DISRUPTION', occurredAt: new Date(Date.now() - (i + 1) * 60000) } });
  }
  await att.db.examAttempt.update({
    where: { examAttemptId: attempt.examAttemptId },
    data: { warningCount, fraudLevel: warningCount >= 3 ? 'MEDIUM' : warningCount >= 2 ? 'LOW' : null, status: 'IN_PROGRESS' },
  });
  const monitor = new MonitorExamPage(teacher);
  await monitor.open(session.examSessionId, session.examSessionCode);
  const card = monitor.studentCard(sv.studentCode);
  await expect(card).toBeVisible();
  if (warningCount) await expect(card).toContainText('Vi phạm: ' + warningCount + ' lần');
  return {
    session, sv, attempt, monitor, card,
    read: () => att.db.examAttempt.findUniqueOrThrow({ where: { examAttemptId: attempt.examAttemptId } }),
    frauds: () => att.db.fraudDetail.findMany({ where: { examAttemptId: attempt.examAttemptId }, orderBy: { occurredAt: 'asc' } }),
  };
}

/** Actual browser focus/visibility changes; no synthetic events or direct violation API. */
export async function observeRealFocus(student: Page, other: Page, kind: 'WINDOW_BLUR' | 'TAB_SWITCHING', attemptId: string) {
  await student.bringToFront();
  await expect.poll(() => student.evaluate(() => ({ visible: document.visibilityState, focused: document.hasFocus() })))
    .toEqual({ visible: 'visible', focused: true });
  const start = Date.now();
  const [response] = await Promise.all([
    student.waitForResponse(r => r.request().method() === 'POST'
      && new URL(r.url()).pathname.endsWith('/exam-attempts/' + attemptId + '/frauds')
      && r.request().postDataJSON()?.fraudType === kind, { timeout: 70000 }),
    (async () => {
      console.log(`[focus] Switch to the about:blank tab now for ${kind}; return to the exam after about 3 seconds.`);
      await other.bringToFront();
      // A real browser input focuses the second page's window/tab on platforms
      // where target activation alone does not transfer desktop focus.
      await other.mouse.click(100, 100);
      try {
        await expect.poll(() => student.evaluate(focusKind => focusKind === 'TAB_SWITCHING' ? document.visibilityState === 'hidden' : !document.hasFocus(), kind),
          { timeout: 60000 }).toBe(true);
        // The prescribed three seconds is a real hold, not a synchronization sleep.
        await new Promise(r => setTimeout(r, 3000));
      } finally { await student.bringToFront(); }
    })(),
  ]);
  expect(response.ok()).toBe(true);
  expect((await response.json()).success).toBe(true);
  return start;
}

/** Capture an actual rendered Ant message even if it disappears while the tab is hidden. */
export async function captureTransientMessage(page: Page, message: string) {
  await expect(page.getByText(message,{exact:true})).toHaveCount(0,{timeout:20000});
  await page.evaluate(text => {
    const w=window as any;
    w.__itestMessageObserver?.disconnect();
    w.__itestMessageSeen=false;
    const sample=()=>{
      for(const element of document.querySelectorAll('.ant-message-notice, .ant-notification-notice')){
        const html=element as HTMLElement;
        const style=getComputedStyle(html);
        if(html.innerText.trim()===text && html.getClientRects().length>0 &&
           style.display!=='none' && style.visibility!=='hidden')w.__itestMessageSeen=true;
      }
    };
    w.__itestMessageObserver=new MutationObserver(sample);
    w.__itestMessageObserver.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true});
    sample();
  },message);
  return {
    assertSeen:()=>expect.poll(()=>page.evaluate(()=>Boolean((window as any).__itestMessageSeen)),{timeout:15000}).toBe(true),
    dispose:()=>page.evaluate(()=>{(window as any).__itestMessageObserver?.disconnect();delete (window as any).__itestMessageObserver;delete (window as any).__itestMessageSeen;}),
  };
}
