# Exam workload implementation (runtime not verified)

Adds the executable API workloads for 002-05/06, 003-01/02/03, 004-01/02/03/04/05. These are not formal passes; several require additional evidence. All 28 PT IDs remain in the runner's listing. Use only a dedicated disposable stack, PERF_ALLOW_LOAD=YES, k6, generated BE Prisma client and existing base roles/department. Clean an old lookup seed first.

npm run test:performance -- --case PT-PERF003-01
npm run test:performance -- --case PT-PERF003-01 --model B

The exam runner creates unique accounts, a 40-question exam, sessions, registrations, attempt mappings, and optional Redis draft values. A/B run independently; close runs three repetitions for 200 and 500. Cleanup targets only generated identifiers. If fixture creation or cleanup fails, inspect the local lock and use npm run performance:exam-cleanup after verifying no active workload. Never use real accounts. API workload fixtures are not proof of UI/AI coverage.

The k6 raw console journal records synthetic identifiers, request times, correlation IDs and acknowledged answers (no credentials). The independent DB/Redis verifier checks the last acknowledged values and submission result/answer records. Server processing requires a confirmed server metric/header (PERF_SERVER_TIMING_HEADER), in milliseconds, for the exact operation; do not configure this to HTTP waiting or another client timer. Header absence is blocked evidence. Actual correlated server logs, recovery evidence, phase-specific resource analysis and exact grading completion timestamps still need review. For close, DB polling starts after HTTP completion, so reported completion is a conservative observation bound, not an exact completion time. For sequential grading, results/me polling is separate from HTTP response. No result is automatically written to Sheets.

Outstanding UI, upload, import, Face AI, SSE, Lighthouse and mixed end-to-end cases remain separate. Do not count these as completed solely because the API engine exists.
