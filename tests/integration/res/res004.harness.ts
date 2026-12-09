import request from 'supertest';
import { Test } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import { ResultController } from 'modules/result/controllers/result.controller';
import { ResultService } from 'modules/result/services/result.service';
import { PrismaService } from 'modules/prisma/prisma.service';
import { ResultRepository } from 'modules/result/repositories/result.repository';
import { GlobalExceptionFilter } from 'common/exceptions/global-exception.filter';
import { assertLocal } from '@helpers/integration/environment.helper';
import { SesFixture } from '../ses/ses.helper';

jest.mock('config/redis.config',()=>({__esModule:true,default:{}}));

// A separate Nest application inside Jest, using the real controller, service,
// repository and fixture DB. The only injected failure is result.count.
export async function verifyCountFailure(f:SesFixture,sessionId:string){
  assertLocal();
  const prismaLog={setContext:jest.fn(),error:jest.fn(),warn:jest.fn(),log:jest.fn()};
  const prisma=new PrismaService(prismaLog as any);
  await prisma.$connect();
  const repo=new ResultRepository(prisma);
  const svc=new ResultService({} as any,repo);
  const mod=await Test.createTestingModule({controllers:[ResultController],providers:[{provide:ResultService,useValue:svc}]}).compile();
  const app=mod.createNestApplication({logger:false});
  const log={setContext:jest.fn(),error:jest.fn(),debug:jest.fn()};
  expect(await f.db.result.count({where:{examAttempt:{examSessionId:sessionId}}})).toBe(1);
  const baseline=await f.db.result.count();
  try{
    app.useGlobalPipes(new ValidationPipe({transform:true,whitelist:true,forbidNonWhitelisted:true}));
    app.useGlobalFilters(new GlobalExceptionFilter(log as any));
    await app.init();
    const search=()=>request(app.getHttpServer()).get('/results/search').timeout(10000);
    const good=await search();
    expect(good.status).toBe(200);
    expect(good.body.meta.total).toBe(baseline);
    const list=jest.spyOn(repo,'findManyBySearch');
    const fail=jest.spyOn(prisma.result,'count').mockRejectedValueOnce(new Error('Injected result.count failure'));
    try{
      const response=await search();
      expect(response.status).toBe(500);
      expect(response.body).toMatchObject({success:false,message:'Internal server error',data:null});
      expect(fail).toHaveBeenCalledTimes(1);
      expect(list).toHaveBeenCalledTimes(1);
      await Promise.allSettled(list.mock.results.map(r=>r.value));
      expect(log.error).toHaveBeenCalled();
    }finally{fail.mockRestore();list.mockRestore();}
    const recovered=await search();
    expect(recovered.status).toBe(200);
    expect(recovered.body).toEqual(good.body);
    expect(await f.db.result.count()).toBe(baseline);
  }finally{try{await app.close();}finally{await prisma.$disconnect();}}
}
