import type request from 'supertest';
export function ok(res: request.Response) {
  expect(res.status).toBeGreaterThanOrEqual(200);
  expect(res.status).toBeLessThan(300);
  expect(res.body.success).toBe(true);
  return res.body.data;
}
export function denied(res: request.Response) {
  expect(res.status).toBeGreaterThanOrEqual(400);
  expect(res.body.success).toBe(false);
}
export function listData(res: request.Response) {
  const data = ok(res);
  const items = Array.isArray(data) ? data : data?.data;
  const meta = res.body.meta ?? data?.meta;
  expect(Array.isArray(items)).toBe(true);
  expect(meta).toBeDefined();
  return { items, meta };
}
