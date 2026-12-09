# EXM and QST System Tests

These Playwright system tests implement the automatic cases from the synchronized System Test sheets. They use the isolated local FE (port 3001), BE (port 3000), test database, seeded accounts and the fixture cleanup pattern used by SES.

| Case ID | Automation | Coverage |
|---|---|---|
| ST-EXM001-07 | Playwright | Deleted exam set disappears from lists and selectors while existing exam/session remain readable |
| ST-EXM002-07b | Playwright APIRequestContext | Student cannot obtain the original PDF URL; admin access remains available |
| ST-EXM003-02a | Playwright | Student refreshes an active exam without changing question or option order |
| ST-EXM004-07a | Playwright | Closing an unsaved exam draft does not create an exam |
| ST-QST002-01a | Playwright | AI parses a PDF into one part, two groups and five questions; saved exam is accepted |
| ST-QST003-05a | Playwright | Editor switches question type to essay and saves answer and points |
| ST-QST004-01a | Playwright | Five images upload, preview, save and remain available in exam detail |

## Setup and run

Use `.env.test` and local isolated services as described in `tests/system/ses/README.md`. Prepare the backend schema and seed accounts first. Run cases serially:

```powershell
npm run test:system -- tests/system/exm tests/system/qst --workers=1
```

All tests require local services and seeded test users. EXM002 and QST003/QST004 require `SYSTEM_STORAGE_INTEGRATION=yes`; QST003/QST004 storage credentials must point to a disposable test bucket. QST004 additionally needs `SYSTEM_MEDIA_INTEGRATION=yes` and a disposable Cloudinary account. QST002 needs `SYSTEM_AI_INTEGRATION=yes`, `SYSTEM_QST_EXAM_PDF` set to a test PDF that parses into exactly one part, two groups and five questions, plus the isolated storage bucket. Do not point these tests at production services.

Fixtures use unique `STSYS-*` identifiers and clean their database rows after browser contexts close. Upload objects are deleted in `finally` blocks. The external storage, AI and media cases are skipped unless explicitly enabled.

The System Test CSVs mark these seven IDs as automated. Manual cases are not represented here. Do not mark a case Pass until it has been executed and the result recorded.
