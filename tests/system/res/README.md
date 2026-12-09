# System Test RES (Playwright)

Official System Test sheet: 84 cases; 5 automatic, 79 manual.

| ID | Scope |
|---|---|
| ST-RES002-01 | Admin assigns 2 reviewers to 3 submitted results; UI, API, 6 DB assignments |
| ST-RES003-08a | Unpublished result privacy: history, direct authenticated GET /results/me and detail |
| ST-RES004-02d | Three combined filters, inclusive 5–8 bounds, empty search, unchanged DB |
| ST-RES005-01 | Student history: exact date, actual earned score, status, newest first |
| ST-RES005-04b | Real ten-question submission as prerequisite; reload and same-context new tab preserve 8/10, 80% |

Shared SES lifecycle, STRES namespace, seeded test users, real browser actions, PostgreSQL/Redis. No mocks or injected result localStorage. Prerequisite for 005-04b is completed by real UI rather than depending on another test; manual ID 005-04a remains manual. Use isolated local services; run one worker. 004-02d creates 12 owned results and preserves unrelated seed data; student prefix derives from actual seeded codes. 005-01 uses original dates and scores, but unique session codes. Current FE renders grading status enum instead of Vietnamese label, history uses createdAt/maxScore rather than date/totalScore, and may expose unpublished scores; assertions retain official requirements. No product changes. No status updates or execution evidence claimed. Typecheck and run first.

```powershell
npm run env:check
npm run typecheck
npm run test:system -- tests/system/res --list
npm run test:system -- tests/system/res --workers=1
npm run test:system:headed -- tests/system/res --workers=1
npm run allure:generate
```
