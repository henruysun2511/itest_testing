import exec from 'k6/execution';
import { performanceTrendStats } from '../../../../config/k6/thresholds.js';
import { check } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { accounts, data, login, token, stages, phase, delay, summary } from '../../../../helpers/performance/k6/common.js';
if(data.profile!=='login-500')throw new Error('Use dedicated login-500 fixture');
const users=accounts('students',500);
const latency=new Trend('perf_login_duration',true);
const failed=new Rate('perf_login_failed');
const invalid=new Rate('perf_login_invalid');
const serverError=new Counter('perf_login_5xx');
const count=new Counter('perf_login_requests');
const success=new Counter('perf_login_success');
const phases=Object.fromEntries(['ramp','steady','down'].map(p=>[p,{time:new Trend('perf_login_'+p+'_duration',true),failed:new Rate('perf_login_'+p+'_failed'),invalid:new Rate('perf_login_'+p+'_invalid'),count:new Counter('perf_login_'+p+'_requests')}]));
export const options={
  scenarios:{login:stages(100,60,300,30)},
  summaryTrendStats:performanceTrendStats,
  thresholds:{
    http_req_duration:['p(95)<800'],
    http_req_failed:['rate<0.01'],
    perf_login_duration:['p(95)<800'],
    perf_login_failed:['rate<0.01'],
    perf_login_invalid:['rate==0'],
    perf_login_5xx:['count==0'],
    perf_login_requests:['count>0'],
    perf_login_success:['count>0'],
    perf_login_ramp_invalid:['rate==0'],perf_login_down_invalid:['rate==0'],
    'http_req_failed{phase:steady}':['rate<0.01']
  }
};
export default function(){
  const index=(exec.vu.idInTest-1)*5+(exec.vu.iterationInScenario%5);
  const stage=phase(60,300);
  const r=login(users[index],{phase:stage});
  const valid=!!token(r,['STUDENT'],users[index]);
  const badBusiness=r.status>=200&&r.status<300&&!valid;
  const failedHttp=r.status<200||r.status>=300;
  const m=phases[stage];m.time.add(r.timings.duration);m.failed.add(failedHttp);m.invalid.add(badBusiness);m.count.add(1);
  check(r,{'HTTP 200 and student access token':()=>valid},{phase:stage});
  // 5xx must not occur in any load phase, not just steady.
  serverError.add(r.status>=500&&r.status<600?1:0);
  if(stage==='steady'){
    latency.add(r.timings.duration);
    failed.add(failedHttp);
    invalid.add(badBusiness);
    count.add(1);success.add(valid?1:0);
  }
  delay(3,5);
}
export function handleSummary(result){return summary('PT-PERF002-01',result,300);}
