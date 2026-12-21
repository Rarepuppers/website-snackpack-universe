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
  const click=q=>p.locator(q).click({timeout:5000})
  const read=()=>p.evaluate(()=>window.__bb.save)
  await click("#btn-tank")
  await click("#tank-switch")
  await click("[data-t=abyss]")
  assert.equal((await read()).tank,"bowl")
  await click("[data-close]")
  if(await p.locator("#sheet").isVisible())await click("[data-close]")
  await click("#tank-decorate")
  assert(await p.locator("[data-item=anchor]").isDisabled())
  await click("[data-tab=room]")
  await click("[data-room=fern]")
  assert(await p.locator("#save-edit").isDisabled())
  await click("#cancel-edit")
  await p.evaluate(()=>{
    const game=window.__bb,B=window.LilyhookBay,s=game.save
    game.setFull(true)
    s.pearls=500;s.up.line=1;s.day.gift=true;s.settings.big=true
    for(const species of B.SPECIES)s.guide[species.id]={n:1,best:2}
    for(const item of B.DECOS)s.decos[item.id]=1
    for(const t of B.TANKS){
      const species=B.WATER_BY_ID[t.water].species
      s.tanks[t.id].fish=Array.from({length:t.size},(_,i)=>({sp:species[i%10],size:i%3,pers:i%4,rare:i===1}))
    }
    game.openTank("bowl")
  })
  for(const id of ["galleon","zen","abyss","bowl"]){
    await click("#tank-switch")
    await click("[data-t="+id+"]")
    assert.equal((await read()).tank,id)
    await click("#tank-feed")
    await click("#tank-decorate")
    for(const [i,key] of ["anchor","wheel","chest"].entries()){
      await click('[data-anchor="'+i+'"]')
      await click("[data-item="+key+"]")
    }
    await click("#save-edit")
    assert(await p.evaluate(()=>__bb.R.harmony))
    await click("#tank-decorate")
    await click("[data-item=wheel]")
    await click("#undo-edit")
    await click('[data-item=""]')
    await p.keyboard.press("Escape")
    assert.deepEqual((await read()).tanks[id].deco.slice(0,3),["anchor","wheel","chest"])
    await click("#tank-decorate")
    await click("[data-item=wheel]")
    await click("[data-tab=room]")
    for(const key of ["fern","lamp","mist","stand"])await click("[data-room="+key+"]")
    await click("#save-edit")
    const save=await read()
    assert.equal(save.pearls,225)
    assert.equal(save.tanks[id].display.fern,true)
    assert.deepEqual(save.tanks[id].deco.slice(0,3),["wheel","anchor","chest"])
    await click("#tank-fish")
    await click('[data-favourite="0"]')
    assert(await p.locator('[data-rel="0"]').isDisabled())
    await click('[data-rel="1"]')
    await click("[data-close]")
    assert.equal((await read()).pearls,225)
    await click("[data-close]")
  }
  await click("#tank-light")
  await click("#tank-fish")
  const before=(await read()).tanks.bowl.fish.length
  await click('[data-rel="1"]')
  await click("#confirm-release")
  assert.equal((await read()).tanks.bowl.fish.length,before-1)
  assert((await read()).pearls>225)
  await click("[data-close]")
  await p.goto(home+"?full&q=standard")
  await p.waitForFunction(()=>window.__bb?.R)
  const saved=await read()
  assert.equal(saved.settings.evening,true)
  assert(saved.tanks.bowl.fish[0].favourite)
  assert(saved.tanks.zen.display.lamp)
  await click("#btn-tank")
  await click("#tank-fish")
  assert(await p.locator('[data-move="0"][data-to="zen"]').isDisabled())
  await click("[data-close]")
  await click("#tank-switch")
  await click("[data-t=abyss]")
  await click("#tank-decorate")
  await p.setViewportSize({width:740,height:360})
  await click('[data-anchor="6"]')
  await click('[data-item=""]')
  await p.evaluate(()=>__bb.setFull(false))
  assert.equal((await read()).tank,"bowl")
  assert.equal(await p.locator("#tray").count(),0)
  for(const id of ["plain-photo","snap"]){
    await click("#tank-photo")
    const download=p.waitForEvent("download",{timeout:6000})
    await click("#"+id)
    assert.equal((await download).suggestedFilename(),"lilyhook-bay.png")
  }
  await p.waitForTimeout(800)
  assert.deepEqual(errors,[])
  console.log("PASS aquarium unlocks, full tanks, Harmony, swaps, undo, room purchases, favourites, release, reload, rotation, access loss, both photo formats")
}finally{await browser.close()}
