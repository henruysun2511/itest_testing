# ATT integration tests

Source: Google Sheets Integration Test, ATT. 39 case IDs (37 automatic, 2 manual); historical default: 35 enabled, 4 skipped. Run from itest_testing with the dedicated local backend, PostgreSQL, Redis and seed accounts:

```powershell
npx jest --config config/jest/jest.integration.config.ts --runInBand --verbose tests/integration/att
```

For Redis fault cases only, set `$env:ATT_INFRA_FAULT="yes"` on the exclusive local test environment. Remove the variable after the run. These cases stop and restart the test Redis container; do not run concurrently with other suites. The fixture discovers presence and draft keys for API-created attempts, removes tracked keys and restores changed runtime Redis config. Redis cleanup failures are reported without preventing PostgreSQL cleanup.

## Coverage limitations

IT-ATT001-03 remains skipped pending full AI verification including registered_embedding. IT-ATT002-02 still observes a shortened SSE window, not the full 120 seconds. IT-ATT004-02 and IT-ATT006-03 require separate browser evidence; IT-ATT007-03 checks SSE recovery only in the first cycle. IT-ATT004-05 requires review against SES status rules. Do not report full-case Pass from partial API evidence. No changes to application code or expected business results in this refactor.
