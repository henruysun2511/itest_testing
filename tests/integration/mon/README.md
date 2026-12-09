# MON integration tests

Source: Google Sheets Integration Test, MON. 30 case IDs (29 automatic, 1 manual); historical default: 27 enabled, 3 skipped. Run from itest_testing after starting the dedicated local backend, PostgreSQL, Redis and seed accounts:

```powershell
npx jest --config config/jest/jest.integration.config.ts --runInBand --verbose tests/integration/mon
```

MON uses the ATT fixture with its own ITMON namespace. Queue-inspection tests pause the dedicated face-verification queue and restore its prior state; remove only jobs for fixture attempt IDs. Run exclusively, with no other workloads on the test queue. For the Redis outage case, set `$env:ATT_INFRA_FAULT="yes"`; remove it after running. A queue cleanup failure is reported, not treated as a successful test.

## Coverage limitations

IT-MON001-04/-05 require browser evidence. IT-MON002-02 currently checks worker availability, not the full FACE_MISMATCH/DB/SSE processing flow. IT-MON002-03 covers only Redis outage, not Python outage. IT-MON002-05 checks job retention configuration, not actual image deletion after processing. IT-MON002-06 covers the API only, not MediaPipe on the frontend. These limitations are separate from fixture standardization; do not report full-case Pass based on partial evidence.
