# System Test SES (Playwright)

Exactly four automatic IDs from the SES System Test sheet. The old TC_SES_SYS_001 smoke test has been replaced, not retained.

| ID | Scope |
|---|---|
| ST-SES001-01 | Admin creates a session; UI, DB, Redis answers for two exams |
| ST-SES002-04 | Student sees two registered sessions, not another student's session |
| ST-SES003-02 | Student joins without camera/face photo; one new attempt |
| ST-SES004-04 | Teacher closes five-candidate session; three auto submissions, two preserved results, SSE and score export |

Use local test services only: FE 3001, BE 3000/api/v1, PostgreSQL 5433/itest_test, Redis 6380. Generate the sibling backend Prisma client, prepare schema and seed data before running. No AI service is required for these four cases. Configure .env.test with DATABASE_URL, DIRECT_URL, REDIS_URL (or REDIS_PASSWORD) and FE/BE URLs. Use the existing seeded users admin, gv01, sv01–sv05, not production users.

```powershell
npm run env:check
npx playwright install chromium
npm run test:system -- tests/system/ses --list
npm run test:system -- tests/system/ses --workers=1
npm run test:system:headed -- tests/system/ses --workers=1
npm run allure:generate
```

Tests execute real UI actions with no network mocks. API/DB/Redis are used for fixture and verification only. Each run uses a unique STSES prefix and cleans its own data after closing browser connections. The fifth student is the existing active sv05 seed; Integration Test fixtures are unchanged.

The original 07:00 start time and exact Vietnamese toast messages are retained as assertions (soft assertions still fail the case). A date-only form or different message may reveal a discrepancy. The fixture date rolls forward if necessary to keep the case repeatable. The actual UI offers score export rather than a dedicated score list in the monitor; the test verifies its real response and attaches the downloaded workbook. SSE is observed from the actual browser; automatic reconnection may reveal a discrepancy. Do not weaken business assertions to turn failures into passes.

The 77 manual cases remain in the System Test sheet. Do not mark any case Pass until actual execution evidence is available.
