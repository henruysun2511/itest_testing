'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const manifest = require('../config/security/security-plan.json');
const plan = manifest.modules;
const variants = manifest.variants || {};
const expected = new Map(Object.entries(plan).flatMap(([module, cases]) => cases.map(c => [c.id, {...c, module}])));
const found = new Map();
function scan(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) scan(p);
    else if (entry.name.endsWith('.spec.ts')) {
      const rel = path.relative(root,p).replace(/\\/g,'/');
      const module = rel.split('/')[2];
      const source = fs.readFileSync(p,'utf8');
      // Test declarations, not evidence labels or comments.
      const matches = source.matchAll(/\b(?:it|test|[A-Za-z_$][\w$]*(?:Enabled|It|Case|Test))\s*(?:\.skip|\.fixme|\.only)?\s*\(\s*['"\x60](SEC-[A-Z]+\d{3}-\d{2}(?:[a-z]|-[a-z]+)?)(?=[:\s])/g);
      for (const m of matches) {
        const entry = {id:m[1], module, file:rel, runner:rel.startsWith('tests/security-browser/')?'Playwright':'Jest'};
        found.set(entry.id,[...(found.get(entry.id)||[]),entry]);
      }
    }
  }
}
for(const d of ['tests/security','tests/security-browser']) scan(path.join(root,d));
const missing = [...expected.values()].filter(c=>c.mode==='Auto'&&!found.has(c.id));
const supplemental = [...found].filter(([id])=>expected.get(id)?.mode==='Manual').map(([id])=>id);
const outsidePlan = [...found].filter(([id])=>!expected.has(id)&&!variants[id]).map(([id])=>id);
const duplicates = [...found].filter(([,files])=>files.length>1).map(([id,files])=>({id,files}));
const misplaced = [...found].flatMap(([id,entries])=>entries.filter(e=>(expected.has(id)||variants[id])&&(expected.get(id)?.module??variants[id].module)!==e.module));
const modules = Object.entries(plan).map(([module,cases])=>{
  const auto = cases.filter(c=>c.mode==='Auto');
  return {module,planned:cases.length,auto:auto.length,implemented:auto.filter(c=>found.has(c.id)).length,
    missing:auto.filter(c=>!found.has(c.id)).map(c=>c.id)};
});
const variantIds=[...found.keys()].filter(id=>variants[id]);
const summary={variants:variantIds,planned:expected.size,auto:[...expected.values()].filter(c=>c.mode==='Auto').length,
  implemented:modules.reduce((n,m)=>n+m.implemented,0),missing:missing.map(c=>c.id),supplemental,outsidePlan,duplicates,misplaced,modules,
  note:'Static ID coverage only; not execution or security verification.'};
fs.mkdirSync(path.join(root,'reports/security'),{recursive:true});
fs.writeFileSync(path.join(root,'reports/security/sync-audit.json'),JSON.stringify(summary,null,2)+'\n');
console.table(modules.map(m=>({...m,missing:m.missing.join(', ')})));
console.log(JSON.stringify({missing:summary.missing,supplemental,variants:variantIds,outsidePlan,duplicates,misplaced},null,2));
if(missing.length||outsidePlan.length||duplicates.length||misplaced.length)process.exitCode=1;
