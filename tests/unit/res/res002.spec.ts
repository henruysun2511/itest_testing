import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RolesGuard } from 'common/guards/role.guard';
import { AssignGradersDto } from 'modules/result-grading/dtos/assign-graders.dto';
import { ReassignGraderDto } from 'modules/result-grading/dtos/reassign-grader.dto';
import { ResultGradingSearchDto } from 'modules/result-grading/dtos/result-grading-search.dto';
import { gradingSetup, uuid } from './res.fixtures';

const assign={examSessionCode:'SES-RES-01',teacherIds:['t-1','t-2','t-1'],role:'REVIEWER'} as const;
const reassign={examSessionCode:'SES-RES-01',oldTeacherId:'t-1',newTeacherId:'t-2',role:'FINAL_APPROVER'} as const;

describe('RES002 - Phân công chấm thi',()=>{
  afterEach(()=>{jest.restoreAllMocks();jest.useRealTimers();});

  it('UT-RES002-01: loại trùng và tạo đủ phân công',async()=>{
    const {service,repo}=gradingSetup();
    const result=await service.assignGraders({...assign,teacherIds:[...assign.teacherIds]});
    expect(repo.findTeachersByIds).toHaveBeenCalledWith(['t-1','t-2']);
    expect(repo.createMany).toHaveBeenCalledTimes(1);
    expect(repo.createMany).toHaveBeenCalledWith(['r-1','r-2'].flatMap(resultId=>['t-1','t-2'].map(teacherId=>({resultId,teacherId,role:'REVIEWER'}))));
    expect(result).toEqual({count:4,examSessionCode:assign.examSessionCode,role:'REVIEWER',teacherIds:['t-1','t-2'],resultIds:['r-1','r-2']});
  });

  it('UT-RES002-02: từ chối các phân công không hợp lệ',async()=>{
    const cases=[
      {patch:{teacherIds:[]},message:'Danh sách giáo viên không được để trống',type:BadRequestException},
      {mock:'findExamSessionByCode',value:null,message:'Không tìm thấy ca thi',type:NotFoundException},
      {mock:'findResultIdsByExamSessionCode',value:[],message:'Ca thi chưa có kết quả để phân công chấm',type:NotFoundException},
      {mock:'findTeachersByIds',value:[{teacherId:'t-1'}],message:'Danh sách giảng viên không hợp lệ',type:BadRequestException},
      {mock:'findByResultIdsAndTeacherIdsAndRole',value:[{resultGradingId:'rg-1',teacherId:'t-1'}],message:'Đã tồn tại phân công chấm cho ca thi với vai trò này',type:BadRequestException}
    ];
    for(const c of cases){
      const {service,repo}=gradingSetup();
      if(c.mock)(repo[c.mock as keyof typeof repo] as jest.Mock).mockResolvedValue(c.value);
      await expect(service.assignGraders({...assign,teacherIds:[...assign.teacherIds],...c.patch})).rejects.toThrow(new c.type(c.message));
      expect(repo.createMany).not.toHaveBeenCalled();
    }
  });

  it('UT-RES002-03: điều chuyển giảng viên và các nhánh từ chối',async()=>{
    const cases=[
      {patch:{newTeacherId:'t-1'},message:'Giảng viên cũ và giảng viên mới không được trùng nhau',type:BadRequestException},
      {mock:'findExamSessionByCode',value:null,message:'Không tìm thấy ca thi',type:NotFoundException},
      {mock:'findResultIdsByExamSessionCode',value:[],message:'Ca thi chưa có kết quả để phân công chấm',type:NotFoundException},
      {mock:'findTeachersByIds',value:[{teacherId:'t-1'}],message:'Danh sách giảng viên không hợp lệ',type:BadRequestException},
      {mock:'findByResultIdsAndTeacherIdsAndRole',value:[],message:'Không tìm thấy phân công chấm của giảng viên hiện tại trong ca thi này',type:NotFoundException},
      {target:true,message:'Giảng viên mới đã được phân công ở một số bài thi với vai trò này',type:BadRequestException}
    ];
    for(const c of cases){
      const {service,repo}=gradingSetup();
      if(c.mock)(repo[c.mock as keyof typeof repo] as jest.Mock).mockResolvedValue(c.value);
      if(c.target)repo.findByResultIdsAndTeacherIdsAndRole.mockResolvedValueOnce([{teacherId:'t-1'}]).mockResolvedValueOnce([{teacherId:'t-2'}]);
      await expect(service.reassignGrader({...reassign,...c.patch})).rejects.toThrow(new c.type(c.message));
      expect(repo.reassignTeacherByResultIdsAndRole).not.toHaveBeenCalled();
      if(c.patch)expect(repo.findExamSessionByCode).not.toHaveBeenCalled();
    }
    const {service,repo}=gradingSetup();
    repo.findByResultIdsAndTeacherIdsAndRole.mockResolvedValueOnce([{teacherId:'t-1',status:'ASSIGNED'}]).mockResolvedValueOnce([]);
    expect(await service.reassignGrader(reassign)).toMatchObject({count:2,resultIds:['r-1','r-2'],oldTeacherId:'t-1',newTeacherId:'t-2'});
    expect(repo.reassignTeacherByResultIdsAndRole).toHaveBeenCalledWith(['r-1','r-2'],'t-1','t-2','FINAL_APPROVER');
  });

  it('UT-RES002-04: BR-RES-002-06 đề xuất không điều chuyển khi đang chấm hoặc đã chấm',async()=>{
    const outcomes=[];
    for(const status of ['GRADING','COMPLETED']){
      const {service,repo}=gradingSetup();
      repo.findByResultIdsAndTeacherIdsAndRole.mockResolvedValueOnce([{teacherId:'t-1',status}]).mockResolvedValueOnce([]);
      outcomes.push(await service.reassignGrader({...reassign,role:'REVIEWER'}).then(()=>({rejected:false,calls:repo.reassignTeacherByResultIdsAndRole.mock.calls.length}),()=>({rejected:true,calls:repo.reassignTeacherByResultIdsAndRole.mock.calls.length})));
    }
    expect(outcomes).toEqual([{rejected:true,calls:0},{rejected:true,calls:0}]);
  });

  it('UT-RES002-05: kiểm tra DTO phân công, điều chuyển và tìm kiếm',async()=>{
    const a={examSessionCode:'SES-RES-01',teacherIds:[uuid],role:'REVIEWER'};
    for(const [patch,property,constraint] of [[{teacherIds:[]},'teacherIds','arrayMinSize'],[{teacherIds:['abc']},'teacherIds','isUuid'],[{role:'ADMIN'},'role','isEnum'],[{examSessionCode:''},'examSessionCode','isNotEmpty']] as const)
      expect((await validate(plainToInstance(AssignGradersDto,{...a,...patch}))).find(e=>e.property===property)?.constraints).toHaveProperty(constraint);
    expect((await validate(plainToInstance(ReassignGraderDto,{examSessionCode:a.examSessionCode,oldTeacherId:'x',newTeacherId:uuid,role:'REVIEWER'}))).find(e=>e.property==='oldTeacherId')?.constraints).toHaveProperty('isUuid');
    for(const [patch,property,constraint] of [[{status:'DONE'},'status','isEnum'],[{page:0},'page','min'],[{limit:0},'limit','min'],[{limit:101},'limit','max'],[{sortOrder:'abc'},'sortOrder','isEnum']] as const)
      expect((await validate(plainToInstance(ResultGradingSearchDto,patch))).find(e=>e.property===property)?.constraints).toHaveProperty(constraint);
    for(const limit of [1,100])expect(await validate(plainToInstance(ResultGradingSearchDto,{limit}))).toHaveLength(0);
    const dto=plainToInstance(ResultGradingSearchDto,{sortOrder:'0'});
    expect(dto.sortOrder).toBe('desc');expect(await validate(dto)).toHaveLength(0);
  });

  it('UT-RES002-06: RolesGuard áp dụng metadata vai trò',()=>{
    for(const [roles,user,expected] of [[undefined,{roleName:'STUDENT'},true],[['ADMIN'],{roleName:'TEACHER'},false],[['ADMIN'],{roleName:'ADMIN'},true],[['ADMIN'],undefined,false]] as const){
      const reflector={getAllAndOverride:jest.fn().mockReturnValue(roles)};
      const guard=new RolesGuard(reflector as any);
      const context={getHandler:jest.fn(),getClass:jest.fn(),switchToHttp:()=>({getRequest:()=>({user})})};
      expect(guard.canActivate(context as any)).toBe(expected);
    }
    // No metadata is not proof that a business endpoint is correctly authorized.
  });

  it('UT-RES002-07: danh sách công việc theo giảng viên và phân trang',async()=>{
    const {service,repo}=gradingSetup();
    const query=plainToInstance(ResultGradingSearchDto,{page:2,limit:10,status:'ASSIGNED'});
    const result=await service.findByTeacherId('t-1',query);
    expect(repo.findByTeacherId).toHaveBeenCalledWith('t-1',query);
    expect(result).toMatchObject({meta:{total:25,page:2,limit:10,totalPages:3,hasNextPage:true,hasPrevPage:true}});
  });
});
