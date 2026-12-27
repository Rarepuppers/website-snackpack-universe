// Standalone game, local files only, no native accounts or stores.
import fs from "node:fs"
import path from "node:path"
import {fileURLToPath} from "node:url"
import {createRequire} from "node:module"
import assert from "node:assert/strict"
const site=fileURLToPath(new URL("../../../../",import.meta.url))
const {chromium}=createRequire(path.join(process.env.PLAYWRIGHT_HOME||site,"package.json"))("playwright")
const browser=await chromium.launch({args:["--enable-unsafe-swiftshader","--use-angle=metal","--ignore-gpu-blocklist"]})
try{
  const p=await browser.newPage({viewport:{width:320,height:568}})
  const errors=[]
  p.on("pageerror",e=>errors.push(e.message))
  p.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,200))})
  await p.route("**/*",r=>{
    const file=path.resolve(site,"."+new URL(r.request().url()).pathname)
    return file.startsWith(site)&&fs.existsSync(file)?r.fulfill({path:file}):r.abort()
  })
  const home="http://localhost/play/labs/lilyhook-bay/index.html"
  await p.goto(home+"?fresh&q=low")
  await p.waitForFunction(()=>window.__bb?.R)
  console.log(await p.evaluate(async()=>{
    const b=window.__bb,B=window.LilyhookBay,s=b.save
    b.setFull(true)
    s.up.line=1;s.pearls=500;s.settings.sound=false
    for(const d of B.DECOS)s.decos[d.id]=1
    for(const sp of B.SPECIES)s.guide[sp.id]={n:1,best:1}
    const t=s.tanks.panorama
    t.fish=Array.from({length:24},(_,i)=>({uid:B.nextResident(s),sp:B.WATER_BY_ID.kelp.species[i%10],finish:i%6,size:i%3,pers:i%3}))
    t.deco=["anchor","wheel","chest","cannon","bow","kelptuft","starfish","clams","sandcastle"]
    const frame=()=>new Promise(requestAnimationFrame),click=q=>document.querySelector(q).click()
    b.openTank("panorama")
    b.openDecorate()
    click("[data-tab=room]")
    const runs=[]
    for(let j=0;j<4;j++){
      let prev=await frame()
      const gaps=[],edits=[]
      for(let i=0;i<80;i++){
        const start=performance.now()
        click("[data-room="+(i%2?"lamp":"fern")+"]")
        edits.push(performance.now()-start)
        const now=await frame()
        gaps.push(now-prev);prev=now
      }
      const stats=a=>a.sort((a,b)=>a-b).filter((_,i)=>[39,75,79].includes(i)).map(x=>+x.toFixed(2))
      if(j)runs.push({frame:stats(gaps),edit:stats(edits),...b.R.renderer.info.memory})
    }
    return runs
  }))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
