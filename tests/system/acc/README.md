# ACC System Test

7 Playwright cases use shared ACC fixture and browser login. 2 API cases use Jest + Supertest (`acc001.jest.spec.ts`, `acc008.jest.spec.ts`). Namespace STACC, local DB guard, cleanup by fixture IDs and prefix. UI controls are asserted without network mocks.

```powershell
npm run test:system -- tests/system/acc --workers=1
npx jest --config config/jest/jest.system.config.ts --runInBand --verbose tests/system/acc
```
