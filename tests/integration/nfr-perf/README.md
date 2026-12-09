# NFR-PERF integration

Run on dedicated local test backend and DB/Redis only:
```powershell
npx jest --config config/jest/jest.integration.config.ts --runInBand --verbose tests/integration/nfr-perf
```

- IT-PERF001-01, IT-PERF003-01, IT-PERF005-01: default.
- PERF_BULK_500=yes: IT-PERF001-02, API bulk timing only; no xlsx dependency in this repository. Full Excel read/import timing and line policy need separate verification.
- IT-PERF002-01: manual k6 spike join evidence (500 students, duplicate requests, DB unique attempts, SSE student IDs).
- PERF_EXTERNAL_EVIDENCE=yes and PERF_EVIDENCE_SESSION_ID=<dedicated test session UUID>: enable external evidence checks. PERF_DRAFT_OK_JSONL=<path> for IT-PERF002-02 (closes the explicitly selected test session); PERF_SUBMIT_OK_JSONL=<path> for IT-PERF004-01. Files must contain successful requests only. Draft rows: examSessionId, studentId, questionId, answer, timestamp; submit rows: examSessionId, studentId, answers (full array of questionId, answer, optional fileUrls). Do not fabricate evidence. Run separate dedicated sessions for these cases; no deletion of external data.
- PERF_CLOSE_200=yes: IT-PERF004-02; 200 attempts x 30 answers; logs elapsed time, does not enforce unapproved 2-minute threshold.
- PERF003-01 and PERF005-01 report measured response/event latency, not p95; SSE observation includes polling interval. Use k6 for population-level performance acceptance.
- All code is unexecuted at authoring; run typecheck and Jest before reporting any result. No skipped test is Pass.
