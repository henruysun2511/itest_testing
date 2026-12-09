# System Test ROM (Playwright)

Official System Test Sheet: 51 cases, 3 automatic and 48 manual.
- ST-ROM001-01: real student join, independent teacher browser context and SSE-driven UI update, IP and PostgreSQL.
- ST-ROM002-05: two selected candidates, 10 real UI answers by SV01, SV02 PAUSE; one bulk collect request, student result screen, DB and Redis. At frontend commit a024e9956a01a50e28bb1fae885058ca07fa1d68 the monitoring table has only per-row collection, no checkbox/bulk selection. The test deliberately asserts the required controls and fails if absent. The future confirmation locator is a contract assumption pending FE implementation; no per-row or direct API workaround.
- ST-ROM003-02a: pause session via teacher UI; exact student notification, pause overlay, attempted non-forced answer click, no change and DB PAUSE.

Use shared SES lifecycle and STROM prefix; additional isolated actor contexts close before cleanup. No mocks or AI needed. Real UI toast wording is asserted against the Sheet; do not weaken if frontend differs. No test results are asserted at authoring.

```powershell
npm run env:check
npm run test:system -- tests/system/rom --list
npm run test:system -- tests/system/rom --workers=1
npm run test:system:headed -- tests/system/rom --workers=1
```

48 manual cases remain in official Sheet. Run only on local test services, with seed and sibling generated Prisma client. Typecheck and execute before marking Pass.