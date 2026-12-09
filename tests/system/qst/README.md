# QST System Tests

Automated Playwright cases from the QST System Test CSV:

- `ST-QST002-01a`: create an exam from a PDF through AI parsing and verify one part, two groups, five questions and saved answers.
- `ST-QST003-05a`: switch a question to essay and verify the saved question type and answer points.
- `ST-QST004-01a`: upload five images, preview them, save the exam and verify media in the saved exam.

Run with `npm run test:system -- tests/system/qst --workers=1`. QST002 requires `SYSTEM_AI_INTEGRATION=yes`, `SYSTEM_QST_EXAM_PDF` pointing to the approved fixture PDF, and `SYSTEM_STORAGE_INTEGRATION=yes`. QST003 requires the isolated storage test bucket. QST004 also requires `SYSTEM_MEDIA_INTEGRATION=yes` and a disposable Cloudinary account. Use only local test services and non-production storage/media accounts.
