import type request from 'supertest';
export function ok(res: request.Response) {
  const detail = [res.body?.message, res.body?.error, res.body?.statusCode]
    .filter((value) => typeof value === 'string' || typeof value === 'number')
    .join(' | ');
  if (res.status < 200) {
    throw new Error(`Unexpected HTTP ${res.status}`);
  }
  if (res.status >= 300) {
    throw new Error(detail ? `Unexpected HTTP ${res.status}: ${detail}` : `Unexpected HTTP ${res.status}`);
  }
  if (res.body?.success !== true) {
    throw new Error('Expected a successful API response');
  }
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
