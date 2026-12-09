# ROM integration tests

Source: sheet ROM - Phòng thi trực tuyến, file 03. 16 automatic IDs, grouped by FR, retaining original IDs even for IT-ROM003-06 (ATT requirements).

Run from itest_testing with the existing local SES environment and seed:
`npx jest --config config/jest/jest.integration.config.ts --runInBand --verbose tests/integration/rom`

Default: 12 executions enabled and 4 conditional cases skipped. Run fault/load cases exclusively on the local test environment.

Opt-in cases (PowerShell environment variables):
- IT-ROM001-04: ROM_AI_500=yes, ROM_FACE_FILE and ROM_FACE_EMBEDDING (synthetic consented fixture); configure the local backend to use a test AI stub returning HTTP 500 for compare; verify stub request logs. No real external AI or real biometric data.
- IT-ROM002-05: ROM_DB_TRIGGER=yes; exclusive local test PostgreSQL; requires CREATE FUNCTION/TRIGGER privileges. Trigger is scoped to the generated attempt and removed in finally.
- IT-ROM003-05: ROM_LOAD_100=yes; exclusive local test environment, creates 100 synthetic student accounts, 3 teacher SSE connections; do not run against production.
- IT-ROM003-06: ROM_REDIS_FAULT=yes; exclusive local Docker test Redis. Pauses verified container itest_test_redis and unpauses in finally. If interrupted externally, verify and unpause manually.
- IT-ROM003-03 requires Redis keyspace notifications Ex and active backend subscriber.
- IT-ROM002-04, IT-ROM003-04, IT-ROM003-06: API assertions only; separately record browser evidence for retake page, automatic SSE reconnect/React Query refetch and client-side answer retention. Do not mark full case Pass solely on API results.
- IT-ROM002-03 uses one known-answer question per student from SES fixture, rather than ten; expand question fixture for exact data-volume coverage.
- IT-ROM001-05 uses synthetic JPEG-like bytes and empty embedding to probe upload boundary; verify service-stage evidence with a valid exact-size JPEG if MIME/content validation changes.
- IT-ROM002-02 and IT-ROM003-02 now keep one SSE connection across the original 60s/30s pause using the configurable shared helper lifetime. IT-ROM003-03 and IT-ROM003-05 also use extended lifetimes. The original event, state and time assertions remain in place.
- Static review: IT-ROM001-02, IT-ROM001-03, IT-ROM002-05, IT-ROM003-02 and IT-ROM003-03 may reveal source/expected-result discrepancies: same-state status change disallowed, closeSession only closes teacher channel, force-submit uses per-attempt transactions, whole-room pause/resume excludes COMPLETED but not TRANSFERRED, and heartbeat first call after expiry returns after setting key. IT-ROM001-01 still checks studentCode, which the reviewed backend now emits.
- Typecheck and real integration execution not yet performed. Skipped or partial cases are not full Pass.
