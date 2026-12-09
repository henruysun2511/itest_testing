# REG integration tests

Source: `03_Integration_Test_Cases_Template_Dong_Bo`, tab REG - Đăng ký & giám thị.
15 automatic case IDs (30 Jest executions with parameterized data), 2 manual IDs.
Use the same isolated PostgreSQL, Redis, backend and seed setup as SES. Do not run against production.

## Run

From itest_testing, after starting the test backend and seeding:

```powershell
npm run env:check
npx jest --config config/jest/jest.integration.config.ts --runInBand --verbose tests/integration/reg
```

Default: 28 executions enabled; 2 conditional executions skipped.

- IT-REG002-03 (PostgreSQL outage): `$env:SES_DB_FAULT="yes"`. Requires the local Docker test container `itest_test_postgres`, mapped port 5433, DB itest_test. The fault helper stops and starts it, then checks readiness. Run exclusively; no other tests may use the database during the outage. API error handling alone is not evidence of the browser error state.
- IT-REG004-02: `$env:REG_REGISTERED_ONLY_CONFIRMED="yes"` only after the team approves proposed BR-REG-004-04 (bulk access updates REGISTERED only). Keep skipped otherwise.

## Manual evidence

### IT-REG001-04 — Cancel registration
Prepare a NOT_STARTED session with an existing registered student and isAccessGranted=true.
1. In /admin/examRegistration, delete the student row and record the DELETE request in DevTools. Verify the identifier used by the UI against the API.
2. Check the successful response, then query exam_registrations for the same session/student. The row must still exist with CANCELLED status.
3. Set the test session IN_PROGRESS. Sign in as that student and send join through the exam UI/API.
4. Record rejection and verify no exam_attempt was created. Save request/response and DB evidence.

### IT-REG001-05 — Excel import and API error
Prepare ds_thi_sinh.xlsx with three synthetic rows: SV001 complete, SV002 missing candidateNumber, SV003 missing fullName.
1. Import the file and click Save; capture the POST request if one is sent.
2. Check candidateNumber fallback to SV002. If an invalid row remains, confirm no request is sent or no rows are inserted, per BR-REG-001-05.
3. Repeat with a corrected file and DevTools offline or a controlled API 500. Verify the error is shown, no false success message is displayed and the registration list stays unchanged.

### IT-REG002-02 / IT-REG002-03 — Browser portions
For IT-REG002-02, verify page 2, limit 10, search 25.0 in both the admin page and proctor tab; compare query and visible columns (including access switch) against the API. For IT-REG002-03, verify a database outage displays an error without stale/incorrect records. Record browser evidence separately; API results alone are not full-case Pass.

## Notes
Fixture data uses unique ITREG prefixes and is removed after each case. No business assertions have been relaxed to match existing backend behavior. A failure remains a failure until its cause is established. The conditional PostgreSQL response assertion permits diagnostic text rather than requiring data=null; the response must still indicate failure.
