import http from 'k6/http';
import { check } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { data, token, login, json, summary } from '../../../../helpers/performance/k6/common.js';
import { performanceTrendStats } from '../../../../config/k6/thresholds.js';
const spec = JSON.parse(open(__ENV.PERF_IMPORT_SPEC));
const base = __ENV.PERF_API_URL;
const duration = new Trend('perf_import_http_ms', true), fail = new Rate('perf_import_failed'), count = new Counter('perf_import_count');
export const options = { scenarios: { one: { executor: 'shared-iterations', vus: 1, iterations: 1, maxDuration: '3m' } }, setupTimeout: '2m', summaryTrendStats: performanceTrendStats, thresholds: { perf_import_failed: ['rate==0'], perf_import_count: ['count==1'] } };
export function setup() { const t = token(login(data.admin, { phase: 'setup' }), ['ADMIN'], data.admin); if (!t) throw Error('Import admin auth failed'); return { t }; }
export default function ({ t }) {
    const start = Date.now(), r = http.post(base + spec.route, JSON.stringify(spec.body), { headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, tags: { name: 'bulk-' + spec.kind }, redirects: 0, timeout: '120s' });
    const end = Date.now(), b = json(r), ok = r.status >= 200 && r.status < 300 && b?.success === true;
    duration.add(r.timings.duration); fail.add(!ok); count.add(1); check(r, { 'bulk success': () => ok });
    console.log('PERF_EVENT ' + JSON.stringify({ op: 'bulk', kind: spec.kind, start, end, status: r.status, ok }));
}
export function handleSummary(result) { return summary('PT-PERF001-05', result, 1); }
