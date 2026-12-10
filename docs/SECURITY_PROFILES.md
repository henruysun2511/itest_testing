# Security execution profiles (2026-12-10)

The official Security plan remains 233 cases (51 Auto, 182 Manual). All IDs and expected results remain unchanged. No execution status on the workbook is inferred from this change.

## Routine local run

```powershell
node scripts/run-security.cjs --preflight
npm run test:security:profiles:check
npm run test:security:sync
npm run test:security:all
```

The default profile is `local`. It omits Cloudinary, isolated login rate limiting, HTTPS/ZAP and the supplemental large-payload spec. Face queue is included only if `INTEGRATION_ALLOW_FACE_FIXTURES=yes`; use an approved JPEG no larger than 50 KiB, an isolated test queue and a running worker. These file-level exclusions avoid unnecessary Jest skipped assertions. No omitted official ID is marked passed: each remains BLOCKED in the run summary with a reason. The dashboard identifies them as "Bị chặn (chạy riêng)". Manual supporting tests are not a substitute for the planned manual steps.

## Separate gated cases

Use the existing Automation Runner, with its preflight and approved local/isolated environments. Each command below can be run with `--preflight` appended first. Run rate limiting alone, after clearing isolated login counters; do not run simultaneously with other login tests.

| Security ID | Command | Required conditions |
|---|---|---|
| SEC-QST004-01 | `npm run test:automation -- qst --only=AT-QST004-04 --allow-external` | QST_CLOUDINARY_SECURITY=yes, approved dedicated Cloudinary namespace and credentials, automation folder guard |
| SEC-SEC002-05 | `npm run test:automation -- nfr-sec --only=AT-SEC002-03 --allow-security` | Isolated rate limit; AUTOMATION_ALLOW_SECURITY=yes, AUTOMATION_RATE_LIMIT_READY=yes |
| SEC-SEC003-03 | `npm run test:automation -- nfr-sec --only=AT-SEC003-01 --allow-security` | SECURITY_HTTPS_SCAN=yes, approved local HTTPS FE/API proxies, trusted CA, Docker ZAP |
| SEC-SEC004-07 | `npm run test:automation -- nfr-sec --only=AT-SEC004-01 --allow-security` | Same HTTPS/ZAP prerequisites |
| SEC-MON002-01 | `npm run test:automation -- mon --only=AT-MON002-04 --allow-face` | INTEGRATION_ALLOW_FACE_FIXTURES=yes, approved JPEG <= 50 KiB (MON_FACE_OTHER), isolated test queue and worker |

SEC-QST004-02, SEC-QST004-03 and SEC-QST004-04 remain Manual in the official plan. Their supplemental source checks remain in qst004.spec.ts. For authorized isolated Cloudinary verification, enable QST_CLOUDINARY_SECURITY=yes with the disposable test namespace, then run that file independently. Never use production resources.

SEC-QST003-02 remains Manual. Its A–C supporting checks remain in qst003.spec.ts; the optional D / large-payload variant SEC-QST003-02a has moved to qst003.large.spec.ts without changing assertions. On a dedicated test environment with load explicitly approved:
```powershell
$env:QST_SECURITY_LARGE_PAYLOAD = "yes"
npm run test:security -- --runInBand --runTestsByPath tests/security/qst/qst003.large.spec.ts
Remove-Item Env:QST_SECURITY_LARGE_PAYLOAD
```

The extended profile (`npm run test:security:extended`) includes Cloudinary, HTTPS/ZAP, large-payload and face queue only when their existing opt-in flags are enabled and prerequisites are met. Rate-limit always stays separate. For the stricter external/security guards prefer the individual Automation Runner commands above.

## Reports

`reports/security/runs/<run-id>/summary.json` includes profile, plannedAutomatic, selectedAutomatic, deferredCases, deferredSupplemental, and results. A local run still reports all 51 Auto IDs; a deferred case is not a Pass and may produce exit code 2. The raw Jest report records the profile and deferred scope. Separate automation runs have independent evidence in reports/automation/<module>/; do not infer aggregate Security Pass from separate or stale reports. The existing audit scans both core and supplemental files and must still pass with the same 51 Auto IDs.

```powershell
start reports/security/dashboard.html
```
