import { test, expect, enterExam } from '../../../playwright/fixtures/att.fixture';
import { draftKey } from '../../integration/att/att.helper';

async function setup(att: any) {
  const set = await att.set([{ codes: ['101'], layout: [[10]], richOptions: true, hasEssay: true, types: { 2: 'MULTIPLE_CHOICE', 10: 'ESSAY' } }]);
  const session = await att.session(set.examSetId, { duration: 60 });
  const sv = att.students[0];
  await att.register(session.examSessionId, sv);
  return { set, session, sv, q: set.exams[0].questionIds as string[] };
}

async function answerFirstDraft(page: any, ui: any) {
  await ui.choose(1, 'A');
  await ui.choose(2, 'A');
  await ui.choose(2, 'C');
  await page.getByRole('tab', { name: /TỰ LUẬN/ }).click();
  await page.locator('textarea').first().fill('Kiểm thử hộp đen là...');
}

const readDraft = async (att: any, sessionId: string, studentId: string) => {
  const hash: Record<string, string> = await att.redis.hgetall(draftKey(sessionId, studentId));
  return Object.fromEntries(Object.entries(hash).map(([k, v]) => [k, JSON.parse(v).answer]));
};

test('ST-ATT003-01 - Tự động lưu bản nháp khi chọn hoặc nhập đáp án', async ({ page, att }) => {
  test.setTimeout(150000);
  const { session, sv, q } = await setup(att);
  att.track(draftKey(session.examSessionId, sv.studentId));
  const ui = await enterExam(page, att, session, sv.username);

  const saved = ui.waitDraftSaved();
  await answerFirstDraft(page, ui);
  const res = await saved;
  expect(res.ok()).toBe(true);
  expect((await res.json()).success).toBe(true);
  await expect.poll(async () => {
    const latest = await readDraft(att, session.examSessionId, sv.studentId);
    return [latest[`qid:${q[0]}`], [...(latest[`qid:${q[1]}`] ?? [])].sort(), latest[`qid:${q[9]}`]?.content];
  }, { timeout: 25000 }).toEqual(['A', ['A', 'C'], 'Kiểm thử hộp đen là...']);

  await ui.assertDraftSaved();
  const draft = await readDraft(att, session.examSessionId, sv.studentId);
  expect(draft[`qid:${q[0]}`]).toBe('A');
  expect([...(draft[`qid:${q[1]}`] ?? [])].sort()).toEqual(['A', 'C']);
  expect(draft[`qid:${q[9]}`]).toMatchObject({ content: 'Kiểm thử hộp đen là...' });
  await page.getByRole('tab', { name: /PHẦN 1/ }).click();
  expect(await ui.isChosen(1, 'A')).toBe(true);
  expect(await ui.isChosen(2, 'C')).toBe(true);
  await page.getByRole('tab', { name: /TỰ LUẬN/ }).click();
  await expect(page.locator('textarea').first()).toHaveValue('Kiểm thử hộp đen là...');

  await test.step('Lưu lỗi mạng một lần, không báo đã lưu trước khi retry thành công',async()=>{
    const pattern='**/exam-attempts/draft';
    let aborted=false;
    const failOnce=async(route: import('@playwright/test').Route)=>{
      if(route.request().method()==='POST'&&!aborted){aborted=true;await route.abort('failed');}
      else await route.continue();
    };
    await page.route(pattern,failOnce);
    try{
      await page.locator('textarea').first().fill('Kiểm thử lại sau lỗi mạng');
      await expect(ui.draftSaveStatus()).toHaveAttribute('data-draft-save-status','error',{timeout:15000});
      expect(aborted).toBe(true);
      expect((await readDraft(att,session.examSessionId,sv.studentId))[`qid:${q[9]}`]?.content).toBe('Kiểm thử hộp đen là...');
      await ui.assertDraftSaved(30000);
      await expect.poll(async()=>(await readDraft(att,session.examSessionId,sv.studentId))[`qid:${q[9]}`]?.content).toBe('Kiểm thử lại sau lỗi mạng');
    }finally{await page.unroute(pattern,failOnce);}
  });
});

test('ST-ATT003-02 - Bản nháp được ghi đè theo từng câu khi đổi đáp án', async ({ page, att }) => {
  test.setTimeout(150000);
  const { session, sv, q } = await setup(att);
  att.track(draftKey(session.examSessionId, sv.studentId));
  const ui = await enterExam(page, att, session, sv.username);
  await answerFirstDraft(page, ui);
  await expect.poll(async () => (await readDraft(att, session.examSessionId, sv.studentId))[`qid:${q[9]}`]?.content, { timeout: 25000 }).toBe('Kiểm thử hộp đen là...');

  await page.getByRole('tab', { name: /PHẦN 1/ }).click();
  // Hold the real first request in flight while changing the answer again.
  // The request is forwarded to BE; no success response or Redis data is mocked.
  let release!: () => void;
  let started!: () => void;
  const inFlight = new Promise<void>(resolve => { started=resolve; });
  const hold = new Promise<void>(resolve => { release=resolve; });
  let first = true;
  const routePattern = '**/exam-attempts/draft';
  const holdFirst = async (route: import('@playwright/test').Route) => {
    if (route.request().method()==='POST' && first) {
      first=false; started(); await hold;
    }
    await route.continue();
  };
  await ui.assertDraftSaved();
  await page.route(routePattern,holdFirst);
  try {
    await ui.choose(1, 'B');
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try { await Promise.race([inFlight, new Promise<never>((_,reject)=>{timeout=setTimeout(()=>reject(Error('No draft request started')),15000);})]); }
    finally { clearTimeout(timeout); }
    await expect(ui.draftSaveStatus()).toHaveAttribute('data-draft-save-status','saving');
    await ui.choose(1,'D');
    await expect(ui.draftSaveStatus()).toHaveAttribute('data-draft-save-status','saving');
  } finally {
    release();
    await page.unroute(routePattern,holdFirst);
  }
  await expect.poll(async () => (await readDraft(att, session.examSessionId, sv.studentId))[`qid:${q[0]}`], { timeout: 25000 }).toBe('D');
  const draft = await readDraft(att, session.examSessionId, sv.studentId);
  await ui.assertDraftSaved();
  expect([...(draft[`qid:${q[1]}`] ?? [])].sort()).toEqual(['A', 'C']);
  expect(draft[`qid:${q[9]}`]).toMatchObject({ content: 'Kiểm thử hộp đen là...' });
});
