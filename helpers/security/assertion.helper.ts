import type { Response } from 'supertest';

/** Valid, authenticated caller without permission. Do not accept validation errors or 5xx. */
export function authorizationDenied(res: Response) {
  expect(res.status).toBe(403);
  expect(res.body?.success).toBe(false);
  expect(res.body?.data ?? null).toBeNull();
}

/** Business policy is distinct from authentication and role authorization. */
export function lockedJoinDenied(res: Response) {
  expect(res.status).toBe(400);
  expect(res.body?.success).toBe(false);
  expect(res.body?.message).toContain('Ca thi đã bị khóa');
  expect(res.body?.data ?? null).toBeNull();
}

export function authorized(res: Response) {
  expect(res.status).toBeGreaterThanOrEqual(200);
  expect(res.status).toBeLessThan(300);
  expect(res.body?.success).toBe(true);
  return res.body.data;
}
