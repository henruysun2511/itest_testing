import exec from 'k6/execution';
import { performanceTrendStats } from '../../../../config/k6/thresholds.js';
import { accounts, data, login, token, verifyTokenLifetime, get, page, stages, phase, lookupMetrics, recordLookup, random, delay, summary } from '../../../../helpers/performance/k6/common.js';

if(!['lookup-5000','large-100000'].includes(data.profile))throw new Error('Lookup fixture required');
const ids={accounts:'accountId',sessions:'examSessionId',results:'resultId',registrations:'examRegistrationId',exams:'examId'};
const users=accounts('staff',200);
if(!data.examSessionId||!data.examSetId)throw new Error('Missing registration/session fixture IDs');
const routes={
  accounts:'/accounts',sessions:'/exam-sessions',results:'/results/search',
  registrations:'/exam-registrations/'+encodeURIComponent(data.examSessionId),
  exams:'/exams/exam-set/'+encodeURIComponent(data.examSetId)
};
const {metrics,thresholds}=lookupMetrics(Object.keys(routes));
export const options={scenarios:{lookup:stages(200,120,900,60)},thresholds,setupTimeout:'15m',summaryTrendStats:performanceTrendStats};
export function setup(){
  const tokens=[];
  const pages={};
  for(const u of users){
    const auth=token(login(u,{phase:'setup'}),['ADMIN','TEACHER'],u);
    if(!auth)throw new Error('Invalid staff credentials or role');
    tokens.push(auth);
    for(const name of Object.keys(routes)){
      const p=page(get(routes[name],auth,{page:1,limit:20},{name,phase:'setup'}),20,ids[name]);
      const required={accounts:100000,sessions:5000,results:100000,registrations:1,exams:1}[name];
      if(!p||p.meta.total<required||!p.items.length)throw new Error('Insufficient data or permission: '+name);
      const n=Math.max(1,Math.floor(p.meta.total/20));
      pages[name]=Math.min(pages[name]||n,n,name==='accounts'?500:n);
    }
  }
  verifyTokenLifetime(tokens,1080);
  return {tokens,pages};
}
export default function(state){
  const auth=state.tokens[exec.vu.idInTest-1];
  const roll=Math.random();
  const name=roll<.4?'accounts':roll<.6?'sessions':roll<.8?'results':roll<.9?'registrations':'exams';
  const stage=phase(120,900);
  const pnum=random(1,state.pages[name]);
  const r=get(routes[name],auth,{page:pnum,limit:20},{name,api:name,phase:stage});
  const p=page(r,20,ids[name],pnum);
  recordLookup(metrics[name],r,!!p&&p.items.length>0,name,stage);
  delay(2,5);
}
export function handleSummary(result){return summary('PT-PERF001-02',result,900);}
