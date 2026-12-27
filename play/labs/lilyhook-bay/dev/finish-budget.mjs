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
  for(const quality of ["low","standard","high"]){
    await p.goto(home+"?fresh&q="+quality)
    await p.waitForFunction(()=>window.__bb?.R)
    const scores=await p.evaluate(async()=>{
      const b=window.__bb,B=window.LilyhookBay,s=b.save
      b.setFull(true)
      for(const sp of B.SPECIES)s.guide[sp.id]={n:1,best:2}
      for(const item of B.DECOS)s.decos[item.id]=1
      const rows=[]
      // The nine heaviest decorations, because players can pick any.
      const weight=Object.fromEntries(B.DECOS.map(d=>{const g=JSON.parse(atob(window.LilyhookArt["decos_"+d.set][d.id]).slice(20).split("\0")[0].match(/^\{.*\}(?= *J|)/s)[0].replace(/\}[^}]*$/,"}"));return [d.id,g.accessors[3].count/3]}))
      const heavy=B.DECOS.map(d=>d.id).sort((a,b)=>weight[b]-weight[a])
      for(const id of ["abyss","panorama"])for(const sp of ["marigold","starsnapper","lanternfin","oarfish","grandglow","mixed"]){
        const t=B.TANKS.find(t=>t.id===id),tank=s.tanks[t.id]
        tank.deco=heavy.slice(0,t.spots)
        tank.display={fern:true,lamp:true,mist:true,stand:true,tin:true,chart:true}
        tank.fish=Array.from({length:t.size},(_,i)=>({
          sp:sp==="mixed"?B.SPECIES[(i*7)%40].id:sp,finish:sp==="mixed"?i%6:5,
          rare:sp!=="mixed"||i%6>=2,size:2,pers:i%4
        }))
        b.openTank(t.id)
        for(let j=0;j<8;j++)await new Promise(requestAnimationFrame)
        if(b.R.visibleResidents>15)throw Error("resident budget")
        rows.push([id+"-"+sp,b.R.stats().calls,b.R.stats().tris])
      }
      return rows
    })
    console.log(quality,JSON.stringify(scores))
    assert.deepEqual(errors,[])
    for(const [id,calls,tris] of scores)assert(calls>0&&calls<=60&&tris>0&&tris<=90000,id)
  }
}finally{await browser.close()}
