import http from 'k6/http';
import { check, sleep } from 'k6';
import exec from 'k6/execution';
import { Counter, Rate, Trend, Gauge } from 'k6/metrics';
import { performanceStages } from '../../../config/k6/scenarios.js';
import { lookupThresholds } from '../../../config/k6/thresholds.js';
import encoding from 'k6/encoding';

const base = (__ENV.PERF_API_URL || '').replace(/\/$/, '');
const local=/^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\]):3000\/api\/v1$/.test(base);
const remote=/^https?:\/\/(?:(?:10|192\.168|172\.(?:1[6-9]|2[0-9]|3[01]))\.[0-9.]+|[a-z0-9.-]+\.test)(?::[0-9]+)?\/api\/v1$/i.test(base);
if (__ENV.PERF_ALLOW_LOAD !== 'YES' || !(local || (remote && __ENV.PERF_ALLOW_REMOTE==='YES' && __ENV.PERF_ALLOWED_API_URL===base))) {
  throw new Error('Dedicated test API and explicit allowlist required');
}
if (!__ENV.PERF_DATA_FILE) throw new Error('Missing PERF_DATA_FILE; prepare isolated test data first');
const fixture = JSON.parse(open(__ENV.PERF_DATA_FILE));
if(fixture.schemaVersion!==2)throw new Error('Outdated performance fixture: cleanup and reseed');
export const data = fixture;
const scenarioStart=new Gauge('perf_scenario_start_epoch_ms');
export const random = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
export const delay = (min, max) => sleep(min + Math.random() * (max - min));
export function accounts(group, expected) {
  const rows = fixture[group];
  if (!Array.isArray(rows) || rows.length < expected) throw new Error('Missing required account count for ' + group);
  const selected = rows.slice(0, expected);
  if (new Set(selected.map(x => x.username)).size !== expected || selected.some(x => !x.username || !x.password || !x.accountId || !x.role)) {
    throw new Error('Missing or duplicate credentials in ' + group);
  }
  return selected;
}
export const json = r => { try { return r.json(); } catch (_) { return null; } };
export function login(user, tags = {}) {
  return http.post(base + '/auth/login', JSON.stringify({username: user.username, password: user.password}), {
    headers: {'Content-Type':'application/json'}, tags: {name:'auth/login', ...tags}, redirects:0, timeout:'30s'
  });
}
export function claimsOf(raw) {
  try { return JSON.parse(encoding.b64decode(raw.split('.')[1], 'rawurl', 's')); }
  catch (_) { return null; }
}
export function token(r, expectedRole, user) {
  const b=json(r);
  if(r.status!==200||b?.success!==true||typeof b?.data?.accessToken!=='string')return null;
  const claims=claimsOf(b.data.accessToken);
  if(!claims||!expectedRole.includes(claims.roleName)||!Number.isFinite(claims.exp)||claims.exp*1000<=Date.now())return null;
  if(user&&(claims.sub!==user.accountId||claims.roleName!==user.role||
     (user.studentId&&claims.numberCode!==user.studentId)))return null;
  return b.data.accessToken;
}
export function verifyTokenLifetime(tokens, seconds){
  const until=Date.now()+seconds*1000+30000;
  if(tokens.some(t=>!claimsOf(t)||claimsOf(t).exp*1000<until))
    throw new Error('BLOCKED: test JWT lifetime cannot cover full workload; configure a dedicated test TTL, do not weaken production settings');
}
export function get(route, auth, query = {}, tags = {}) {
  const q = Object.keys(query).map(k => encodeURIComponent(k)+'='+encodeURIComponent(query[k])).join('&');
  return http.get(base + route + (q?'?'+q:''), {
    headers: {Authorization:'Bearer '+auth}, tags, redirects:0, timeout:'30s'
  });
}
export function page(r, limit, idKey, expectedPage=1) {
  const b = json(r);
  const items = Array.isArray(b?.data) ? b.data : b?.data?.data;
  const meta = b?.meta ?? b?.data?.meta;
  if (r.status !== 200 || b?.success !== true || !Array.isArray(items) ||
      !meta || !Number.isInteger(meta.total) || meta.total < 0 || items.length > limit || items.length > meta.total) return null;
  if(meta.page!==undefined&&meta.page!==expectedPage)return null;
  if(meta.limit!==undefined&&meta.limit!==limit)return null;
  if(idKey&&(items.some(x=>!x||typeof x[idKey]!=='string'||!x[idKey])||
      new Set(items.map(x=>x[idKey])).size!==items.length))return null;
  return {items, meta};
}
export const stages=performanceStages;
export function phase(rampSeconds, steadySeconds) {
  scenarioStart.add(exec.scenario.startTime);
  const sec = (Date.now()-exec.scenario.startTime)/1000;
  return sec < rampSeconds ? 'ramp' : sec < rampSeconds+steadySeconds ? 'steady' : 'down';
}
export function lookupMetrics(names,p95=1000) {
  const metrics = {};
  const thresholds = {};
  for (const name of names) {
    const prefix = 'perf_'+name;
    metrics[name] = {
      time:new Trend(prefix+'_duration',true), errors:new Rate(prefix+'_5xx'),
      bad:new Rate(prefix+'_invalid'), auth:new Rate(prefix+'_auth_error'),
      client:new Rate(prefix+'_unexpected_status'), count:new Counter(prefix+'_requests'),
      success:new Counter(prefix+'_success'), timeout:new Counter(prefix+'_timeouts')
    };
    Object.assign(thresholds,lookupThresholds(prefix,p95));
  }
  return {metrics, thresholds};
}
export function recordLookup(m, r, valid, name, stage) {
  check(r, {[name+' HTTP 200 and valid pagination']:()=>valid}, {api:name,phase:stage});
  if(stage==='steady'){
    m.time.add(r.timings.duration); m.errors.add(r.status>=500&&r.status<600);
    m.bad.add(r.status>=200&&r.status<300&&!valid);
    m.auth.add(r.status===401||r.status===403);
    m.client.add((r.status>=300&&r.status<400)||(r.status>=400&&r.status<500&&r.status!==401&&r.status!==403));
    m.count.add(1); m.success.add(valid?1:0); m.timeout.add(r.error_code===1050?1:0);
  }
}
export function summary(caseId, result, steadySeconds) {
  const metrics = result.metrics;
  const throughput = {};
  for(const name of Object.keys(metrics)) {
    if(name.startsWith('perf_') && name.endsWith('_requests'))
      throughput[name] = metrics[name].values.count / (name==='perf_login_ramp_requests'?60:name==='perf_login_down_requests'?30:steadySeconds);
  }
  const successThroughput={};
  for(const name of Object.keys(metrics)){
    if(name.startsWith('perf_')&&name.endsWith('_success'))
      successThroughput[name]=metrics[name].values.count/steadySeconds;
  }
  const evidence = {caseId,steadySeconds,throughput,successThroughput,metrics};
  return {stdout:caseId+' completed; review thresholds and prerequisites in JSON report\n',
    [__ENV.PERF_RESULT_FILE || 'performance-result.json']:JSON.stringify(evidence,null,2)};
}
