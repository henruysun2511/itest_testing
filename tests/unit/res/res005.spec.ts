import { ResultController } from 'modules/result/controllers/result.controller';
import { ResultRepository } from 'modules/result/repositories/result.repository';
import { ResultService } from 'modules/result/services/result.service';
import { qa, score, scoringSetup } from './res.fixtures';

function setup() {
  const prisma = { result: { findMany: jest.fn().mockResolvedValue([]) } };
  const repo = new ResultRepository(prisma as any);
  const service = new ResultService({} as any, repo);
  const controller = new ResultController(service);
  return { prisma, repo, service, controller };
}

describe('RES005 - Kết quả sinh viên', () => {
  afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

  it('UT-RES005-01: ánh xạ kết quả sinh viên và danh sách rỗng', async () => {
    const { service, repo, prisma } = setup();
    const spy = jest.spyOn(repo, 'findManyByStudentId');
    const date = new Date('2026-11-20T01:00:00Z');
    prisma.result.findMany.mockResolvedValueOnce([
      { resultId: 'r-1', scoreDetail: {totalScore:7}, status:'PUBLISHED', examAttempt: {studentId:'st-1',examSession:{date,examSessionId:'s-1',examSessionCode:'SES-RES-01'},student:{studentCode:'26A4041675',account:{profile:{fullName:'Nguyễn Văn A'}}}} },
      { resultId:'r-2',scoreDetail:null,status:'NOT_GRADED',examAttempt:{studentId:'st-1',examSession:null,student:{studentCode:'26A4041675',account:{profile:null}}} }
    ]);
    expect(await service.getResultsByStudentId('st-1')).toEqual([
      { date,resultId:'r-1',examSessionId:'s-1',examSessionCode:'SES-RES-01',studentId:'st-1',studentCode:'26A4041675',fullName:'Nguyễn Văn A',scoreDetail:{totalScore:7},status:'PUBLISHED' },
      { date:null,resultId:'r-2',examSessionId:null,examSessionCode:null,studentId:'st-1',studentCode:'26A4041675',fullName:null,scoreDetail:null,status:'NOT_GRADED' }
    ]);
    expect(spy).toHaveBeenCalledWith('st-1');
    expect(await service.getResultsByStudentId('st-1')).toEqual([]);
  });

  it('UT-RES005-02: từ chối tài khoản không phải sinh viên hoặc thiếu mã', async () => {
    const outcomes=[];
    for(const account of [{roleName:'ADMIN',numberCode:undefined},{roleName:'TEACHER',numberCode:'t-1'},{roleName:'STUDENT',numberCode:'st-1'}]){
      const {controller,service}=setup();
      const spy=jest.spyOn(service,'getResultsByStudentId').mockResolvedValue([]);
      const outcome=await controller.getResultsByStudent(account as any).then(()=>({rejected:false,message:'',calls:spy.mock.calls}),e=>({rejected:true,message:String(e?.message??''),calls:spy.mock.calls}));
      outcomes.push(outcome);
    }
    expect(outcomes[2]).toMatchObject({rejected:false,calls:[['st-1']]});
    // The direct controller call tests the required local validation, not the HTTP guard pipeline.
    expect(outcomes[0]).toMatchObject({rejected:true,message:expect.stringMatching(/\S/),calls:[]});
    expect(outcomes[1]).toMatchObject({rejected:true,message:expect.stringMatching(/\S/),calls:[]});
  });

  it('UT-RES005-03: giới hạn phạm vi truy vấn theo studentId', async () => {
    const { repo, prisma, controller } = setup();
    await repo.findManyByStudentId('st-1');
    expect(prisma.result.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where:{examAttempt:{studentId:'st-1'}},
      orderBy:{examAttempt:{startTime:'desc'}},
      select:expect.objectContaining({examAttempt:expect.objectContaining({select:expect.objectContaining({examSession:expect.objectContaining({select:expect.objectContaining({date:true})})})})})
    }));
    prisma.result.findMany.mockClear();
    // Use actual controller -> service -> repository chain; no real DB or student data.
    const rejected = await controller.getResultsByStudent({roleName:'STUDENT',numberCode:undefined} as any).then(()=>false,()=>true);
    expect({rejected,calls:prisma.result.findMany.mock.calls.length}).toEqual({rejected:true,calls:0});
  });

  it('UT-RES005-04: chấm điền khuyết tiếng Việt và câu không có điểm', async () => {
    const { service } = scoringSetup();
    for(const [answer,expected] of [[' hà nội ',1],['Ha Noi',0],['',0]] as const)
      expect(await score(service,[{questionId:'q1',answer}],[qa('q1',['Hà Nội'],1,1,'FILL_IN_THE_BLANK')])).toMatchObject({totalScore:expected});
    const zero=await score(service,[{questionId:'q1',answer:'Hà Nội'}],[qa('q1',['Hà Nội'],0,1,'FILL_IN_THE_BLANK')]);
    expect(zero).toMatchObject({totalScore:0,maxScore:0,percent:0});
    expect(Number.isFinite(zero.percent)).toBe(true);
  });
});
