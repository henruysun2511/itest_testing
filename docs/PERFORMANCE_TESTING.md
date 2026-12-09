# Performance testing — 28 registered workload IDs

Implementation is not equivalent to execution or acceptance. Run only against the dedicated iTEST test stack, never production. The registry covers PT-PERF001-01..07, PT-PERF002-01..07, PT-PERF003-01..04, PT-PERF004-01..05 and PT-PERF005-01..05.

## Setup
- Install Node dependencies, k6, Chromium (Playwright), and generate the sibling itest_be Prisma client using the actual test database configuration.
- Run npm run typecheck, npm run test:performance:config, npm run performance:check and npm run test:performance -- --list.
- Set PERF_ALLOW_LOAD=YES only for the dedicated database/API/Redis. Test storage operations additionally require PERF_ALLOW_TEST_STORAGE=YES, with isolated Cloudinary/Supabase accounts. For remote test API use the exact private allowlist defined in the environment guard.
- Local fixture manifests are private; never commit credentials, actual student data or biometric files.
- Run one case at a time. The runner does not silently mark Google Sheets results. REVIEW_REQUIRED or BLOCKED is not a pass.

## Data and commands
- PT-PERF001-01, PT-PERF001-02, PT-PERF001-06: npm run performance:seed -- --profile lookup-5000; then npm run test:performance -- --case <ID>; then npm run performance:cleanup. 001-06 adds its own temporary namespace.
- PT-PERF001-03: large-100000 profile.
- PT-PERF002-01: login-500 profile.
- All other cases create their own scoped exam/actor fixture. Remove previous lookup fixture first. If interrupted, inspect the active-run lock and evidence before using npm run performance:exam-cleanup; never delete unrelated test records.
- A/B supported cases accept --model A or --model B; otherwise both run with separate fixtures.
- For example: npm run test:performance -- --case PT-PERF003-01
- Configure face fixtures using the manifest and real consented/synthetic video described in the UI workload guide. No fabricated face verification.

## Workloads and evidence
- PERFORMANCE_EXAM_WORKLOADS.md — join-independent attempt, draft/heartbeat, overload, submit/grade/close workloads, server metrics and Redis/DB verification.
- PERFORMANCE_UI_WORKLOADS.md — join and browser save behavior.
- PERFORMANCE_MONITOR_WORKLOADS.md — SSE and monitor cases.
- PERFORMANCE_LIGHTHOUSE.md — actual Chromium navigation and authenticated Lighthouse CI.
- PERFORMANCE_FILE_WORKLOADS.md — upload and import.
- PT-PERF001-06: 200 lookup VUs, 120s ramp, 300s baseline, 600s simultaneous 2 bulk/3 media VUs, 60s ramp-down, plus real 500-account browser import in mixed window. Per-API latency/error thresholds and p95 comparison, exact account identity verification, upload cleanup journal and resource metrics. Proposed p95 increase <=30% is recorded separately; review rather than treating it as mandatory. If interrupted, inspect events.log for media IDs before deleting the fixture. 
- Reports are under reports/performance. Verify service revisions, resource collector, clock synchronization, topology and all workbook mandatory criteria. With the backend in test stage, draft and submit responses carry `X-Exam-Processing-Ms` and echo a valid `X-Request-ID`. The exam runner defaults to that timing header and only counts successful responses whose echoed ID matches the request. Processing time starts after authorization and excludes network time. Review all criteria before recording acceptance.
