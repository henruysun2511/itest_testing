import request from 'supertest';
import { environment } from '@config/environment';
import { loginViaApi } from '@helpers/auth/login.helper';
import { SEED_ACCOUNTS, SEED_PASSWORD, SEED_SESSIONS } from '@helpers/database/seed.constants';

describe('SES - Integration API (/exam-sessions)', () => {
  let adminToken: string;
  let studentToken: string;
  let inProgressSessionId: string;

  beforeAll(async () => {
    adminToken = await loginViaApi(SEED_ACCOUNTS.ADMIN, SEED_PASSWORD);
    studentToken = await loginViaApi(SEED_ACCOUNTS.STUDENT_1, SEED_PASSWORD);
  });

  it('TC_SES_INT_001: Từ chối truy cập GET /exam-sessions khi chưa xác thực (401)', async () => {
    const res = await request(environment.backendUrl).get('/exam-sessions');
    expect(res.status).toBe(401);
  });

  it('TC_SES_INT_002: Admin lấy danh sách ca thi có ca thi đã seed', async () => {
    const res = await request(environment.backendUrl)
      .get('/exam-sessions')
      .query({ search: SEED_SESSIONS.IN_PROGRESS })
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const items = res.body?.data?.data ?? res.body?.data ?? [];
    expect(Array.isArray(items)).toBe(true);
    expect(items.length).toBeGreaterThan(0);

    const matched = items.find((s: { examSessionCode: string }) => s.examSessionCode === SEED_SESSIONS.IN_PROGRESS);
    expect(matched).toBeDefined();
    inProgressSessionId = matched.examSessionId;
  });

  it('TC_SES_INT_003: Lấy chi tiết ca thi theo examSessionId hợp lệ', async () => {
    expect(inProgressSessionId).toBeTruthy();

    const res = await request(environment.backendUrl)
      .get(`/exam-sessions/${inProgressSessionId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body?.data?.examSessionCode).toBe(SEED_SESSIONS.IN_PROGRESS);
    expect(res.body?.data?.status).toBe('IN_PROGRESS');
  });

  it('TC_SES_INT_004: Student lấy danh sách ca thi của bản thân (/exam-sessions/my-sessions)', async () => {
    const res = await request(environment.backendUrl)
      .get('/exam-sessions/my-sessions')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    const items = res.body?.data?.data ?? res.body?.data ?? [];
    expect(Array.isArray(items)).toBe(true);
    expect(items.some((s: { examSessionCode: string }) => s.examSessionCode === SEED_SESSIONS.IN_PROGRESS)).toBe(true);
  });

  it('TC_SES_INT_005: Từ chối tạo ca thi khi thiếu trường bắt buộc (400)', async () => {
    const res = await request(environment.backendUrl)
      .post('/exam-sessions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ examSessionCode: '' });

    expect(res.status).toBe(400);
  });
});
