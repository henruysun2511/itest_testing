# Performance Testing – implementation increment 1

Source: 06_Performance_Test_Cases_Template.xlsx. 28 original IDs are preserved.
This increment adds executable k6 workloads for PT-PERF001-01, PT-PERF001-02, PT-PERF001-03 and PT-PERF002-01.
It does not claim the remaining 24 cases are implemented or that any case has passed.
The existing smoke script, Jest suites and Playwright configuration are unchanged.

## Prerequisites

Use a disposable, dedicated test database at local port 5433 / itest_test, backend at port 3000 /api/v1, Redis test, and the existing BE workspace ../itest_be with generated Prisma client and dependencies. Existing roles and a department must be seeded. Do not run against production. Install k6 CLI independently. The initial data seeder creates 100,000 synthetic students, results and registrations, 5,000 sessions, 200 admin accounts and a lookup exam. It is for lookup/login workloads, NOT a valid exam-taking dataset. It uses namespaced fixtures and does not reset shared data. Run only on a separate performance environment, not alongside other test suites. Ensure sufficient disk space. If a seed fails, run cleanup before retrying. Credentials and seed state remain in ignored local files. No real student data.

PowerShell from itest_testing:

~~~powershell
$env:PERF_ALLOW_LOAD = 'YES'
npm run performance:seed
npm run test:performance -- --list
npm run test:performance -- --case PT-PERF001-01
npm run test:performance -- --case PT-PERF001-02
npm run test:performance -- --case PT-PERF002-01
npm run performance:cleanup
Remove-Item Env:PERF_ALLOW_LOAD
~~~

For PERF001-01, 10 accounts are mapped to five VUs each using pre-issued access tokens. If the environment invalidates simultaneous use, set PERF_UNIQUE_ACCOUNTS=YES to use 50 accounts and rerun. Verify token expiry covers the complete workload. The complementary pagination probes use separate tags and do not contribute to measured load metrics. For PERF001-02, each of 200 VUs has its own staff account, and routes are weighted 40/20/20/10/10. For PERF002-01, each of 100 VUs rotates among five distinct student accounts. Ramp/steady/down timings follow file 06. No reduced-load run is treated as formal execution.

## Evidence and limits

Reports live in reports/performance/<run-id>/. k6 summary includes tagged HTTP metrics and independent steady-state trends, per-API 5xx, invalid responses, counts and throughput. Setup and boundary tests are excluded from measured custom trends. Resource sampling (CPU, RAM, PostgreSQL connection counts), separate-generator topology verification, and formal execution are still required. The runner intentionally writes REVIEW_REQUIRED and never updates Google Sheets or claims acceptance. The 60 requests/s arrival-rate experiment for PERF001-02 is optional and not implemented. The API status and data contract are based on the current BE controllers and integration helpers, not observed performance results.

## Outstanding cases

- PERF001-04 through -07: bandwidth-controlled upload, import and mixed load, authenticated Lighthouse.
- PERF002-02 through -07: join, face verification, dual sessions, heartbeat stress, overload and Lighthouse.
- PERF003-01 through -04: draft A/B, soak, rapid changes, UI saved-state timing; server processing metrics and final Redis comparison required.
- PERF004-01 through -05: concurrent submission, auto grading, session close, mixed traffic and per-attempt grading timestamps.
- PERF005-01 through -05: real SSE clients, correlated event/display timing, disconnect, long-running monitoring UI and authenticated Lighthouse.

No placeholders are counted as implemented. Do not mark a PT case as Đạt without all applicable criteria and actual evidence.

## Large-search profile

For PT-PERF001-03, clean the previous profile and run `npm run performance:seed -- --large` to create 100,000 exam sessions as well as 100,000 synthetic students/results. The runner generates independent SQL reference counts and representative EXPLAIN ANALYZE JSON plans immediately before k6. The workload checks many/few/empty results and filter predicates against SQL counts, and per-filter p95/p99/5xx. Configure PostgreSQL test slow-query logging (`log_min_duration_statement=500`) separately, retain server logs and review the plans/index inventory. The runner does not change PostgreSQL-wide logging settings or claim an index verdict automatically. The representative plan SQL is not an exact capture of all Prisma-generated statements. Actual slow-query and query-plan review are still required.
