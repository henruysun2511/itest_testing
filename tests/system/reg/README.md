# System Test REG (Playwright)

Official System Test Sheet: 81 cases, 3 automatic and 78 manual. Only these three automatic IDs are implemented:
- ST-REG001-02a: real XLSX, preview three rows, confirm through admin UI, request and DB verification.
- ST-REG002-02a: case-insensitive NGUYỄN search, 3/4 rows, metadata and unchanged DB.
- ST-REG004-03a: 25 REGISTERED + 1 BLOCKED; bulk access from UI, all three pages, DB. The proposed rule that BLOCKED retains its previous access is a soft assertion that still fails the test.

Shared SES lifecycle, STREG prefix, actual admin login and navigation, no network mocks. For XLSX generation use the existing xlsx dependency installed in sibling ../itest_fe (workspace setup standard). No package changes. Dedicated test PostgreSQL/Redis and FE/BE; close browser contexts before fixture cleanup. Use one worker.

```powershell
npm run env:check
npm run test:system -- tests/system/reg --list
npm run test:system -- tests/system/reg --workers=1
npm run test:system:headed -- tests/system/reg --workers=1
```

Keep the 78 manual cases in the official Sheet. No test results are asserted at authoring. Typecheck and run with the actual services before reporting Pass.