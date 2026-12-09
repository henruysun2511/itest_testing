# MON System Test

Three official automatic IDs; 75 manual remain in Sheet. Shared ATT fixture with STMON namespace, real UI and database, independent actor contexts.

- ST-MON001-02c and ST-MON003-01a use actual browser focus/visibility via bringToFront, not injected DOM events or direct fraud API. Requires headed Chromium with a real desktop. This is a browser-level equivalent of Alt+Tab/Ctrl+Tab, not an OS keyboard automation. If extra events are emitted, or the browser cannot produce focus changes, the test must not be counted as Pass. MON001 asserts exactly one new WINDOW_BLUR, two warnings, LOW in DB and Thấp on card (current FE may lack this label).
- ST-MON004-03 creates a real WARNING decision and checks student toast, admin list and DB. Baseline warnings are seeded only in the fixture-owned attempt.

```powershell
$env:SYSTEM_REAL_FOCUS="yes"
npm run test:system:headed -- tests/system/mon --workers=1
Remove-Item Env:SYSTEM_REAL_FOCUS
```

Without the flag, focus cases are skipped (Bị chặn). No test executed at authoring. Run typecheck and actual services before sign-off.
