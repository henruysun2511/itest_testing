import type { SesFixture } from '../../integration/ses/ses.helper';

export async function seedResult(f: SesFixture, sessionId:string, examId:string, index:number, totalScore:number,
  status:'PUBLISHED'|'NOT_GRADED'='PUBLISHED', startTime=new Date()) {
  await f.register(sessionId,index);
  const a=await f.attempt(sessionId,index,examId,{status:'COMPLETED',startTime,endTime:new Date(startTime.getTime()+600000)});
  const r=await f.db.result.create({data:{examAttemptId:a.examAttemptId,status,scoreDetail:{
    totalScore,maxScore:10,totalCorrect:totalScore,totalQuestions:10,percent:totalScore*10,
    parts:[{partIndex:1,score:totalScore,maxScore:10,correct:totalScore,totalQuestions:10}]
  }}});
  return {a,r};
}
export async function snapshot(f:SesFixture, sessionIds:string[]) {
  return f.db.result.findMany({where:{examAttempt:{examSessionId:{in:sessionIds}}},orderBy:{resultId:'asc'}});
}
export async function tenQuestionExam(f:SesFixture) {
  const set=await f.set(1), exam=set.exams[0];
  const first=await f.db.question.findUniqueOrThrow({where:{questionId:exam.questionId}});
  const options=(n:number)=>[{label:'A',text:'Lựa chọn A câu '+n},{label:'B',text:'Lựa chọn B câu '+n}];
  await f.db.question.update({where:{questionId:first.questionId},data:{content:'Câu kiểm thử 1',options:options(1)}});
  await f.db.questionAnswer.updateMany({where:{examId:exam.examId,questionId:first.questionId},data:{points:1,correctAnswer:['A']}});
  const ids=[first.questionId];
  for(let n=2;n<=10;n++){
    const q=await f.db.question.create({data:{groupId:first.groupId,questionNumber:n,content:'Câu kiểm thử '+n,questionType:'SINGLE_CHOICE',options:options(n)}});
    f.trackQuestion(q.questionId);ids.push(q.questionId);
    await f.db.questionAnswer.create({data:{examId:exam.examId,questionId:q.questionId,points:1,correctAnswer:['A']}});
  }
  return {set,exam,ids};
}
