import { check } from 'k6';
import exec from 'k6/execution';
import { Counter, Rate } from 'k6/metrics';
import { accounts, login, token, get, page, stages, phase, lookupMetrics, recordLookup, random, delay, summary } from '../../../../helpers/performance/k6/common.js';

const users = accounts('admins', __ENV.PERF_UNIQUE_ACCOUNTS === 'YES' ? 50 : 10);
const routes = {accounts:'/accounts',sessions:'/exam-sessions',results:'/results/search'};
const {metrics, thresholds} = lookupMetrics(Object.keys(routes));
const pagination = new Rate('perf_pagination_invalid');
const paginationSamples = new Counter('perf_pagination_samples');
export const options = {
  scenarios:{lookup:stages(50,60,600,30)},
  thresholds:{...thresholds,perf_pagination_invalid:['rate==0'],perf_pagination_samples:['count==12']},
  setupTimeout:'10m',summaryTrendStats:['avg','min','med','max','p(90)','p(95)','p(99)']
};
export function setup(){
  const tokens=users.map(u=>token(login(u,{phase:'setup'}),['ADMIN','TEACHER']));
  if(tokens.some(x=>!x)) throw new Error('Invalid lookup account or authentication');
  const maxPages={};
  for(const auth of tokens){
    for(const name of Object.keys(routes)){
      const p=page(get(routes[name],auth,{page:1,limit:20},{phase:'setup',name}),20);
      if(!p || p.items.length!==20) throw new Error('Invalid lookup fixture or permission: '+name);
      const required={accounts:100000,sessions:5000,results:100000}[name];
      if(p.meta.total<required) throw new Error('Insufficient visible dataset for '+name);
      const pages=Math.floor(p.meta.total/20);
      maxPages[name]=Math.min(maxPages[name]||pages,pages,name==='accounts'?500:pages);
    }
  }
  // Complementary CT-PERF001-02, outside measured valid traffic.
  for(const name of Object.keys(routes)){
    for(const limit of [undefined,100,101,0]){
      const r=get(routes[name],tokens[0],limit===undefined?{page:1}:{page:1,limit},{phase:'pagination',name});
      const p=page(r,limit===100?100:20);
      const valid=limit===undefined?p?.items.length===20:
        limit===100?p?.items.length===100:r.status===400;
      pagination.add(!valid); paginationSamples.add(1);
      check(r,{['pagination '+name+' '+String(limit)]:()=>valid},{phase:'pagination'});
    }
  }
  return {tokens,maxPages};
}
export default function(state){
  const auth=state.tokens[Math.floor((exec.vu.idInTest-1)/(users.length===10?5:1))];
  for(const name of Object.keys(routes)){
    const stage=phase(60,600);
    const pnum=random(1,state.maxPages[name]);
    const r=get(routes[name],auth,{page:pnum,limit:20},{name,api:name,phase:stage});
    const p=page(r,20);
    recordLookup(metrics[name],r,!!p&&p.items.length===20,name,stage);
  }
  delay(1,3);
}
export function handleSummary(result){return summary('PT-PERF001-01',result,600);}
