import request from 'supertest';
import { environment } from '@config/environment';
export type HttpMethod = 'get'|'post'|'put'|'patch'|'delete'|'head';
export function makeRequest(method: HttpMethod, route: string, token?: string, responseMs = 10000, deadlineMs = 15000): request.Test {
  const req = request(environment.backendUrl)[method](route).timeout({response:responseMs,deadline:deadlineMs});
  if (token !== undefined) req.set('Authorization', 'Bearer ' + token);
  return req;
}
