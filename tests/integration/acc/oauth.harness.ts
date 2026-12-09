import request from 'supertest';
import cookieParser from 'cookie-parser';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { AuthController } from 'modules/auth/controllers/auth.controller';
import { AuthService } from 'modules/auth/services/auth.service';
import { AuthRepository } from 'modules/auth/repositories/auth.repository';
import { GoogleStrategy, GoogleProfile } from 'modules/auth/strategies/google.strategy';
import { GoogleOAuthGuard } from 'modules/auth/guards';
import { AccountService } from 'modules/account/services/account.service';
import { AccountRepository } from 'modules/account/repositories/account.repository';
import { StudentService } from 'modules/student/services/student.service';
import { StudentRepository } from 'modules/student/repositories/student.repository';
import { TeacherService } from 'modules/teacher/services/teacher.service';
import { TeacherRepository } from 'modules/teacher/repositories/teacher.repository';
import { RoleService } from 'modules/role/services/role.service';
import { RoleRepository } from 'modules/role/repositories/role.repository';
import { assertLocal } from '@helpers/integration/environment.helper';
import { AccFixture, decodeJwtPayload, extractCookie, hashRefreshToken } from './acc.helper';

// In-process harness only: bypass Google's network exchange, not the application's
// strategy validation, real auth service, DB repositories or callback controller.
// No test endpoint, bypass credential or test guard is installed in the live Backend.
jest.mock('config/redis.config', () => ({ __esModule: true, default: {} }));

export async function oauthHarness(f: AccFixture, profile: GoogleProfile, run: (callback: () => Promise<request.Response>, refresh: (cookie: string) => Promise<request.Response>) => Promise<void>) {
  assertLocal();
  const db = f.db as any;
  const role = new RoleService(new RoleRepository(db));
  const student = new StudentService(new StudentRepository(db), {} as any);
  const teacher = new TeacherService(new TeacherRepository(db));
  const account = new AccountService(new AccountRepository(db), role, student, teacher, {} as any, {} as any, db);
  const jwt = new JwtService({secret: 'isolated-integration-signing-key', signOptions: {expiresIn: '15m'}});
  const auth = new AuthService(jwt, account, new AuthRepository(db), role, student, teacher);
  const strategy = new GoogleStrategy(auth);
  const moduleRef = await Test.createTestingModule({
    controllers: [AuthController],
    providers: [{provide: AuthService, useValue: auth}],
  }).overrideGuard(GoogleOAuthGuard).useValue({
    async canActivate(ctx: any) {
      const req = ctx.switchToHttp().getRequest();
      await strategy.validate('synthetic-provider-access', 'synthetic-provider-refresh', profile, ((error: unknown, user: unknown) => {
        if (error) throw error;
        req.user = user;
      }) as any);
      return true;
    }
  }).compile();
  const app = moduleRef.createNestApplication({logger: false});
  try {
    app.use(cookieParser());
    await app.init();
    const callback = () => request(app.getHttpServer()).get('/auth/google-redirect').redirects(0).timeout(15000);
    const refresh = (cookie: string) => request(app.getHttpServer()).post('/auth/refresh-token').set('Cookie', 'refreshToken='+cookie).timeout(15000);
    await run(callback, refresh);
  } finally { await app.close(); }
}
export function profileFor(f: AccFixture, suffix: string): GoogleProfile {
  return {id: 'google-'+f.prefix+'-'+suffix, emails:[{value:(f.prefix+'-'+suffix).toLowerCase()+'@hvnh.edu.vn',verified:true}],provider:'google',displayName:'Synthetic Integration Account'};
}
export async function assertOAuthSuccess(f: AccFixture, res: request.Response, refresh: (cookie:string)=>Promise<request.Response>, accountId: string, roleName: string, needSetPassword: boolean) {
  expect(res.status).toBe(302);
  const frontend = new URL(process.env.FRONTEND_URL || 'http://localhost:3001');
  const url = new URL(res.headers.location, frontend);
  expect(url.origin).toBe(frontend.origin);
  expect(url.pathname).toBe('/auth/callback');
  expect(url.search).toBe('');
  const cookie=extractCookie(res,'refreshToken');
  expect(cookie).not.toBeNull();
  expect(cookie!.raw).toMatch(/HttpOnly/i);
  expect(await f.db.token.count({where:{accountId,token:hashRefreshToken(cookie!.value)}})).toBe(1);
  const exchange=await refresh(cookie!.value);
  expect(exchange.status).toBeLessThan(300);
  const claims=decodeJwtPayload(exchange.body.data?.accessToken ?? exchange.body.accessToken);
  expect(claims).toMatchObject({sub:accountId,roleName});
  expect(Boolean(claims.needSetPassword)).toBe(needSetPassword);
}
