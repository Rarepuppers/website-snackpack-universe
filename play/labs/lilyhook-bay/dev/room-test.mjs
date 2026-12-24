// Keeping a catch when tanks are full: swaps, other tanks, favourites, Back and reload.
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
  p.setDefaultTimeout(15000)
  const errors=[]
  p.on("pageerror",e=>errors.push(e.message))
  await p.route("**/*",r=>{
    const file=path.resolve(site,"."+new URL(r.request().url()).pathname)
    if(file.endsWith("/app.js"))return r.fulfill({contentType:"text/javascript",body:fs.readFileSync(file,"utf8")+"\nObject.assign(window.__bb,{showResults})"})
    return file.startsWith(site)&&fs.existsSync(file)?r.fulfill({path:file}):r.abort()
  })
  await p.goto("http://localhost/play/labs/lilyhook-bay/index.html?fresh&q=low")
  await p.waitForFunction(()=>window.__bb?.R)
  const fish=(uid,sp,finish=0,favourite=false)=>({uid,sp,size:1,pers:0,finish,rare:finish>=2,...(favourite?{favourite}:{})})
  const FULL=[fish(1,"koi"),fish(2,"perch"),fish(3,"koi",3),fish(4,"perch",0,true),fish(5,"koi")]
  // Set the tanks, then show a haul of these catches.
  const haul=(caught,{full=false,bowl=FULL,zen=null}={})=>p.evaluate(({caught,full,bowl,zen})=>{
    const b=__bb,B=LilyhookBay,s=b.save
    b.toDock();b.setFull(full)
    s.tank="bowl";s.water="lily";s.spot=null;s.guide={koi:{n:1,best:1},perch:{n:1,best:1}};s.nextResident=100;s.day.gift=true
    for(const t of B.TANKS)s.tanks[t.id].fish=[]
    s.tanks.bowl.fish=bowl
    const tank=B.TANKS.find(t=>t.id==="zen")
    if(zen){for(const sp of B.WATER_BY_ID[tank.water].species.slice(0,5))s.guide[sp]={n:1,best:1};s.tanks.zen.fish=zen}
    b.cast();b.g.phase="done";b.g.pearls=0
    b.g.caught=caught.map(f=>({...b.g.fish[0],...f}))
    b.showResults()
    return s.pearls
  },{caught,full,bowl,zen})
  const click=q=>p.locator(q).first().click()
  const save=()=>p.evaluate(()=>JSON.parse(JSON.stringify(__bb.save)))
  const value=f=>p.evaluate(f=>LilyhookBay.fishValue(f),f)
  const total=async()=>Number((await p.innerText(".payout")).replace(/\D/g,""))
  const uids=(s,t="bowl")=>s.tanks[t].fish.map(f=>f.uid)
  const rare={sp:"koi",size:2,pers:1,finish:2,rare:true},plain={sp:"perch",size:0,pers:0,finish:0,rare:false}
  const keep=i=>`[data-c=keep][data-i="${i}"]`

  // Back out by button and by the phone's Back key. Nothing changes.
  await haul([rare])
  assert.match(await p.innerText(keep(0)),/make room/i)
  await click(keep(0))
  assert.equal(await p.locator("[data-space]").count(),0)
  assert.equal(await p.locator("[data-out]").count(),4,"favourite is not offered")
  assert(await p.evaluate(()=>document.querySelector("#sheet").scrollWidth<=innerWidth),"fits a small phone")
  if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"/room.png"})
  await click("#room-back");await click(keep(0));await p.keyboard.press("Escape")
  assert.match(await p.innerText(keep(0)),/make room/i)
  await click("#res-done")
  assert.deepEqual(uids(await save()),[1,2,3,4,5])

  // A plain swap pays the resident's normal value and takes its place.
  let before=await haul([rare])
  await click(keep(0));await click('[data-out="1"]')
  assert.match(await p.innerText(".where"),/Replaces/)
  if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"/swapped.png"})
  assert.equal(await total(),await value(FULL[1]))
  await click("#res-done")
  let s=await save()
  assert.deepEqual(uids(s),[1,100,3,4,5])
  assert.equal(s.tanks.bowl.fish[1].finish,2)
  assert.equal(s.pearls-before,await value(FULL[1]))

  // A valuable resident asks again. Two swaps never use the same fish.
  before=await haul([rare,plain])
  await click(keep(0));await click('[data-out="2"]')
  assert.match(await p.innerText("#sheet h2"),/Release your Unique/)
  await click("#room-back");assert.match(await p.innerText("#sheet h2"),/Make room/)
  await click('[data-out="2"]');await click("#confirm-swap")
  await click(keep(1))
  assert.equal(await p.locator("[data-out]").count(),3)
  await click('[data-out="0"]')
  assert.equal(await total(),await value(FULL[2])+await value(FULL[0]))
  await click("#res-done");s=await save()
  assert.deepEqual(uids(s),[101,2,100,4,5])
  assert.equal(s.pearls-before,await value(FULL[2])+await value(FULL[0]))

  // Changing to Release puts the resident back.
  before=await haul([rare])
  await click(keep(0));await click('[data-out="0"]');await click("[data-c=release]")
  assert.equal(await total(),await value(rare))
  await click("#res-done");s=await save()
  assert.deepEqual(uids(s),[1,2,3,4,5])
  assert.equal(s.pearls-before,await value(rare))

  // Every resident a favourite, no other tank.
  const loved=FULL.map(f=>({...f,favourite:true}))
  await haul([rare],{bowl:loved});await click(keep(0))
  assert.equal(await p.locator("[data-out]").count(),0)
  await click("#room-back");await click("#res-done")
  assert.equal((await save()).tanks.bowl.fish.length,5)

  // Another tank has one space: the first fish takes it, the second cannot.
  const size=await p.evaluate(()=>LilyhookBay.TANK_BY_ID.zen.size)
  const zen=Array.from({length:size-1},(_,i)=>fish(20+i,"perch"))
  await haul([rare,plain],{full:true,zen})
  await click(keep(0));await click("[data-space=zen]")
  assert.match(await p.innerText(".where"),/Goes to Bamboo Zen/)
  await click(keep(1));assert.equal(await p.locator("[data-space]").count(),0);await click("#room-back")
  await click("#res-done");s=await save()
  assert.equal(s.tanks.zen.fish.length,size)
  assert.deepEqual(uids(s),[1,2,3,4,5])

  // Losing access before finishing never strands a fish or a resident.
  before=await haul([rare],{full:true,zen})
  await click(keep(0));await click("[data-space=zen]")
  await p.evaluate(()=>__bb.setFull(false));await click("#res-done");s=await save()
  assert.equal(s.tanks.zen.fish.length,size-1)
  assert.equal(s.pearls-before,await value(rare))

  // The swap survives a reload.
  await haul([rare]);await click(keep(0));await click('[data-out="0"]');await click("#res-done")
  await p.goto("http://localhost/play/labs/lilyhook-bay/index.html?q=low")
  await p.waitForFunction(()=>window.__bb?.R)
  assert.deepEqual(uids(await save()),[100,2,3,4,5])
  assert.deepEqual(errors,[])
  console.log("PASS full-bowl swaps, rare confirmation, favourites, other tanks, lost access, Back and reload")
}finally{await browser.close()}
