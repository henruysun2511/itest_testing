import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { assertLocal } from '@helpers/integration/environment.helper';

export function runBrowserIntegration(id:'IT-MON001-04'|'IT-MON001-05') {
  assertLocal();
  const root=process.cwd();
  fs.mkdirSync(path.join(root,'reports','integration'),{recursive:true});
  const out=fs.mkdtempSync(path.join(root,'reports','integration','browser-'));
  const file=path.join(out,'result.json');
  const cli=path.join(root,'node_modules','@playwright','test','cli.js');
  const browserEnv={...process.env};
  // Jest injects this marker into workers and descendants; Playwright treats it
  // as evidence it was loaded by Jest and refuses to register browser tests.
  delete browserEnv.JEST_WORKER_ID;
  const result=spawnSync(process.execPath,[cli,'test','--config','config/playwright/integration.config.ts','--grep',id,'--project','chromium','--reporter','json'],{
    cwd:root,env:{...browserEnv,PLAYWRIGHT_JSON_OUTPUT_FILE:file},stdio:'inherit',timeout:180000,windowsHide:true
  });
  if(result.error||!fs.existsSync(file))throw Error('Browser integration did not produce report: '+id);
  const json=JSON.parse(fs.readFileSync(file,'utf8'));
  const specs:any[]=[];
  function visit(s:any){specs.push(...(s.specs||[]));for(const child of s.suites||[])visit(child);}
  for(const s of json.suites||[])visit(s);
  expect(specs).toHaveLength(1);
  expect(specs[0].title).toContain(id);
  expect(specs[0].tests).toHaveLength(1);
  expect(specs[0].tests[0].results).toHaveLength(1);
  expect(specs[0].tests[0].results[0].status).toBe('passed');
  expect(result.status).toBe(0);
}
