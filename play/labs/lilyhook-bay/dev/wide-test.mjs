// Local-only complete collections. No real progress or purchases.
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
  const p=await browser.newPage({viewport:{width:320,height:568},userAgent:"Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/145 Mobile"})
  const errors=[]
  p.on("pageerror",e=>errors.push(e.message))
  p.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,200))})
  await p.route("**/*",r=>{
    const file=path.resolve(site,"."+new URL(r.request().url()).pathname)
    return file.startsWith(site)&&fs.existsSync(file)?r.fulfill({path:file}):r.abort()
  })
  const home="http://localhost/play/labs/lilyhook-bay/index.html"
  p.setDefaultTimeout(4500)
  p.on("pageerror",e=>console.error(e.message))
  const click=q=>p.locator(q).first().click()
  const snap=async name=>{
    await p.waitForTimeout(350)
    if(process.env.SHOTS && ["wide","large","left","galleon"].includes(name))await p.waitForTimeout(3200)
    if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"/"+name+".jpg",quality:92})
  }
  await p.goto(home+"?fresh&q=standard")
  await p.waitForFunction(()=>window.__bb?.R)
  await p.waitForTimeout(1350)
  await p.evaluate(()=>{
    const b=window.__bb,B=window.LilyhookBay,s=b.save
    const fill=w=>B.WATER_BY_ID[w].species.forEach(sp=>s.guide[sp]={n:1,best:1})
    s.day.gift=true;fill("lily")
    if(B.capacity(s,"bowl")!==8||B.tankOpen(s,"panorama",true))throw Error("first guide")
    b.openTank("bowl")
  })
  await click("#tank-switch");await click("#resize-bowl")
  assert.equal(await p.innerText("#tank-name"),"Round Bowl")
  await click("#tank-switch");await click("#resize-bowl")
  assert.equal(await p.innerText("#tank-name"),"Large Bowl")
  await p.evaluate(()=>{
    const b=window.__bb,B=window.LilyhookBay,s=b.save
    s.day.gift=true;b.setFull(true)
    for(const sp of B.SPECIES)s.guide[sp.id]={n:1,best:1}
    for(const item of B.DECOS)s.decos[item.id]=1
    for(const t of B.TANKS){
      const tank=s.tanks[t.id]
      tank.fish=Array.from({length:B.capacity(s,t.id)},(_,i)=>({sp:B.SPECIES[(i*7+4)%40].id,size:1,pers:i%4,finish:i%6,rare:i%6>=2,uid:B.nextResident(s)}))
      tank.deco=B.DECOS.slice(0,t.spots).map(x=>x.id)
    }
    const r=B.migrateSave(JSON.parse(JSON.stringify(s)))
    if(r.tanks.bowl.fish.length!==8||r.tanks.panorama.fish.length!==24)throw Error("migration")
    b.openTank("bowl")
  })
  await snap("large")
  await click("#tank-switch");assert(await p.locator("#resize-bowl").isDisabled())
  await click("[data-t=galleon]");await click("#pan-right");await snap("galleon")
  await click("#pan-turn");await snap("turned")
  assert.equal(await p.evaluate(()=>__bb.R.pan),1)
  await click("#pan-home")
  await p.mouse.move(151,400);await p.mouse.down();await p.mouse.move(151,170,{steps:8});await p.mouse.up()
  assert(await p.evaluate(()=>__bb.R.pan>.4 && __bb.save.day.taps===0))
  await click("#pan-home");await click("#pan-turn")
  await click("#tank-switch");await click("[data-t=panorama]")
  await click("#pan-left");await snap("left")
  await p.mouse.move(240,284);await p.mouse.down();await p.mouse.move(54,284,{steps:8});await p.mouse.up()
  assert(await p.evaluate(()=>__bb.R.pan>0 && __bb.save.day.taps===0))
  await click("#pan-home");await click("#pan-right");await snap("right")
  await click("#tank-feed")
  await click("#tank-fish");await click("[data-find='0']")
  assert(await p.evaluate(()=>__bb.R.pan<0))
  await p.waitForTimeout(1200);await click("#tank-decorate");await click("[data-anchor='8']");await snap("edit")
  assert(await p.evaluate(()=>{
    const m=document.querySelector("#placement").getBoundingClientRect()
    return m.left>=0 && m.right<=innerWidth && m.bottom<=document.querySelector("#tray").getBoundingClientRect().top
  }))
  await click("#cancel-edit")
  await p.setViewportSize({width:390,height:844})
  await p.evaluate(()=>{
    document.documentElement.style.setProperty("--safe-top","47px")
    document.documentElement.style.setProperty("--safe-bottom","34px")
  })
  await click("#pan-turn");await snap("pan-landscape")
  for(const selector of ["#tank-back","#pan-turn","#tank-feed","#tank-photo","#tank-switch"]){
    const rect=await p.locator(selector).boundingBox()
    assert(rect.y>=46 && rect.y+rect.height<=811,selector+" "+JSON.stringify(rect))
  }
  await click("#tank-photo")
  const download=p.waitForEvent("download")
  await click("#plain-photo");assert.equal((await download).suggestedFilename(),"lilyhook-bay.png")
  const data=fs.readFileSync(await (await download).path())
  assert(data.readUInt32BE(16)>data.readUInt32BE(20),"photo should be landscape")
  await click("#tank-back")
  assert(!await p.evaluate(()=>document.body.classList.contains('turned')))
  await p.evaluate(()=>{
    for(const side of ["top","bottom"])document.documentElement.style.removeProperty("--safe-"+side)
  })
  await p.setViewportSize({width:844,height:390})
  await p.evaluate(()=>__bb.openTank("panorama"))
  await snap("wide")
  assert(await p.evaluate(()=>__bb.R.visibleResidents<=15))
  await p.evaluate(()=>{
    const b=__bb,s=b.save
    for(const tank of ["galleon","panorama"])b.openTank(tank)
    s.tanks.galleon.fish.pop()
    s.tanks.panorama.fish[0].favourite=true
    b.openTankFish()
  })
  const uid=await p.evaluate(()=>__bb.save.tanks.panorama.fish[0].uid)
  await click('[data-move="0"][data-to="galleon"]')
  await click("[data-close]")
  assert(await p.evaluate(uid=>__bb.save.tanks.galleon.fish.some(f=>f.uid===uid&&f.favourite),uid))
  await click("#tank-switch");await click("[data-t=galleon]")
  await click("#tank-fish");await click('[data-move="11"][data-to="panorama"]');await click("[data-close]")
  await click("#tank-switch");await click("[data-t=panorama]")
  await p.evaluate(()=>__bb.setFull(false))
  assert.equal(await p.evaluate(()=>__bb.save.tank),"bowl")
  assert.equal(await p.evaluate(()=>__bb.save.tanks.panorama.fish.length),24)
  assert.deepEqual(errors,[])
  console.log("PASS bowl, resize guard, pan, rotation, locate, placement, photo, Back and lost entitlement")
} finally {await browser.close()}
