# Performance testing – four implemented workload scripts (review required)

Source: 06_Performance_Test_Cases_Template.xlsx. This refactor covers PT-PERF001-01, -02, -03 and PT-PERF002-01. The other 24 cases are not implemented. No case is accepted until run and all required evidence reviewed. Existing integration, security, system and smoke suites are unchanged.

## Environment and profiles

Use disposable test services. PostgreSQL localhost:5433/itest_test and Redis localhost:6380 (local or SSH tunnel). Local Backend URL http://localhost:3000/api/v1, production build recommended for UI. Backend workspace ../itest_be must have generated Prisma 6.19.x client and dependencies; seed roles and a department first. The performance Prisma factory uses the validated datasource URL and existing generated client's default engine, not the differently versioned PostgreSQL adapter. No real student data.

PowerShell:

~~~powershell
$env:PERF_ALLOW_LOAD = 'YES'
npm run test:performance:config
npm run performance:check
npm run test:performance -- --list
npm run performance:seed -- --profile lookup-5000
npm run test:performance -- --case PT-PERF001-01
npm run test:performance -- --case PT-PERF001-02
npm run performance:cleanup
npm run performance:seed -- --profile large-100000
npm run test:performance -- --case PT-PERF001-03
npm run performance:cleanup
npm run performance:seed -- --profile login-500
npm run test:performance -- --case PT-PERF002-01
npm run performance:cleanup
Remove-Item Env:PERF_ALLOW_LOAD
~~~

lookup-5000: 100,000 synthetic students/results/registrations, 5,000 sessions and 200 ADMIN accounts.
large-100000: same, but 100,000 sessions. Login-500: only 500 students and their account/profile rows. Older manifests must be cleaned and reseeded. All secrets and local seed state are ignored. Do not run cleanup/seed concurrently with load. A crash may leave active-run.json: check no process is active before deleting stale lock. Cleanup deletes only the generated namespace, not a shared database reset. Fixtures are not valid exam-taking data.

Formal load requires a separate generator. Use a private IPv4 address or dedicated .test DNS name with verified test-only routing, exact allowlist and explicit opt-in (for example, PERF_API_URL=http://10.0.0.5:3000/api/v1, PERF_ALLOWED_API_URL equal to that URL, PERF_ALLOW_REMOTE=YES). Keep database and Redis tunnels on test ports. Never authorize production targets. Verify that backend and tunnels point to the same test stack, clocks are synchronized and the generator does not saturate. This guard cannot prove deployment identity. Local runs are useful for debugging, not formal topology acceptance.

## Authentication and workload

PT-PERF001-01: 50 VU, 10 accounts × 5 VU; setup checks concurrent token reuse. If the system requires unique accounts, set PERF_UNIQUE_ACCOUNTS=YES and rerun. Verify access-token subject, role, expiry and lifetime across the full workload. If test JWT lifetime is too short, setup blocks rather than silently measuring expiry failures. Configure the test stack only; do not change production authentication. Preserve CT-PERF001-02's default limit 20 expectation: current ResultSearchDto inherits 10. This is a source-level discrepancy, not an accepted result; reproduce and record separately.

PT-PERF001-02: 200 distinct ADMIN accounts, weighted five API workload; measure each API success count, p95, p99, 5xx, timeout, authentication, response validity and throughput during steady phase. Registration identity is studentCode according to the BE response. 60 req/s separate arrival-rate scenario is optional and not implemented.

PT-PERF001-03: independent SQL totals, representative EXPLAIN ANALYZE BUFFERS, index inventory, many/few/empty filters and response predicates. The plan SQL is representative, not exact Prisma traces. Review selective scans and document justified sequential scans. Do not impose a universal ban on Seq Scan.

PT-PERF002-01: 100 VU, rotation over 500 students. Check subject, studentId claim, role, expiration and response; distinguish non-2xx failures from business-invalid 2xx responses. Overall and steady p95 <800 ms, http_req_failed <1%, zero 5xx; report per-phase results. Do not infer capacity of full exam flow. Rate and CPU proposed/diagnostic values are not silently elevated to mandatory acceptance thresholds.

## Resource evidence

Before local debugging, set exactly one of PERF_BE_PID (actual Node.js PID) or PERF_BE_CONTAINER (actual backend container). Do not point at the frontend, postgres or a shell supervisor. For example:

~~~powershell
$env:PERF_BE_CONTAINER = 'actual-backend-test-container'
$env:PERF_PG_CONTAINER = 'itest_test_postgres'
~~~

Or set PERF_BE_PID instead, for noncontainer Backend. Runner starts a collector sampling every 5 seconds (CPU percent of one logical core, not whole host; Docker memory usage or process RSS; PostgreSQL state and connection counts excluding the sampler; collector host whole-machine CPU/memory/load). The first PID CPU sample is a baseline. Collector errors/missing evidence remain visible. For remote generator run collector separately on the test server with its own local env/Backend PID/container:
~~~powershell
$env:PERF_METRICS_FILE = 'reports/performance/external/resource-metrics.jsonl'
$env:PERF_METRICS_DURATION_SECONDS = '1800'
npm run performance:collect
~~~
Set the duration to cover the full setup and workload, use a fresh path and associate it with the same run ID. External evidence is manually matched by synchronized UTC timestamps; remote runner cannot measure remote PID/container automatically. On Windows the collector uses Get-Process; Linux uses ps; Docker mode requires Docker CLI.

For PT-PERF001-03 enable log_min_duration_statement=500 in dedicated PostgreSQL test configuration before the run; do not change global or production settings. search-plans.json records the current session setting. When PERF_PG_CONTAINER is explicitly configured, collector extracts duration log lines from Docker logs for its measurement window. Actual BE queries and slow-query logs must still be reviewed; missing evidence is not a pass. Raw logs may contain test query data, keep private.

## Reports and verification

reports/performance/<run-id>/environment.json, source-versions.json (if workspace valid), execution.json, k6-summary.json, resource-metrics.jsonl, search-plans.json (case 03), postgres-slow-queries.log (if configured). The k6 summary includes scenario-start epoch gauge to align resource samples with phase windows. Local checkout revisions are not proof of deployed image revisions. All execution reports deliberately say REVIEW_REQUIRED. No Sheets status is updated.

Run npm run typecheck and npm run test:performance:config on the real workspace. Runner and collector require Node with --import support and installed tsx/k6. The code has not been run against the iTEST environment from this chat. The environment config test has five assertions groups. `performance:check` checks k6, PostgreSQL, Redis and unauthenticated Backend API; add `-- --config-only` to skip network checks. Before each load, the runner also verifies fixture IDs/counts and one login identity outside measured k6 phases. A failed preflight leaves the execution in REVIEW_REQUIRED, not Pass. Remaining cases need exam fixtures, actual upload bandwidth/AI flows, Playwright, Lighthouse, server instrumentation, SSE and CI. No placeholders are counted as implemented.
