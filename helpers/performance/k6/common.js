import http from 'k6/http';
import { check, sleep } from 'k6';
import exec from 'k6/execution';
import { Counter, Rate, Trend } from 'k6/metrics';
import encoding from 'k6/encoding';

const base = (__ENV.PERF_API_URL || '').replace(/\/$/, '');
if (!/^http:\/\/(?:localhost|127\.0\.0\.1):3000\/api\/v1$/.test(base) || __ENV.PERF_ALLOW_LOAD !== 'YES') {
  throw new Error('Performance requires explicit PERF_ALLOW_LOAD=YES and dedicated local test API');
}
if (!__ENV.PERF_DATA_FILE) throw new Error('Missing PERF_DATA_FILE; prepare isolated test data first');
const fixture = JSON.parse(open(__ENV.PERF_DATA_FILE));
export const data = fixture;
export const random = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
export const delay = (min, max) => sleep(min + Math.random() * (max - min));
export function accounts(group, expected) {
  const rows = fixture[group];
  if (!Array.isArray(rows) || rows.length < expected) throw new Error('Missing required account count for ' + group);
  const selected = rows.slice(0, expected);
  if (new Set(selected.map(x => x.username)).size !== expected || selected.some(x => !x.username || !x.password)) {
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
export function token(r, expectedRole) {
  const b = json(r);
  if (r.status !== 200 || b?.success !== true || typeof b?.data?.accessToken !== 'string') return null;
  try {
    const claims = JSON.parse(encoding.b64decode(b.data.accessToken.split('.')[1], 'rawurl', 's'));
    if (!expectedRole.includes(claims.roleName)) return null;
    return b.data.accessToken;
  } catch (_) { return null; }
}
export function get(route, auth, query = {}, tags = {}) {
  const q = Object.keys(query).map(k => encodeURIComponent(k)+'='+encodeURIComponent(query[k])).join('&');
  return http.get(base + route + (q?'?'+q:''), {
    headers: {Authorization:'Bearer '+auth}, tags, redirects:0, timeout:'30s'
  });
}
export function page(r, limit) {
  const b = json(r);
  const items = Array.isArray(b?.data) ? b.data : b?.data?.data;
  const meta = b?.meta ?? b?.data?.meta;
  if (r.status !== 200 || b?.success !== true || !Array.isArray(items) ||
      !meta || !Number.isInteger(meta.total) || meta.total < 0 || items.length > limit || items.length > meta.total) return null;
  return {items, meta};
}
export function stages(vus, rampSeconds, steadySeconds, downSeconds) {
  return {executor:'ramping-vus', startVUs:0, stages:[
    {duration:rampSeconds+'s',target:vus},
    {duration:steadySeconds+'s',target:vus},
    {duration:downSeconds+'s',target:0}
  ], gracefulRampDown:'0s', gracefulStop:'0s'};
}
export function phase(rampSeconds, steadySeconds) {
  const sec = (Date.now()-exec.scenario.startTime)/1000;
  return sec < rampSeconds ? 'ramp' : sec < rampSeconds+steadySeconds ? 'steady' : 'down';
}
export function lookupMetrics(names) {
  const metrics = {};
  const thresholds = {};
  for (const name of names) {
    const prefix = 'perf_'+name;
    metrics[name] = {
      time:new Trend(prefix+'_duration',true), errors:new Rate(prefix+'_5xx'),
      bad:new Rate(prefix+'_invalid'), count:new Counter(prefix+'_requests'),
      timeout:new Counter(prefix+'_timeouts')
    };
    thresholds[prefix+'_duration']=['p(95)<=1000','p(99)<=2000'];
    thresholds[prefix+'_5xx']=['rate<0.005'];
    thresholds[prefix+'_invalid']=['rate==0'];
    thresholds[prefix+'_requests']=['count>0'];
  }
  return {metrics, thresholds};
}
export function recordLookup(m, r, valid, name, stage) {
  check(r, {[name+' HTTP 200 and valid pagination']:()=>valid}, {api:name,phase:stage});
  if(stage==='steady'){
    m.time.add(r.timings.duration); m.errors.add(r.status>=500&&r.status<600);
    m.bad.add(!valid); m.count.add(1); m.timeout.add(r.error_code===1050?1:0);
  }
}
export function summary(caseId, result, steadySeconds) {
  const metrics = result.metrics;
  const throughput = {};
  for(const name of Object.keys(metrics)) {
    if(name.startsWith('perf_') && name.endsWith('_requests'))
      throughput[name] = metrics[name].values.count / steadySeconds;
  }
  const evidence = {caseId,steadySeconds,throughput,metrics};
  return {stdout:caseId+' completed; review thresholds and prerequisites in JSON report\n',
    [__ENV.PERF_RESULT_FILE || 'performance-result.json']:JSON.stringify(evidence,null,2)};
}
