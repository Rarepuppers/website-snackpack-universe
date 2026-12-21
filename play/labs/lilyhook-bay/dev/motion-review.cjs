// Local A/B capture only. No debugging hooks or baseline code in the game.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict")
const {execFileSync}=require("node:child_process")
const root=path.resolve(__dirname,"../../../..")
const {chromium}=require(root+"/node_modules/playwright")
const out=process.env.SHOTS
const fps=24
async function setup(browser,old){
  const p=await browser.newPage({viewport:{width:360,height:720}})
  const errors=[]
  p.on("pageerror",e=>errors.push(e.message))
  p.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,200))})
  await p.route("**/*",r=>{
    const file=path.resolve(root,"."+new URL(r.request().url()).pathname)
    if(!file.startsWith(root+"/")||!fs.existsSync(file))return r.abort()
    const name=path.basename(file)
    if(name==="app.js")return r.fulfill({contentType:"text/javascript",body:fs.readFileSync(file,"utf8")+"\nObject.assign(window.__bb,{view,prepareSchool})"})
    if(["render3d.js","fish.js"].includes(name)){
      let body=old?execFileSync("git",["show","f46abe2e:play/labs/lilyhook-bay/"+name],{cwd:root,encoding:"utf8"}):fs.readFileSync(file,"utf8")
      body=body.replace("renderer, resize, pxPerMetre","tankFish, get schoolMeshes(){return fishMeshes},get shell(){return shape},renderer, resize, pxPerMetre")
      return r.fulfill({contentType:"text/javascript",body})
    }
    return r.fulfill({path:file})
  })
  await p.addInitScript(()=>{
    let q=[],now=100000
    window.requestAnimationFrame=f=>q.push(f)
    window.tick=()=>{const a=q;q=[];now+=1000/24;for(const f of a)f(now)}
  })
  await p.goto("http://localhost/play/labs/lilyhook-bay/index.html?fresh&full&q=standard")
  await p.waitForFunction(()=>window.__bb?.R,null,{polling:50})
  await p.evaluate(old=>{
    const b=window.__bb,B=window.LilyhookBay,s=b.save,R=b.R
    Math.random=B.mulberry32(7281)
    s.settings.sound=s.settings.tips=false;s.casts=12;b.setFull(true)
    s.day.gift=true
    for(const sp of B.SPECIES)s.guide[sp.id]={n:1,best:2}
    for(const item of B.DECOS)s.decos[item.id]=1
    const canvas=document.createElement("canvas")
    canvas.width=360;canvas.height=760
    const ctx=canvas.getContext("2d")
    let worst=0,overlap=0,pairs=0,streak={},outside=0,active=0
    window.metrics=()=>({worst,overlap,pairs,outside,active})
    window.capture=(scene,i,save)=>{
      if(!i){
        Math.random=B.mulberry32(721)
        if(scene==="room"){
          s.tanks.bowl.fish=["koi","carp","goldie","minnow","perch","pike","bream","loach"].map((sp,i)=>({sp,uid:i+1,finish:i%6,rare:i%6>=2,size:i%2,pers:i%5}))
          s.tanks.bowl.deco=["lilypads","mossylog","seaglass"]
          b.openTank("bowl")
        }else{
          b.toDock();Object.assign(s.up,{line:3,hook:5,lantern:3});s.cleanup.seed=1;b.debug.seed=8;b.debug.auto=true;b.setWater("kelp","clear");b.prepareSchool()
        }
        tick();tick()
      }
      if(scene==="room"){
        if(i===96||i===342){Math.random=B.mulberry32(i);R.feed()}
        if(i===225)R.tankTap(0,0)
        tick()
        for(const [j,a] of R.tankFish.entries()){
          if(!R.shell.inside(a.pos,.01))outside++
          active++
          for(let k=0;k<j;k++){
            const c=R.tankFish[k],key=j+"-"+k
            const close=a.pos.distanceTo(c.pos)<.18*(a.len+c.len)
            pairs++
            if(close)overlap++
            streak[key]=close?(streak[key]||0)+1:0
            worst=Math.max(worst,streak[key])
          }
        }
      }else{
        if(i===165)b.cast(.86)
        tick()

      }
      if(save){
        ctx.fillStyle="#103338";ctx.fillRect(0,0,360,40)
        ctx.fillStyle="#fff4dd";ctx.font="bold 17px sans-serif";ctx.textAlign="center"
        ctx.fillText(old?"Before":"New movement",180,26)
        ctx.drawImage(R.renderer.domElement,0,40,360,720)
        return canvas.toDataURL("image/jpeg",.91).split(",")[1]
      }
    }
  },old)
  return {p,errors}
}
;(async()=>{
  const browser=await chromium.launch({args:["--use-angle=metal","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]})
  try{
    for(const old of [true,false]){
      const {p,errors}=await setup(browser,old)
      for(const scene of ["room","reel"]){
        const dir=out&&path.join(out,scene+(old?"-old":"-new"))
        if(dir)fs.mkdirSync(dir,{recursive:true})
        for(let i=0;i<20*fps;i++){
          const data=await p.evaluate(([s,i,save])=>capture(s,i,save),[scene,i,!!dir])
          if(dir)fs.writeFileSync(path.join(dir,i+".jpg"),Buffer.from(data,"base64"))
          assert.deepEqual(errors,[])
        }
        if(scene==="room"){
          const stats=await p.evaluate(()=>metrics())
          console.log(old?"before":"after",stats)
          if(!old){assert.equal(stats.outside,0);assert(stats.overlap<stats.pairs*.01)}
        }else assert.deepEqual(await p.evaluate(()=>__bb.g?.caught.map(f=>f.sp)),
          ["wrasse","moonwrasse","damsel","damsel","damsel","wrasse"])
      }
      await p.close()
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
