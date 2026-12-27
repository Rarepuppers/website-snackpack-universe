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
  const capture=async name=>{
    if(process.env.LILY_SHOTS){
      await p.waitForTimeout(400)
      await p.screenshot({path:path.join(process.env.LILY_SHOTS,name+".png")})
    }
  }
  const click=q=>p.locator(q).click({timeout:4000})
  const save=()=>p.evaluate(()=>__bb.save)
  await p.evaluate(()=>{
    const b=__bb,s=b.save,B=LilyhookBay
    b.setFull(true)
    s.pearls=100;s.day.gift=true;s.settings.sound=false
    for(const id of ["lilypads","footbridge","minnowpot","cattails","anchor"])s.decos[id]=1
    s.tanks.bowl.fish=["stickleback","dace","bass"].map((sp,i)=>({uid:B.nextResident(s),sp,size:1,finish:i,pers:i}))
    b.openTank("bowl");s.pearls=100
    b.openDecorate()
  })
  for(const [i,id] of ["lilypads","footbridge","minnowpot"].entries()){
    await click('[data-anchor="'+i+'"]')
    await click('[data-item='+id+']')
    if(i===1){
      assert.match(await p.innerText("#edit-hint"),/Pond · 2 of 3/)
      assert(await p.locator("[data-item=minnowpot].matches").count())
    }
  }
  assert.match(await p.innerText("#edit-hint"),/Harmony! Pond/)
  await capture("edit")
  await click("[data-tab=room]")
  const trayHeight=()=>p.locator("#tray").evaluate(t=>t.offsetHeight)
  const originalHeight=await trayHeight()
  await click("[data-room=tin]")
  assert.equal(await trayHeight(),originalHeight)
  await click("[data-room=chart]")
  assert(await p.isDisabled("#save-edit"))
  await capture("shop")
  assert.equal(await trayHeight(),originalHeight)
  await click("[data-tab=tank]")
  assert.match(await p.innerText("#edit-cost"),/Bait Tin, Bay Chart/)
  await capture("cost")
  await click("#undo-edit")
  assert.equal(await p.getAttribute("[data-room=chart]","aria-pressed"),"false")
  await p.keyboard.press("Escape")
  assert.equal((await save()).pearls,100)
  assert.deepEqual((await save()).furniture,{})
  assert(!(await save()).journal.memories.harmony)
  await p.evaluate(()=>{__bb.save.up.line=1;__bb.save.pearls=99;__bb.openDecorate()})
  await click("[data-tab=room]")
  for(const key of ["tin","chart"])await click("[data-room="+key+"]")
  assert(await p.isDisabled("#save-edit"))
  await click("#cancel-edit")
  await p.evaluate(()=>{__bb.save.pearls=100;__bb.openDecorate()})
  await click("[data-tab=room]")
  for(const key of ["tin","chart"])await click("[data-room="+key+"]")
  await p.evaluate(()=>{const b=document.querySelector("#save-edit");b.click();b.click()})
  assert.equal((await save()).pearls,0)
  assert.deepEqual((await save()).furniture,{tin:true,chart:true})
  await capture("new")
  await p.evaluate(()=>{
    const b=__bb,s=b.save,B=LilyhookBay
    for(const sp of B.SPECIES)s.guide[sp.id]={n:1,best:1}
    for(const t of B.TANKS){
      const home=s.tanks[t.id]
      home.display={fern:true,stand:true,lamp:true,tin:true,chart:true,mist:true}
      home.deco=["minnowpot","footbridge","lilypads","cattails","anchor","wheel","chest","cannon","bow"].slice(0,t.spots)
      home.fish=Array.from({length:B.capacity(s,t.id)},(_,i)=>({uid:B.nextResident(s),sp:B.WATER_BY_ID[t.water].species[i%10],finish:i%6,size:i%3,pers:i%3}))
    }
  })
  for(const [width,height] of [[320,568],[568,320],[768,1024]]){
    await p.setViewportSize({width,height})
    for(const id of ["bowl","galleon","zen","abyss","panorama"]){
      await p.evaluate(id=>__bb.openTank(id),id)
      await capture(id+width)
      await click("#tank-light")
      await capture(id+width+"alt")
      await click("#tank-decorate")
      await click("[data-tab=room]")
      await capture(id+width+"room")
      await click("#cancel-edit")
    }
  }
  assert.deepEqual(errors,[])
  console.log("PASS Harmony progress, mixed-tab costs, Undo, Back, gear, balances, double Buy and five furnished tanks")
}finally{await browser.close()}
