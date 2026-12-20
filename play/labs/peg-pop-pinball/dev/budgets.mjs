// Measure actual submissions, including shadow passes. Run from the lab folder.
import {createRequire} from 'node:module';
import path from 'node:path';
import fs from 'node:fs/promises';
const {chromium}=createRequire(path.resolve(process.env.PLAYWRIGHT_HOME || '../../..','package.json'))('playwright');
const browser=await chromium.launch({args:[process.env.PEG_METAL?'--use-angle=metal':'--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    const root=path.resolve('../../..');
    const file=path.resolve(root,'.'+url.pathname);
    if(url.hostname!=='studio.invalid'||!file.startsWith(root+'/'))return route.abort();
    if(url.pathname==='/lab')return route.fulfill({contentType:'text/html',body:'<canvas></canvas>'});
    await route.fulfill({path:file});
  });
  await page.goto('https://studio.invalid/lab');
  const results=await page.evaluate(async()=>{
    const base='/play/labs/peg-pop-pinball/';
    const {createRenderer}=await import(base+'render3d.js');
    const {preloadArt}=await import(base+'art.js');
    const {STAGES,ENCORES}=await import(base+'stages.js');
    const {createWorld,tracePath,fire,startRush,splitBall}=await import(base+'engine.js');
    const r=createRenderer(document.querySelector('canvas'));
    r.fit(390,844);
    r.useArt(await preloadArt(90000));
    const info=r.renderer.info;
    info.autoReset=false;
    const out=[];
    for(const stage of [...STAGES,...ENCORES]){
      const w=createWorld(stage,1);
      r.buildStage(w,stage);
      function measure(phase,opts){
        info.reset();
        r.render(w,1.3,opts);
        out.push({stage:stage.id,phase,calls:info.render.calls,triangles:info.render.triangles,geometries:info.memory.geometries});
      }
      measure('guide',{aim:.34,guide:tracePath(w,.34,{afterHits:5,maxTime:3.2})});
      fire(w,.34);
      measure('shot',{});
      splitBall(w,w.balls[0]);
      splitBall(w,w.balls[0]);
      measure("split",{});
      startRush(w);
      for (const p of w.pegs) p.state="lit";
      measure('rush',{});
    }
    return out;
  });
  await fs.writeFile(process.argv[2],JSON.stringify(results,null,2)+'\n');
  for(const k of ['calls','triangles','geometries'])console.log(k,results.sort((a,b)=>b[k]-a[k])[0]);
  const over=results.filter(r=>r.calls>=60||r.triangles>=80000);
  console.log('Over budget',over.length,'of',results.length);
  if(errors.length)console.error(errors.slice(0,3));
  if(over.length||errors.length)process.exitCode=1;
}finally{await browser.close()}
