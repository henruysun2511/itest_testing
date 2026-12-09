# Exam workloads

The API runner covers 002-05/06, 003-01/02/03 and 004-01/02/03/04/05. Review the evidence for each run before recording acceptance. Use a dedicated test stack with `PERF_ALLOW_LOAD=YES`, k6, the generated BE Prisma client and existing base roles/department. Clean an old lookup seed first.

npm run test:performance -- --case PT-PERF003-01
npm run test:performance -- --case PT-PERF003-01 --model B

The exam runner creates unique accounts, a 40-question exam, sessions, registrations, attempt mappings, and optional Redis draft values. A/B run independently; close runs three repetitions for 200 and 500. Cleanup targets only generated identifiers. If fixture creation or cleanup fails, inspect the local lock and use npm run performance:exam-cleanup after verifying no active workload. Never use real accounts. API workload fixtures are not proof of UI/AI coverage.

The k6 raw console journal records synthetic identifiers, request times, correlation IDs and acknowledged answers. The independent DB/Redis verifier checks the last acknowledged values and submission results. The test backend reports server processing through `X-Exam-Processing-Ms`. The runner accepts a custom header through `PERF_SERVER_TIMING_HEADER` if it measures the same operation. For close, DB polling starts after HTTP completion and reports an observation bound. For sequential grading, `X-Exam-Result-Committed-At` records the server timestamp immediately after the submission transaction commits. The runner pairs it with the correlated submit acknowledgment and separately reports the time from acknowledgment to seeing the published result in `results/me`. Use synchronized clocks when the generator and backend run on different hosts. Review recovery and resource evidence before recording acceptance. No result is automatically written to Sheets.

The UI, upload, import, Face AI, SSE, Lighthouse and mixed end-to-end cases use their own runners and evidence.
