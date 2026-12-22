import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(path.resolve(process.env.PLAYWRIGHT_HOME,'x.js'))('playwright');
const list=JSON.parse(fs.readFileSync("catalogue.json")),out=process.argv[2];
fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch();
try {
const p=await b.newPage();
await p.addScriptTag({content:fs.readFileSync('colouring.js','utf8').replaceAll('export function','function')});
const cycle=await p.evaluate(items=>Array.from({length:41},(_,i)=>daily(items,new Date(2026,11,27+i)).id),list.drawings);
assert.equal(new Set(cycle).size,40);assert.equal(cycle[0],cycle[40]);
assert(cycle.every(id=>list.drawings.some(item=>item.id===id && !item.free)));
assert.equal(new Set(list.drawings.map(p=>p.id)).size,50);
for(const [i,item] of list.drawings.entries()){
  const {data,regions,ink}=await p.evaluate(id=>{
    const k=drawingKit(id);
    return {data:k.ink.toDataURL(),regions:Object.values(k.meta.regions).filter(r=>r.area>1600).length,ink:k.meta.regions[0].area};
  },item.id);
  console.log(item.id,regions,ink);
  assert(regions>=5 && ink>10000);
  fs.writeFileSync(path.join(out,String(i).padStart(2,'0')+'-'+item.id+'.png'),Buffer.from(data.split(',')[1],'base64'));
}
}finally{await b.close()}
