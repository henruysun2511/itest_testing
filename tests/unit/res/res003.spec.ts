import { BadRequestException, NotFoundException } from '@nestjs/common';
import { account, essay, gradingSetup, qa, scoringSetup } from './res.fixtures';

describe('RES003 - Công bố kết quả',()=>{
  afterEach(()=>{jest.restoreAllMocks();jest.useRealTimers();});

  it('UT-RES003-01: nộp bài có và không có tự luận',async()=>{
    for(const hasEssay of [false,true]){
      const {service,exam,tx,studentAnswer}=scoringSetup();
      exam.hasEssayByExamId.mockResolvedValue(hasEssay);
      const input={examSessionId:'s-1',studentId:'st-1',examId:'e-1',examAttemptId:'a-1',answers:[{questionId:'q1',answer:'A'}],questionAnswers:[qa('q1',['A'])] as any,consumedTime:1200};
      const score=await service.finalizeExamAttemptSubmission(input);
      expect(score.totalScore).toBe(1);
      const status=hasEssay?'NOT_GRADED':'PUBLISHED';
      expect(tx.result.upsert).toHaveBeenCalledWith({where:{examAttemptId:'a-1'},create:{examAttemptId:'a-1',scoreDetail:score,status},update:{scoreDetail:score,status}});
      expect(tx.examAttempt.updateMany).toHaveBeenCalledWith({where:{examAttemptId:'a-1',status:{notIn:['COMPLETED','TRANSFERRED']}},data:{status:'COMPLETED',endTime:expect.any(Date),consumedTime:1200}});
      // Bài làm lưu trong cùng transaction với kết quả (lỗi thì hoàn tác toàn bộ)
      expect(tx.studentAnswer.createMany).toHaveBeenCalledTimes(1);expect(studentAnswer.createMany).not.toHaveBeenCalled();
    }
  });

  it('UT-RES003-02: kiểm tra quyền xem bảng điểm công bố',async()=>{
    const code='SES-RES-01';
    for(const c of [
      {a:{roleName:'STUDENT'},message:'Yêu cầu không hợp lệ hoặc không được phép truy cập',type:BadRequestException},
      {a:{roleName:'TEACHER'},message:'Không tìm thấy mã giảng viên trong phiên đăng nhập',type:BadRequestException},
      {a:{roleName:'ADMIN'},missing:true,message:'Không tìm thấy ca thi',type:NotFoundException},
      {a:{roleName:'TEACHER',numberCode:'t-1'},denied:true,message:'Yêu cầu không hợp lệ hoặc không được phép truy cập',type:BadRequestException}
    ]){
      const {service,repo}=gradingSetup();
      if(c.missing)repo.findExamSessionByCode.mockResolvedValue(null);
      if(c.denied)repo.isTeacherTeachingExamSessionCourse.mockResolvedValue(false);
      await expect(service.getPublishedScoresByExamSessionCode(code,c.a as any)).rejects.toThrow(new c.type(c.message));
      expect(repo.findPublishedScoresByExamSessionCode).not.toHaveBeenCalled();
    }
    for(const a of [{roleName:'TEACHER',numberCode:'t-1'},{roleName:'ADMIN'}]){
      const {service,repo}=gradingSetup();
      await service.getPublishedScoresByExamSessionCode(code,a as any);
      expect(repo.findPublishedScoresByExamSessionCode).toHaveBeenCalledWith(code,a.numberCode);
      if(a.roleName==='TEACHER')expect(repo.isTeacherTeachingExamSessionCourse).toHaveBeenCalledWith(code,'t-1');
      else expect(repo.isTeacherTeachingExamSessionCourse).not.toHaveBeenCalled();
    }
  });

  it('UT-RES003-03: trích xuất điểm tổng từ JSON',async()=>{
    const {service,repo}=gradingSetup();
    const cases=[{totalScore:8},{totalScore:'7.5'},{totalScore:'abc'},null,[1,2],{totalScore:null},{totalScore:0}];
    repo.findPublishedScoresByExamSessionCode.mockResolvedValue(cases.map((scoreDetail,i)=>({resultId:'r-'+i,scoreDetail,status:'PUBLISHED',examAttempt:{studentId:'st-1',examSession:null,student:null}})));
    const result=await service.getPublishedScoresByExamSessionCode('SES-RES-01',{roleName:'ADMIN'} as any);
    expect(result.map(x=>x.totalScore)).toEqual([8,7.5,null,null,null,null,0]);
  });

  it('UT-RES003-04: lỗi công bố được chuyển tiếp ra ngoài giao dịch',async()=>{
    const {service,repo,tx,prisma}=gradingSetup();
    repo.findByIdAndTeacherId.mockResolvedValue({resultId:'r-1',role:'FINAL_APPROVER',status:'GRADING'});
    const error=new Error('DB down');
    tx.result.update.mockRejectedValue(error);
    await expect(service.gradeEssay(essay([2],2),account)).rejects.toBe(error);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.resultGrading.update).toHaveBeenCalledTimes(1);
    expect(tx.result.update).toHaveBeenCalledTimes(1);
    // Actual DB rollback is an integration test; this test verifies propagation only.
  });
});
