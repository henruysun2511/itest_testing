# EXM System Tests

Automated EXM system cases from the System Test CSV:

- `ST-EXM001-07`: deleting a set hides it from lists/selectors while existing exam and session records remain readable.
- `ST-EXM002-07b`: Jest + Supertest verifies that a student cannot obtain the original PDF URL.
- `ST-EXM003-02a`: Playwright verifies question and option order after refresh during an exam.
- `ST-EXM004-07a`: Playwright verifies an unsaved draft does not create an exam.

Run the browser cases with `npm run test:system -- tests/system/exm --workers=1`. Run the API case with `SYSTEM_STORAGE_INTEGRATION=yes npm run test:system:api -- --runInBand`. These use local test services and seeded test users; storage must be a disposable test bucket.
