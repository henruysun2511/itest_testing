# RES integration

Official IDs: 21 automated + 1 manual (IT-RES005-03). Jest uses dedicated local SES fixture and real API/DB/Redis. Run:
```powershell
npx jest --config config/jest/jest.integration.config.ts --runInBand --verbose tests/integration/res
```
Opt-in fault injection only on exclusive local test DB: set RES_DB_TRIGGER=yes for IT-RES001-05 and IT-RES003-04; trigger is restricted to fixture attempt, removed in finally. IT-RES004-04 is explicitly skipped until an in-process Nest harness can inject only result.count failure; HTTP test process cannot spy on remote Prisma. Do not treat skipped tests as Pass. IT-RES005-03: manually inspect ExamResultTab and GET /results/me (date, totalScore, unpublished score visibility). No product changes. Review fixture and typecheck before runtime; real execution not performed when authored. Search tests compare DB actual totals rather than deleting unrelated seed data. RES002-03 uses isolated 25 assignments; verify all query variants against official sheet. RES001-04 uses synthetic URLs, not real storage uploads.