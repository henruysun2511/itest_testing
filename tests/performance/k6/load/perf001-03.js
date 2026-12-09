import exec from 'k6/execution';
import { performanceTrendStats } from '../../../../config/k6/thresholds.js';
import { accounts,data,login,token,verifyTokenLifetime,get,page,stages,phase,lookupMetrics,recordLookup,random,delay,summary } from '../../../../helpers/performance/k6/common.js';
if(data.profile!=='large-100000'||!data.searchPlanCapturedAt||!Array.isArray(data.filters)||data.filters.length!==10)
  throw new Error('Large profile and independent SQL counts/plans are required');
const users=accounts('admins',50);
const routes={accounts:'/accounts',results:'/results/search',sessions:'/exam-sessions'};
const names=data.filters.map(f=>f.name.replace(/-/g,'_'));
const {metrics,thresholds}=lookupMetrics(names,1500);
export const options={scenarios:{lookup:stages(50,60,600,30)},thresholds,setupTimeout:'10m',
  summaryTrendStats:performanceTrendStats};
const lower=v=>String(v??'').toLowerCase();
const contains=(v,q)=>lower(v).includes(lower(q));
function valid(f,p){
  if(!p||p.meta.total!==f.total||p.items.length!==Math.min(f.total,Number(f.query.limit)))return false;
  const q=f.query;
  const id={accounts:'accountId',results:'resultId',sessions:'examSessionId'}[f.api];
  if(new Set(p.items.map(x=>x[id])).size!==p.items.length||p.items.some(x=>!x[id]))return false;
  return p.items.every(x=>{
    if(f.api==='accounts')return (contains(x.username,q.search)||contains(x.email,q.search))&&(!q.roleName||contains(x.roleName,q.roleName));
    if(f.api==='results')return contains(x.studentCode,q.studentCode)&&typeof x.totalScore==='number'&&x.totalScore>=q.minTotalScore&&x.totalScore<=q.maxTotalScore;
    return contains(x.examSessionCode,q.search)&&x.status===q.status&&String(x.date).slice(0,10)===q.date;
  });
}
export function setup(){
  const tokens=users.map(u=>token(login(u,{phase:'setup'}),['ADMIN','TEACHER'],u));
  if(tokens.some(t=>!t))throw new Error('Invalid credentials');
  if(data.filters.some(f=>!Number.isInteger(f.total)||f.total<0))throw new Error('Invalid SQL reference totals');
  for(const f of data.filters){
    if(f.name.endsWith('-none')&&f.total!==0)throw new Error('Expected empty reference set: '+f.name);
    if(f.name.endsWith('-few')&&!(f.total>0&&f.total<=100))throw new Error('Expected small reference set: '+f.name);
    if((f.name.endsWith('-many')||f.name==='email-role')&&f.total<=100)throw new Error('Expected large reference set: '+f.name);
  }
  verifyTokenLifetime(tokens,690);
  return {tokens};
}
export default function(state){
  const i=random(0,data.filters.length-1),f=data.filters[i],name=names[i],stage=phase(60,600);
  const r=get(routes[f.api],state.tokens[exec.vu.idInTest-1],{...f.query,page:1},{name:f.api,filter:name,phase:stage});
  recordLookup(metrics[name],r,valid(f,page(r,Number(f.query.limit))),name,stage);
  delay(1,3);
}
export function handleSummary(result){return summary('PT-PERF001-03',result,600);}
