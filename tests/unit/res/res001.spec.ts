import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { GradeEssayDto } from 'modules/result-grading/dtos/grade-essay.dto';
import { account, essay, gradingSetup, qa, score, scoringSetup, uuid } from './res.fixtures';

describe('RES001 - Chấm điểm', () => {
  afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

  it('UT-RES001-01: từ chối mã câu trùng', async () => {
    const { service, prisma } = gradingSetup();
    const dto = { resultGradingId: 'rg-1', scoreDetail: [{ questionId: 'q-1', score: 2 }, { questionId: 'q-1', score: 3 }], totalScore: 5 };
    await expect(service.gradeEssay(dto, account)).rejects.toThrow(new BadRequestException('scoreDetail không hợp lệ: trùng questionId'));
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('UT-RES001-02: so khớp tổng điểm sau làm tròn', async () => {
    for (const [scores, total] of [[[0.1,0.2],0.3],[[1.333,1.333,1.334],4],[[2,2],4.004],[[0],0]] as [number[], number][]) {
      const { service, prisma } = gradingSetup();
      await expect(service.gradeEssay(essay(scores,total),account)).resolves.toBeDefined();
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    }
    for (const total of [4.01,3.99]) {
      const { service, prisma } = gradingSetup();
      await expect(service.gradeEssay(essay([2,2],total),account)).rejects.toThrow('totalScore không khớp với tổng điểm trong scoreDetail');
      expect(prisma.$transaction).not.toHaveBeenCalled();
    }
  });

  it('UT-RES001-03: kiểm tra DTO chấm tự luận', async () => {
    const base = { resultGradingId: uuid, scoreDetail: [{ questionId: uuid, score: 0 }], totalScore: 0 };
    const errors = (patch: object) => validate(plainToInstance(GradeEssayDto,{...base,...patch}));
    expect(await errors({})).toHaveLength(0);
    for (const [patch, property, constraint] of [[{scoreDetail:[]},'scoreDetail','arrayMinSize'],[{totalScore:-1},'totalScore','min'],[{totalScore:'abc'},'totalScore','isNumber'],[{resultGradingId:'123'},'resultGradingId','isUuid'],[{comment:123},'comment','isString']] as const) {
      expect((await errors(patch)).find(e=>e.property===property)?.constraints).toHaveProperty(constraint);
    }
    for (const [item, property, constraint] of [[{questionId:uuid,score:-0.01},'score','min'],[{questionId:'q1',score:0},'questionId','isUuid']] as const) {
      const nested=(await errors({scoreDetail:[item]})).find(e=>e.property==='scoreDetail');
      expect(nested?.children?.[0]?.children?.find(e=>e.property===property)?.constraints).toHaveProperty(constraint);
    }
  });

  it('UT-RES001-04: chỉ chuyển ASSIGNED sang GRADING', async () => {
    for (const status of ['ASSIGNED','GRADING','COMPLETED']) {
      const { service, repo } = gradingSetup();
      repo.findByIdAndTeacherId.mockResolvedValue({resultGradingId:'rg-1',status});
      const changed=status==='ASSIGNED';
      expect(await service.startGrading({resultGradingId:'rg-1'},account)).toEqual({resultGradingId:'rg-1',status:changed?'GRADING':status,updated:changed});
      expect(repo.updateStatusByIdAndTeacherId).toHaveBeenCalledTimes(changed?1:0);
      if(changed) expect(repo.updateStatusByIdAndTeacherId).toHaveBeenCalledWith('rg-1','t-1','GRADING');
    }
  });

  it('UT-RES001-05: từ chối thiếu mã giảng viên hoặc sai phân công', async () => {
    const { service, repo, prisma } = gradingSetup();
    const dto=essay([2],2);
    for (const invoke of [(a:any)=>service.startGrading(dto,a),(a:any)=>service.gradeEssay(dto,a)]) {
      await expect(invoke({roleName:'ADMIN'})).rejects.toThrow('Không tìm thấy mã giảng viên trong phiên đăng nhập');
      repo.findByIdAndTeacherId.mockResolvedValue(null);
      await expect(invoke({numberCode:'t-2',roleName:'TEACHER'})).rejects.toThrow(NotFoundException);
    }
    expect(repo.updateStatusByIdAndTeacherId).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('UT-RES001-06: chỉ người duyệt cuối công bố kết quả', async () => {
    for (const role of ['REVIEWER','FINAL_APPROVER']) {
      const { service,repo,tx }=gradingSetup();
      const dto={resultGradingId:'rg-1',scoreDetail:[{questionId:'q-1',score:3.5,comment:'Tốt'}],totalScore:3.5,comment:'Bài làm khá'};
      repo.findByIdAndTeacherId.mockResolvedValue({resultId:'r-1',role,status:'GRADING'});
      const result=await service.gradeEssay(dto,account);
      expect(tx.resultGrading.update).toHaveBeenCalledWith(expect.objectContaining({where:{resultGradingId:'rg-1'},data:{status:'COMPLETED',scoreDetail:dto.scoreDetail,totalScore:3.5,comment:dto.comment,gradedAt:expect.any(Date)}}));
      if(role==='REVIEWER'){expect(tx.result.update).not.toHaveBeenCalled();expect(result.result).toBeNull();}
      else {expect(tx.result.update).toHaveBeenCalledTimes(1);expect(tx.result.update).toHaveBeenCalledWith(expect.objectContaining({where:{resultId:'r-1'},data:expect.objectContaining({status:'PUBLISHED',scoreDetail:expect.objectContaining({publishedAt:expect.any(String)})})}));}
    }
  });

  it('UT-RES001-07: không cho điểm vượt điểm tối đa', async () => {
    const outcomes=[];
    for(const points of [2.01,2,1.99]){
      const {service,repo,prisma}=gradingSetup();
      // Domain fixture: question maximum is 2; current repository projection does not load it.
      repo.findByIdAndTeacherId.mockResolvedValue({resultId:'r-1',role:'REVIEWER',status:'GRADING',result:{examAttempt:{exam:{questionAnswers:[qa('q-1',[],2)]}}}});
      const outcome=await service.gradeEssay(essay([points],points),account).then(()=>({rejected:false,calls:prisma.$transaction.mock.calls.length}),e=>({rejected:e instanceof BadRequestException,calls:prisma.$transaction.mock.calls.length}));
      outcomes.push(outcome);
    }
    expect(outcomes).toEqual([{rejected:true,calls:0},{rejected:false,calls:1},{rejected:false,calls:1}]);
  });

  it('UT-RES001-08: không chấm lại hoặc duyệt trước phúc khảo', async () => {
    const outcomes=[];
    for(const grading of [{status:'COMPLETED',role:'REVIEWER'},{status:'GRADING',role:'FINAL_APPROVER',result:{resultGradings:[{role:'REVIEWER',status:'ASSIGNED'}]}}]){
      const {service,repo,prisma}=gradingSetup();
      repo.findByIdAndTeacherId.mockResolvedValue({resultId:'r-1',...grading});
      outcomes.push(await service.gradeEssay(essay([2],2),account).then(()=>({rejected:false,calls:prisma.$transaction.mock.calls.length}),()=>({rejected:true,calls:prisma.$transaction.mock.calls.length})));
    }
    expect(outcomes).toEqual([{rejected:true,calls:0},{rejected:true,calls:0}]);
  });

  it('UT-RES001-09: công bố tổng điểm tự động và tự luận', async () => {
    const {service,repo,tx}=gradingSetup();
    const auto={totalScore:6,maxScore:6,parts:[{partIndex:1,score:6,correct:6,totalQuestions:6}]};
    repo.findByIdAndTeacherId.mockResolvedValue({resultId:'r-1',role:'FINAL_APPROVER',status:'GRADING',result:{scoreDetail:auto}});
    tx.result.findUnique.mockResolvedValue({resultId:'r-1',scoreDetail:auto});
    await service.gradeEssay({resultGradingId:'rg-1',scoreDetail:[{questionId:'q-e1',score:1.5},{questionId:'q-e2',score:0.5}],totalScore:2},account);
    expect(tx.result.update).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({status:'PUBLISHED',scoreDetail:expect.objectContaining({totalScore:8,maxScore:auto.maxScore,parts:auto.parts})})}));
  });

  it('UT-RES001-10: chấm một lựa chọn và đúng sai', async () => {
    const {service}=scoringSetup();
    const keys=[qa('q1',['B']),qa('q2',['TRUE'],1,1,'TRUE_FALSE')];
    for(const [answer,expected] of [['B',1],[' b ',1],['C',0],['',0],[null,0],[undefined,0]] as const){
      const result=await score(service,answer===undefined?[]:[{questionId:'q1',answer}],keys);
      expect(result).toMatchObject({totalScore:expected,totalQuestions:2,maxScore:2});
    }
    for(const [answer,expected] of [['true',1],['FALSE',0]] as const) expect(await score(service,[{questionId:'q2',answer}],keys)).toMatchObject({totalScore:expected,totalQuestions:2,maxScore:2});
  });

  it('UT-RES001-11: chấm nhiều lựa chọn không tính điểm từng phần', async () => {
    const {service}=scoringSetup();
    for(const [answer,expected] of [[['A','C'],2],[['C','A'],2],['a, c',2],[['A','A','C'],2],[['A'],0],[['A','B','C'],0],[[],0]] as const)
      expect(await score(service,[{questionId:'q3',answer}],[qa('q3',['A','C'],2,1,'MULTIPLE_CHOICE')])).toMatchObject({totalScore:expected,maxScore:2});
  });

  it('UT-RES001-12: chấm câu điền khuyết', async () => {
    const {service}=scoringSetup();
    for(const [answer,expected] of [['  hà nội  ',1],['HÀ NỘI',1],['Ha Noi',0],['Hà  Nội',0]] as const)
      expect(await score(service,[{questionId:'q4',answer}],[qa('q4',['Hà Nội'],1,1,'FILL_IN_THE_BLANK')])).toMatchObject({totalScore:expected});
  });

  it('UT-RES001-13: tổng hợp điểm, bỏ tự luận và xử lý dữ liệu biên', async () => {
    const {service,redis,answers}=scoringSetup();
    expect(await score(service,[{questionId:'q1',answer:'A'}],[qa('q1',['A']),qa('q2',['A']),qa('q3',['A']),qa('q4',[],5,2,'ESSAY')])).toEqual({totalScore:1,totalCorrect:1,totalQuestions:3,maxScore:3,percent:33.33,parts:[{partIndex:1,score:1,correct:1,totalQuestions:3}]});
    for(const points of [null,0]) expect(await score(service,[{questionId:'q1',answer:'A'}],[qa('q1',['A'],points)])).toMatchObject({totalScore:0,maxScore:0,percent:0});
    expect(await score(service,[{questionId:'q1',answer:'A'}],[qa('q1',['A'],1,null)])).toMatchObject({parts:[{partIndex:1,score:1,correct:1,totalQuestions:1}]});
    await expect(score(service,[],[])).rejects.toThrow(NotFoundException);
    expect(redis.get).toHaveBeenCalledWith('exam:e-1:answers');
    expect(answers.getAnswersByExamId).toHaveBeenCalledWith('e-1');
  });
});
