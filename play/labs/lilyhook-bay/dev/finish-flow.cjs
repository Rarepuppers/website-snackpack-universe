// Local, intercepted lab only. Place a real spawn on the hook and step time
// deterministically. This exercises settlement, not player catch probability.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const site=path.resolve(__dirname,'../../../..')
const {chromium}=require((process.env.PLAYWRIGHT_HOME||site)+'/node_modules/playwright')
const B=require('../engine.js')
;(async()=>{
 const browser=await chromium.launch({args:['--use-angle=metal','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:390,height:844}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error'||m.text().includes('Lily Pond fallback'))errors.push(m.text().slice(0,250))})
  await p.route('**/*',r=>{
    const file=path.resolve(site,'.'+new URL(r.request().url()).pathname)
    if(!file.startsWith(site+'/')||!fs.existsSync(file))return r.abort()
    if(file.endsWith('/app.js'))return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(file,'utf8')+
      '\nObject.assign(window.__bb,{showResults,prepareSchool,reload(){save=loadWebSave();openTank("bowl")}})'})
    return r.fulfill({path:file})
  })
  await p.addInitScript(()=>{
    let now=1000,queue=[]
    window.requestAnimationFrame=f=>queue.push(f)
    window.stepFrames=n=>{for(let i=0;i<n;i++){const current=queue;queue=[];now+=1000/60;current.forEach(f=>f(now))}}
  })
  for(const quality of ['standard','low']){
    await p.goto('http://localhost/play/labs/lilyhook-bay/index.html?fresh&full&q='+quality)
    await p.waitForFunction(()=>window.__bb?.R,null,{polling:50,timeout:10000})
    await p.evaluate(()=>{
      const b=window.__bb,s=b.save,B=window.LilyhookBay
      b.setFull(false)
      s.casts=5;s.settings.tips=false;s.settings.sound=false
      const all=B.WATER_BY_ID.lily.species
      for(const id of all.slice(0,9))s.guide[id]={n:1,best:1,rare:false}
      const kept=sp=>({sp,size:0,pers:1,finish:0,rare:false,uid:B.nextResident(s)})
      s.tanks.bowl.fish=all.slice(0,5).map(kept)
      b.cast(.86)
      b.g.caught=[kept(all[8]),kept(all[9])]
      b.showResults()
      for(const i of [0,1]){
        const button=document.querySelector('[data-c=keep][data-i="'+i+'"]')
        if(button.disabled)throw Error('unlock not available in reward haul')
        button.click()
      }
      document.querySelector('#res-done').click()
      b.reload()
      const stored=b.save.tanks.bowl.fish
      if(stored.length!==7||stored[6].sp!==all[9]||B.capacity(b.save,"bowl")!==8)throw Error("lost reward haul")
    })
    await p.goto('http://localhost/play/labs/lilyhook-bay/index.html?fresh&full&q='+quality+'&again')
    await p.waitForFunction(()=>window.__bb?.R,null,{polling:50,timeout:10000})
    for(const [i,id] of Object.keys(B.BY_ID).entries()){
      const k=i%6
      await p.evaluate(({id,k})=>{
        const b=window.__bb,B=window.LilyhookBay,s=b.save,sp=B.BY_ID[id]
        b.closeSheet();b.toDock();b.setFull(true)
        Object.assign(s.up,{line:8,hook:3,lantern:3})
        s.settings.tips=false;s.settings.sound=false;s.casts=10;s.tank='bowl'
        s.tanks.bowl.fish=[]
        b.setWater(sp.water,sp.only||'clear')
        for(let seed=1;seed<1000;seed++){
          const g=B.createCast({seed,water:s.water,weather:s.weather,upgrades:s.up,power:.86})
          if(g.fish.some(f=>f.sp===id&&f.arrival==null)){b.debug.seed=seed;break}
        }
        b.prepareSchool();b.cast(.86)
        const g=b.g,f=g.fish.find(f=>f.sp===id&&f.arrival==null)
        if(!f)throw Error('missing '+id)
        f.finish=k;f.rare=k>=2;b.R.setCast(g)
        stepFrames(56)
        g.phase='reel';g.hook.x=f.x;g.hook.d=f.d;g.hook.vd=0;g.hook.vx=0
        g.hazards=[];f.ready=0;f.speed=0;stepFrames(2)
        const idx=g.caught.indexOf(f)
        if(idx<0)throw Error('missed '+id)
        b.showResults()
        const keep=document.querySelector('[data-c=keep][data-i="'+idx+'"]')
        if(!keep.closest('.card').textContent.includes(B.FINISHES[k]+' finish'))throw Error('result '+id)
        keep.click();document.querySelector('#res-done').click()
        b.reload();stepFrames(3)
        if(!b.save.tanks.bowl.fish.some(f=>f.sp===id&&f.finish===k))throw Error('reload '+id)
        b.openTankFish()
        if(!document.querySelector('#sheet').textContent.includes(B.FINISHES[k]+' finish'))throw Error('tank '+id)
        b.closeSheet();b.toDock();b.openGuide(sp.water)
        document.querySelector('[data-fish='+id+']').click()
        stepFrames(2)
        if(!document.querySelector('#sheet').textContent.includes(B.FINISHES[k]+' · 1'))throw Error('book '+id)
        b.closeSheet()
      },{id,k})
      assert.deepEqual(errors,[])
      if(i%10===9)console.log(quality,i+1,'PASS')
    }
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,850));process.exitCode=1})
