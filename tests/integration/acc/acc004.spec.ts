import request from 'supertest';
import { environment } from '@config/environment';
import { SEED_ACCOUNTS } from '@helpers/database/seed.constants';
import { denied, extractCookie, useFixture } from './acc.helper';

describe('ACC004 - Integration: Liên kết Google & bảo vệ trường nhạy cảm', () => {
  const fixture = useFixture();

  const oauth = process.env.INTEGRATION_OAUTH_HARNESS === 'yes' ? it : it.skip;
  oauth('IT-ACC004-01: Liên kết Google chỉ cập nhật google_id của tài khoản LOCAL', async () => {
    const f=fixture();
    const {oauthHarness,profileFor,assertOAuthSuccess}=await import('./oauth.harness');
    const profile=profileFor(f,'link');
    const {account}=await f.createAccount({suffix:'link',roleName:'TEACHER',email:profile.emails[0].value});
    const beforeProfile=await f.db.profile.findUnique({where:{accountId:account.accountId}});
    await oauthHarness(f,profile,async(callback,refresh)=>{
      await assertOAuthSuccess(f,await callback(),refresh,account.accountId,'TEACHER',false);
      const after=await f.db.account.findUniqueOrThrow({where:{accountId:account.accountId}});
      expect(after).toEqual({...account,googleId:profile.id,updatedAt:after.updatedAt});
      expect(await f.db.profile.findUnique({where:{accountId:account.accountId}})).toEqual(beforeProfile);
      expect(await f.db.account.count({where:{email:profile.emails[0].value}})).toBe(1);
    });
  },60000);

  oauth('IT-ACC004-02: Đăng nhập Google lặp lại không tạo trùng tài khoản', async () => {
    const f=fixture();
    const {oauthHarness,profileFor,assertOAuthSuccess}=await import('./oauth.harness');
    const profile=profileFor(f,'repeat');
    try {
      await oauthHarness(f,profile,async(callback,refresh)=>{
        const first=await callback();
        const account=await f.db.account.findUniqueOrThrow({where:{googleId:profile.id}});
        await assertOAuthSuccess(f,first,refresh,account.accountId,'STUDENT',true);
        const second=await callback();
        await assertOAuthSuccess(f,second,refresh,account.accountId,'STUDENT',true);
        expect(await f.db.account.count({where:{OR:[{googleId:profile.id},{email:profile.emails[0].value}]}})).toBe(1);
        expect(await f.db.student.count({where:{accountId:account.accountId}})).toBe(1);
        expect(await f.db.profile.count({where:{accountId:account.accountId}})).toBe(1);
      });
    } finally {
      const account=await f.db.account.findUnique({where:{googleId:profile.id}});
      if(account) f.trackAccount(account.accountId);
    }
  },60000);

  oauth('IT-ACC004-03: Lỗi DB khi liên kết Google không cấp token và không đổi dữ liệu', async () => {
    const f=fixture();
    const {oauthHarness,profileFor}=await import('./oauth.harness');
    const profile=profileFor(f,'fault');
    const {account}=await f.createAccount({suffix:'fault',roleName:'TEACHER',email:profile.emails[0].value});
    const id=account.accountId;
    if(!/^[0-9a-f-]{36}$/i.test(id))throw Error('Invalid isolated account ID');
    const name='oauth_'+id.replace(/-/g,'');
    const seq=name+'_seen';
    await f.db.$executeRawUnsafe('CREATE SEQUENCE "'+seq+'"');
    try{
      await f.db.$executeRawUnsafe('CREATE FUNCTION "'+name+'"() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.account_id = \''+id+'\' AND NEW.google_id IS DISTINCT FROM OLD.google_id THEN PERFORM nextval(\''+seq+'\'); RAISE EXCEPTION \'OAuth injected DB failure\'; END IF; RETURN NEW; END; $$');
      try{
        await f.db.$executeRawUnsafe('CREATE TRIGGER "'+name+'" BEFORE UPDATE ON accounts FOR EACH ROW EXECUTE FUNCTION "'+name+'"()');
        try{
          await oauthHarness(f,profile,async(callback)=>{
            const res=await callback();
            expect(res.status).toBe(302);
            const url=new URL(res.headers.location);
            expect(url.pathname).toContain('/auth/error');
            expect(url.searchParams.get('error')).toBe('LOGIN_FAILED');
            expect(extractCookie(res,'refreshToken')).toBeNull();
            expect(await f.db.account.findUniqueOrThrow({where:{accountId:id}})).toEqual(account);
            expect(await f.db.token.count({where:{accountId:id}})).toBe(0);
            const seen=await f.db.$queryRawUnsafe<Array<{is_called:boolean}>>('SELECT is_called FROM "'+seq+'"');
            expect(seen[0]?.is_called).toBe(true);
          });
        }finally{await f.db.$executeRawUnsafe('DROP TRIGGER IF EXISTS "'+name+'" ON accounts');}
      }finally{await f.db.$executeRawUnsafe('DROP FUNCTION IF EXISTS "'+name+'"()');}
    }finally{await f.db.$executeRawUnsafe('DROP SEQUENCE IF EXISTS "'+seq+'"');}
  },60000);

  it('IT-ACC004-04: Không có đường API nào cho phép đổi username, email hoặc role của tài khoản', async () => {
    const f = fixture();
    const { account } = await f.createAccount({ suffix: 'protect', roleName: 'STUDENT' });
    const before = await f.db.account.findUniqueOrThrow({ where: { accountId: account.accountId } });

    const putProfile = await (await f.http('put', '/profiles', SEED_ACCOUNTS.STUDENT_1)).req.send({
      username: 'admin',
      email: 'x@hvnh.edu.vn',
    });
    expect(putProfile.status).toBe(400);
    denied(putProfile);

    const patchStatus = await (await f.http('patch', `/accounts/${account.accountId}/status`, SEED_ACCOUNTS.ADMIN)).req.send({
      status: 'ACTIVE',
      roleName: 'ADMIN',
    });
    expect(patchStatus.status).toBe(400);
    denied(patchStatus);

    const putAcc = await (await f.http('put', `/accounts/${account.accountId}`, SEED_ACCOUNTS.ADMIN)).req.send({
      username: 'moi',
    });
    expect(putAcc.status).toBe(404);

    const patchAcc = await (await f.http('patch', `/accounts/${account.accountId}`, SEED_ACCOUNTS.ADMIN)).req.send({
      roleId: before.roleId,
    });
    expect(patchAcc.status).toBe(404);

    const after = await f.db.account.findUniqueOrThrow({ where: { accountId: account.accountId } });
    expect(after).toMatchObject({ username: before.username, email: before.email, roleId: before.roleId });
  });
});
