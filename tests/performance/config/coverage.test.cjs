const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const groups=['base','exam','ui','mixed'].map(x=>require('../../../config/performance/'+x+'-cases.cjs'));
const root=path.resolve(__dirname,'../../..');
test('every workbook performance case is registered exactly once',()=>{
 const ids=groups.flatMap(Object.keys);
 const expected=Array.from([7,7,4,5,5],(n,i)=>Array.from({length:n},(_,j)=>'PT-PERF00'+(i+1)+'-'+String(j+1).padStart(2,'0'))).flat();
 assert.equal(ids.length,28);assert.equal(new Set(ids).size,28);assert.deepEqual(ids.sort(),expected.sort());
});
test('registered runner entry points and workload scripts exist',()=>{
 for(const cfg of Object.values({...groups[0],...groups[3]}))assert.ok(fs.existsSync(path.join(root,'tests/performance/k6/load',cfg.file)),cfg.file);
 for(const p of ['exam-run.ts','ui-run.ts','mixed-file-run.ts'])assert.ok(fs.existsSync(path.join(root,'scripts/performance',p)),p);
 for(const p of ['exam-workload.js','join-workload.js','monitor-workload.js','import-workload.js'])assert.ok(fs.existsSync(path.join(root,'tests/performance/k6/load',p)),p);
});
