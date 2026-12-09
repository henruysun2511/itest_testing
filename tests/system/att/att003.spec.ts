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
  await expect.poll(async () => {
    const latest = await readDraft(att, session.examSessionId, sv.studentId);
    return [latest[`qid:${q[0]}`], [...(latest[`qid:${q[1]}`] ?? [])].sort(), latest[`qid:${q[9]}`]?.content];
  }, { timeout: 25000 }).toEqual(['A', ['A', 'C'], 'Kiểm thử hộp đen là...']);

  const draft = await readDraft(att, session.examSessionId, sv.studentId);
  expect(draft[`qid:${q[0]}`]).toBe('A');
  expect([...(draft[`qid:${q[1]}`] ?? [])].sort()).toEqual(['A', 'C']);
  expect(draft[`qid:${q[9]}`]).toMatchObject({ content: 'Kiểm thử hộp đen là...' });
  await page.getByRole('tab', { name: /PHẦN 1/ }).click();
  expect(await ui.isChosen(1, 'A')).toBe(true);
  expect(await ui.isChosen(2, 'C')).toBe(true);
  await page.getByRole('tab', { name: /TỰ LUẬN/ }).click();
  await expect(page.locator('textarea').first()).toHaveValue('Kiểm thử hộp đen là...');
});

test('ST-ATT003-02 - Bản nháp được ghi đè theo từng câu khi đổi đáp án', async ({ page, att }) => {
  test.setTimeout(150000);
  const { session, sv, q } = await setup(att);
  att.track(draftKey(session.examSessionId, sv.studentId));
  const ui = await enterExam(page, att, session, sv.username);
  await answerFirstDraft(page, ui);
  await expect.poll(async () => (await readDraft(att, session.examSessionId, sv.studentId))[`qid:${q[9]}`]?.content, { timeout: 25000 }).toBe('Kiểm thử hộp đen là...');

  await page.getByRole('tab', { name: /PHẦN 1/ }).click();
  await ui.choose(1, 'D');
  await expect.poll(async () => (await readDraft(att, session.examSessionId, sv.studentId))[`qid:${q[0]}`], { timeout: 25000 }).toBe('D');
  const draft = await readDraft(att, session.examSessionId, sv.studentId);
  expect([...(draft[`qid:${q[1]}`] ?? [])].sort()).toEqual(['A', 'C']);
  expect(draft[`qid:${q[9]}`]).toMatchObject({ content: 'Kiểm thử hộp đen là...' });
});
