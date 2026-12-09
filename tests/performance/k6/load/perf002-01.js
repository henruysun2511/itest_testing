import exec from 'k6/execution';
import { check } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { accounts, login, token, stages, phase, delay, summary } from '../../../../helpers/performance/k6/common.js';
const users=accounts('students',500);
const latency=new Trend('perf_login_duration',true);
const failed=new Rate('perf_login_failed');
const invalid=new Rate('perf_login_invalid');
const serverError=new Counter('perf_login_5xx');
const count=new Counter('perf_login_requests');
export const options={
  scenarios:{login:stages(100,60,300,30)},
  summaryTrendStats:['avg','min','med','max','p(90)','p(95)','p(99)'],
  thresholds:{
    perf_login_duration:['p(95)<800'],
    perf_login_failed:['rate<0.01'],
    perf_login_invalid:['rate==0'],
    perf_login_5xx:['count==0'],
    perf_login_requests:['count>0'],
    'http_req_failed{phase:steady}':['rate<0.01']
  }
};
export default function(){
  const index=(exec.vu.idInTest-1)*5+(exec.vu.iterationInScenario%5);
  const stage=phase(60,300);
  const r=login(users[index],{phase:stage});
  const valid=!!token(r,['STUDENT']);
  check(r,{'HTTP 200 and student access token':()=>valid},{phase:stage});
  // 5xx must not occur in any load phase, not just steady.
  serverError.add(r.status>=500&&r.status<600?1:0);
  if(stage==='steady'){
    latency.add(r.timings.duration);
    failed.add(r.status<200||r.status>=300);
    invalid.add(!valid);
    count.add(1);
  }
  delay(3,5);
}
export function handleSummary(result){return summary('PT-PERF002-01',result,300);}
