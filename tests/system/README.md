# System Test standard

Nine modules, 44 official automatic IDs: 41 Playwright and 3 Jest + Supertest. The remaining 716 cases in the workbook are manual.

- Shared environment guard and lifecycle: playwright/fixtures/base-system.fixture.ts. Dedicated local backend, frontend, PostgreSQL and Redis only; one worker, Asia/Ho_Chi_Minh timezone. Fixture-specific IDs/namespaces; close actor contexts before deleting data.
- Shared auth, Excel, Page Objects and assertion utilities. Real UI and API; no network mock. QST003/QST004 use a seeded parsed draft only as an editor prerequisite, not as proof of AI.
- Skip for missing integration configuration or browser focus is Bị chặn, not Pass. Keep manual unexecuted cases Chưa chạy. Never alter Sheet expectations to make a test pass.
- ROM002-05 uses ten 2-point questions, so maximum 20 is correct for the fixture: backend sums points, no fixed 10-point normalization. Existing FE lacks bulk selection; test asserts required control. MON001 requires LOW label; real desktop focus may emit extra events; no fabricated events. QST reopens saved exam through real student view, which may expose missing part media display. EXM004 uses existing teacher draft editor prerequisite; AI parsing itself is covered separately by QST002.
- Actual runtime typecheck and regression required. Cloudinary/Supabase/AI require dedicated configured test resources; see module READMEs.

```powershell
npm run env:check
npm run typecheck
npm run test:system -- --list
npm run test:system:api -- --listTests
npm run test:system -- --workers=1
npm run test:system:api -- --runInBand --verbose
npm run test:regression -- full
```

For the real-focus MON cases use SYSTEM_REAL_FOCUS=yes and headed Chromium. Run separately from the default headless suite.
