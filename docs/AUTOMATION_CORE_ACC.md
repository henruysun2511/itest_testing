> Historical AUTO-01/AUTO-02 milestone. For current 139-case scope and commands, see [AUTOMATION_GUIDE.md](AUTOMATION_GUIDE.md).

# Automation Core + ACC (AUTO-01 / AUTO-02)

## Scope

- Manifest retains all 139 selected Automation IDs.
- Integrated runner cases: SES (14) and ACC (16). Other 109 cases remain source-reference pending source/assertion/profile review.
- No source test IDs, source assertions, or application code changed. ACC smoke selection is a proposed set of four cases; SES selection unchanged.
- "all" means all currently integrated runner cases, not all 139 until subsequent modules are integrated.

## Run from itest_testing

```powershell
npm ci
npm run test:automation:check
npm run test:automation -- all --list
npm run test:automation -- ses --preflight
npm run test:automation -- ses
npm run test:automation -- acc --preflight
npm run test:automation -- acc --suite=smoke
npm run test:automation -- acc
npm run test:automation -- ses,acc --suite=regression
npm run automation:report -- acc
```

The preflight performs a login on the isolated local backend. Confirm PostgreSQL
5433/itest_test, Redis 6380, backend 3000/api/v1, frontend 3001, test credentials,
generated sibling Prisma client, dependencies and Chromium. Stop any other
manual or automated tests using the same database/Redis/seed identities first.

## Optional OAuth harness

AT-ACC004-03 references IT-ACC004-01. The default run records BLOCKED unless
both an explicit CLI switch and environment flag are provided. This uses the
existing isolated NestJS OAuth harness, not a live Google account.

```powershell
$env:INTEGRATION_OAUTH_HARNESS = 'yes'
npm run test:automation -- acc --only=AT-ACC004-03 --allow-harness
Remove-Item Env:INTEGRATION_OAUTH_HARNESS
```

Do not enable the flag until the isolated harness fixture is ready. An assertion
or setup failure is not a pass.

## Results and safety

- The runner groups by module, level, runner, config and execution profile.
- Source-test selection preserves the exact ID boundary and file mapping.
- Missing results are ERROR; skipped results are not passes. A non-unit
  failure or abnormal termination blocks subsequent groups until cleanup is checked.
- The Automation lock is global under reports/automation/.run.lock. It protects
  concurrent Automation invocations in the same checkout, not other tools or
  other checkouts. Remove a stale lock only after confirming no runner is active.
- Reports use reports/automation/<scope>/latest.json, history.json, dashboard.html
  and runs/<run-id>/. A multi-module scope has its own report; it does not
  overwrite the separate module reports.
- Raw logs, JSON and browser artifacts remain local and can contain sensitive
  test data. Do not publish them without sanitization.
- Retry --last-failed or --last-blocked uses latest.json for the same scope.
  Keep the same scope and include any required opt-in flags.
- Unsupported conditional profiles and performance loads must not run by default.

## Acceptance still required

Run the Node framework tests and SES regression in the actual checkout. Run all
16 ACC cases with approved test data and the OAuth harness where appropriate.
Review source assertions against the official workbook before recording business
test outcomes. This change does not update Google Sheets or RTM.
