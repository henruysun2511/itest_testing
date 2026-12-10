# iTEST Automation – 139 selected cases

## Scope and readiness

The official selection in the repository manifest contains 139 AT IDs; all now route through the unified runner, reusing 127 Jest/Playwright source cases and 12 performance workloads. IDs, source IDs, requirements, conditions, source commands and SES mappings are preserved. Smoke selection is a proposed 28-case subset; critical 112; regression 138 (extended load AT-PERF002-04 excluded); full 139.

Integration is not execution. Review actual source assertions and official Google Sheets/RTM before recording outcomes. Performance and partial source evidence remain review-required; no automatic pass is inferred from exit codes.

## Run locally

From the dedicated Testing checkout (PowerShell):

```powershell
git fetch origin
git switch main
git pull --ff-only origin main
npm ci
npm run test:automation:check
npm run test:automation -- all --list
npm run test:automation -- all --suite=smoke --preflight
npm run test:automation -- all --suite=smoke
npm run test:automation -- ses
npm run test:automation -- qst,exm
npm run test:automation -- all --suite=regression
npm run test:automation -- all --suite=full
npm run test:automation -- all --last-failed
npm run test:automation -- all --last-blocked
npm run automation:report -- all
start reports/automation/all/dashboard.html
```

For the latest synchronization and targeted retest commands see [AUTOMATION_SYNC_2026-12-10.md](AUTOMATION_SYNC_2026-12-10.md). Full/critical/regression selection includes conditional cases; they are reported BLOCKED unless all explicit permissions and prerequisites are satisfied. Performance always requires a single AT ID and must never run as an unattended batch. Do not execute against production. Standard readiness verifies local PostgreSQL 5433/itest_test, Redis 6380, BE 3000/api/v1, and Chromium/FE 3001 where needed. Verify the actual running service configuration matches its checkout; preflight is not proof of that configuration.

## Special execution profiles

Set environment variables only after verifying the designated test resource and checking that other tests are stopped. The runner does not create cloud credentials or download biometric data. Do not commit environment files.

| Automation IDs | CLI permission | Required environment / fixture |
|---|---|---|
| AT-ACC004-03 | --allow-harness | INTEGRATION_OAUTH_HARNESS=yes; isolated harness, not a live Google account |
| AT-QST002-05 | --allow-external | AUTOMATION_ALLOW_EXTERNAL=yes; SYSTEM_AI_INTEGRATION=yes; SYSTEM_STORAGE_INTEGRATION=yes; SYSTEM_QST_EXAM_PDF points to approved PDF; dedicated Backend Gemini and Supabase |
| AT-QST003-05, AT-EXM002-04 | --allow-external | AUTOMATION_ALLOW_EXTERNAL=yes; SYSTEM_STORAGE_INTEGRATION=yes; EXM_TEST_STORAGE_BUCKET matches Backend test bucket |
| AT-EXM002-03 | --allow-external | AUTOMATION_ALLOW_EXTERNAL=yes; EXM_STORAGE_INTEGRATION=yes; EXM_TEST_STORAGE_BUCKET and SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY match Backend test settings |
| AT-QST004-04 | --allow-external | AUTOMATION_ALLOW_EXTERNAL=yes; QST_CLOUDINARY_SECURITY=yes; AUTOMATION_TEST_CLOUDINARY_FOLDER matches approved Backend namespace |
| AT-EXM004-04 | --allow-external | AUTOMATION_ALLOW_EXTERNAL=yes; EXM_AI_FAULT=yes; EXM_AI_FAULT_URL exactly matches AUTOMATION_APPROVED_FAULT_URL; controlled failure URL; coverage review still required |
| AT-ATT001-04 | --allow-face | INTEGRATION_ALLOW_FACE_FIXTURES=yes; AUTOMATION_REAL_FACE_AI=yes; AI_FACE_URL loopback; approved face_register.jpg, face_other.jpg, face_ok.jpg under fixtures/face |
| AT-MON002-03 | --allow-face | AUTOMATION_ALLOW_QUEUE_PAUSE=yes; Backend PROJECT_STAGE=test and FACE_QUEUE_PREFIX matches isolated test queue |
| AT-MON002-04 | --allow-face | Same queue permissions plus INTEGRATION_ALLOW_FACE_FIXTURES=yes and approved MON_FACE_OTHER JPEG (or local fixture) |
| AT-MON003-05 | --allow-focus | SYSTEM_REAL_FOCUS=yes; interactive headed Chromium |
| AT-SEC002-03 | --allow-security | AUTOMATION_ALLOW_SECURITY=yes; AUTOMATION_RATE_LIMIT_READY=yes; isolated cleared counters; select this case alone; no preflight login |
| AT-SEC003-01, AT-SEC004-01 | --allow-security | AUTOMATION_ALLOW_SECURITY=yes; SECURITY_HTTPS_SCAN=yes; SECURITY_HTTPS_FE_URL and SECURITY_HTTPS_API_URL are local HTTPS proxies; NODE_EXTRA_CA_CERTS test CA; Docker ZAP; one case at a time |
| AT-SEC004-04 | --allow-security | AUTOMATION_ALLOW_SECURITY=yes; SECURITY_EXAM_DETAIL_PATH_TEMPLATE actual local parsed-exam UI |
| All 12 AT-PERF IDs | --allow-load | PERF_ALLOW_LOAD=YES; select exactly one AT ID; dedicated local performance environment, Backend PROJECT_STAGE=test, and required seed/workload profile |

The profile checks read sibling itest_be/.env without logging values. For Docker deployments confirm the running container actually uses matching isolated values. Missing profiles or configuration are BLOCKED; a failed assertion is not changed to pass. The default runner cleans opt-in flags before launching standard groups.

Example for one permitted performance workload, after preparing the required seed and metrics configuration:

```powershell
$env:PERF_ALLOW_LOAD = 'YES'
npm run test:automation -- nfr-perf --only=AT-PERF001-01 --allow-load --preflight
npm run test:automation -- nfr-perf --only=AT-PERF001-01 --allow-load
Remove-Item Env:PERF_ALLOW_LOAD
```

The existing performance runner handles seed profiles and workload variants. Follow its cleanup procedure before switching workloads. The adapter identifies fresh evidence by run directory and checks registered cases/repetitions. Threshold or mandatory integrity failure evidence is FAILED; missing/incomplete/ambiguous evidence is BLOCKED or ERROR. Successful measurements remain BLOCKED pending review of all workbook thresholds, resource measurements and topology. AT-EXM004-04 and AT-MON004-03 also retain a review requirement even if the source assertion passes.

## Reporting and traceability

Each scope (module, combined module list or all) writes:
- reports/automation/<scope>/latest.json
- reports/automation/<scope>/latest.csv
- reports/automation/<scope>/dashboard.html (module/status filters, ID search, history and result links)
- reports/automation/<scope>/history.json
- reports/automation/<scope>/runs/<run-id>/summary.json, results.csv, environment.json, group JSON/logs and per-case evidence.

The CSV is a review export, not a writeback to Google Sheets. Confirm current ID, status and evidence before updating sheet 07 and RTM. Preserve historical defect IDs and never mark unexecuted cases as Passed. Raw logs, screenshots, biometric fixtures and signed URLs are private local evidence; do not publish them.

The automation lock protects simultaneous Automation runs in the same checkout, not separate tools or machines. Stop other test jobs sharing the database/Redis/seed accounts; if a run times out, verify child processes, services and fixture cleanup before clearing stale locks.

## GitHub Actions

automation-check.yml executes only framework checks on a GitHub-hosted runner, not application tests or private services.

automation-run.yml is manually dispatched and restricted to trusted main on a dedicated Windows runner. Before using it:
1. Install a dedicated GitHub self-hosted runner with label itest-automation on a test-only machine; use an appropriate runner account. Do not use a personal or production machine that contains unrelated secrets.
2. Create the GitHub environment itest-automation and restrict deployments to main; configure approval where supported.
3. Set environment/repository variable ITEST_TESTING_PATH to the absolute path of the dedicated itest_testing checkout. Prepare sibling FE/BE, npm dependencies, Prisma client, test services, data and .env.test.
4. Review and merge the PR. Synchronize the dedicated Testing checkout to the exact main commit before dispatching.
5. GitHub Actions > iTEST Automation (dedicated Windows runner) > Run workflow; select scope, suite, mode. Default mode is preflight; choose run explicitly. No special opt-in flags are passed by this workflow.
6. Review the status-only artifact; raw evidence stays on the lab machine.

This workflow does not install the runner, start Docker, update the user's checkout, run performance loads, or automatically modify Sheets. It requires operator setup and validation. Status exit codes: 0 passed; 1 failed/error; 2 blocked or invalid/preflight failure. A full selection may return 2 because special profiles are intentionally blocked.

## Acceptance

Run Node framework checks, SES regression and the remaining source cases on the real dedicated environment, review all conditional and performance evidence, update Sheets/RTM, and only then report actual business-test pass rates. This document does not claim real test execution.
