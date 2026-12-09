# ATT System Test

10 Playwright cases, STATT namespace, shared ATT fixture and browser context lifecycle. Use dedicated local FE/BE/DB/Redis. Redis runtime configuration is restored by fixture cleanup. The three-minute pause and twenty-second offline holds are intentional requirements. No synthetic violations or forced Pass.

```powershell
npm run test:system -- tests/system/att --workers=1
```
