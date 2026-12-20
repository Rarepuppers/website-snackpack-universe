// Exercise the adaptive resolution thresholds with synthetic timing and render each tier.
import {createRequire} from 'node:module';
import path from 'node:path';
import fs from 'node:fs/promises';
const {chromium}=createRequire(path.resolve(process.env.PLAYWRIGHT_HOME || '../../..','package.json'))('playwright');
const browser=await chromium.launch({args:[process.env.PEG_METAL?'--use-angle=metal':'--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3});
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    const root=path.resolve('../../..');
    const file=path.resolve(root,'.'+url.pathname);
    if(url.hostname!=='studio.invalid'||!file.startsWith(root+'/'))return route.abort();
    if(url.pathname==='/lab')return route.fulfill({contentType:'text/html',body:'<style>*{margin:0}canvas{width:390px;height:844px}</style><canvas></canvas>'});
    await route.fulfill({path:file});
  });
  await page.goto('https://studio.invalid/lab');
  await page.evaluate(async()=>{
    const base='/play/labs/peg-pop-pinball/';
    const {createRenderer}=await import(base+'render3d.js');
    const {preloadArt}=await import(base+'art.js');
    const {STAGES}=await import(base+'stages.js');
    const {createWorld,tracePath}=await import(base+'engine.js');
    const stage=STAGES.find(v=>v.id==='bh-10');
    const r=createRenderer(document.querySelector('canvas'));
    const w=createWorld(stage,1);
    r.fit(390,844);
    r.useArt(await preloadArt(90000));
    r.buildStage(w,stage);
    const opts={aim:.25,guide:tracePath(w,.25)};
    window.framesAt=(fps,n,expected,eligible=true)=>{
      for(let i=0;i<n;i++)r.trackFrame(1/fps,eligible);
      const dpr=r.renderer.getPixelRatio();
      if(dpr!==expected)throw Error('DPR '+dpr+' should be '+expected);
      r.render(w,.017,opts);
    };
    for(let n=0;n<80;n++)r.render(w,.017,opts);
    framesAt(120,500,2.5);
    framesAt(60,300,2.5);
    framesAt(2,1,2.5);
    framesAt(30,32,2.5);
    framesAt(30,150,2.5,false);
    framesAt(30,32,2.5);
    framesAt(2,5,2.5);
    framesAt(55,105,2.5);
    framesAt(60,200,2.5);
    framesAt(40,25,2.5);
    framesAt(60,90,2.5);
    framesAt(2,5,2.5);
  });
  const out=process.argv[2];
  await fs.mkdir(out,{recursive:true});
  for(const [label,dpr] of [['high',2.5],['medium',1.75],['light',1.35]]){
    await page.evaluate(dpr=>framesAt(40,dpr===2.5?1:dpr===1.75?51:130,dpr),dpr);
    await page.screenshot({path:path.join(out,label+'.png')});
  }
  await page.evaluate(()=>framesAt(20,200,1.35));
  if(errors.length)throw Error(errors.join('\n'));
  console.log('Pass: fast displays, interrupted windows, recorder protection, two reductions and floor.');
}finally{await browser.close()}
