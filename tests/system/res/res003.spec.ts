import { loginInBrowser } from '../../../helpers/browser/login.helper';
import { SEED_PASSWORD } from '../../../helpers/database/seed.constants';
import { expect, test } from '../../../playwright/fixtures/res.fixture';
import { StudentResultPage } from '../../../playwright/pages/student/result.page';

test('ST-RES003-08a - Sinh viên chưa thấy điểm của kết quả chưa công bố', async ({ page, res }) => {
  const { result, session, student } = await res.gradableResult();
  expect(result).toMatchObject({ status: 'NOT_GRADED', scoreDetail: { totalScore: 6 } });
  const ui = new StudentResultPage(page);
  const unpublished = /Chưa công bố|Chưa chấm tự luận/i;
  const history = await test.step('Mở tab kết quả và kiểm tra dòng chưa công bố', async () => {
    await loginInBrowser(page, student.username, SEED_PASSWORD, 'student');
    const response = await ui.openHistory();
    expect(response.ok()).toBe(true);
    const row = ui.row(session.examSessionCode);
    await expect(row).toBeVisible();
    await expect.soft(row.getByRole('cell').nth(3)).toHaveText(unpublished);
    await expect.soft(row.getByRole('cell').nth(2)).toHaveText(/^\s*(?:[-—]|Chưa công bố)?\s*$/i);
    return response;
  });

  await test.step('Kiểm tra trang chi tiết và gọi trực tiếp API kết quả cá nhân', async () => {
    const detail = await ui.openDetail(session.examSessionCode, result.resultId);
    expect(detail.ok()).toBe(true);
    const body = await detail.json();
    expect(body).toMatchObject({ success: true, data: { resultId: result.resultId, status: 'NOT_GRADED' } });
    await expect.soft(page.getByText(unpublished).first()).toBeVisible({ timeout: 3000 });
    await expect.soft(ui.scoreCard().getByText('6', { exact: true })).toHaveCount(0);
    expect.soft(body.data.scoreDetail?.totalScore ?? null, 'API chi tiết chưa công bố không được trả điểm').toBeNull();

    const direct = await ui.requestHistory(history);
    expect(direct.ok()).toBe(true);
    const list = await direct.json();
    expect(list).toMatchObject({ success: true, data: [expect.objectContaining({
      resultId: result.resultId, status: 'NOT_GRADED',
    })] });
    expect.soft(list.data[0].scoreDetail?.totalScore ?? null, 'GET /results/me không được trả điểm chưa công bố').toBeNull();
    expect(await res.db.result.findUniqueOrThrow({ where: { resultId: result.resultId } })).toEqual(result);
  });
});
