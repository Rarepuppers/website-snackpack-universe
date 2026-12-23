// Hearts and Spades: hands deal in, cards fly to the trick and on to its
// winner, and none of it blocks play, loses a card or leaves one behind.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {chromium}=require('playwright')
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'}
const server=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html'
  fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})})
const flying=p=>p.evaluate(()=>document.getAnimations().filter(a=>a.effect.target.closest?.('.trick-table,.trick-lift')).length)
const settled=p=>p.waitForFunction(()=>!document.getAnimations().some(a=>a.effect.target.closest?.('.trick-table,.trick-lift'))&&!document.querySelector('.card-cover,.trick-lift'))
const faces=(p,sel)=>p.evaluate(s=>[...document.querySelectorAll(s+' > [data-face]')].map(e=>e.dataset.face),sel)
const shot=(p,name)=>process.env.SHOTS&&p.screenshot({path:`${process.env.SHOTS}/${name}.png`})
// Everything on the table is on screen, inside the table and big enough to tap.
async function fits(p,width,height,what){
  const bad=await p.evaluate(()=>{scrollTo({top:0,behavior:'instant'});const t=document.querySelector('.trick-table').getBoundingClientRect(),out=[]
    for(const e of document.querySelectorAll('.trick-table :is(.tc-card,.btn-game,.tc-name,.tc-fan i,.tc-roundtable)')){const r=e.getBoundingClientRect()
      if(r.left<t.left-1||r.right>t.right+1||r.bottom>t.bottom+1)out.push([e.className,e.textContent,Math.round(r.left),Math.round(r.right)])}
    for(const e of document.querySelectorAll('.trick-table :is(button):not(:disabled)')){const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
      if(r.bottom<innerHeight&&hit&&!e.contains(hit))out.push(['covered',e.textContent,hit.className])}
    if(document.documentElement.scrollWidth>innerWidth)out.push('sideways scroll')
    return out})
  assert.deepEqual(bad,[],what)
  if(width>760){const low=await p.locator('.trick-table').evaluate(e=>e.getBoundingClientRect().bottom);assert(low<=height,`${what}: table ends at ${low} of ${height}`)}
}
async function play(browser,base,slug,width,height,reducedMotion){
  const x=slug==='hearts'?'hc':'sp',moves=!reducedMotion,name=`${slug}-${width}`,errors=[]
  const context=await browser.newContext({viewport:{width,height},reducedMotion:reducedMotion?'reduce':'no-preference',hasTouch:width<500})
  const p=await context.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message))
  const hand=()=>faces(p,`#${x}-hand`),trick=()=>faces(p,`#${x}-trick`),mine=p.locator(`#${x}-hand button:enabled`)
  await p.goto(`${base}/play/${slug}/?daily=2026-12-23`,{waitUntil:'domcontentloaded'})
  if(!moves)assert.equal(await flying(p),0)
  await settled(p);const dealt=await hand();assert.equal(dealt.length,13)
  assert.equal(await p.locator('.tc-fan i').count(),39)
  assert.equal(await p.locator('.card-rich').count(),width>760?1:0)
  await fits(p,width,height,name+' start');await shot(p,name+'-start')
  if(x==='hc'){
    for(const i of [2,5,9])await p.locator('#hc-hand button').nth(i).click()
    await fits(p,width,height,name+' picked')
    const sent=[2,5,9].map(i=>dealt[i])
    await p.locator('#hc-pass').click();assert.equal(await p.locator('.trick-lift').count(),moves?1:0)
    const now=await hand();assert(sent.every(f=>!now.includes(f)),'passed cards are gone')
    assert.equal(now.filter(f=>!dealt.includes(f)).length,3);assert.equal(await p.locator('.is-new').count(),3)
  }else await p.locator('.tc-bids .btn-game--primary').click()
  // Your card leaves the hand at once and arrives in the trick.
  await mine.first().waitFor();const face=await mine.first().getAttribute('data-face');await mine.first().click()
  if(moves)assert(await flying(p)>0,'the card flies');else assert.equal(await flying(p),0)
  assert(!(await hand()).includes(face));assert((await trick()).includes(face))
  await p.waitForFunction(s=>document.querySelectorAll(s).length===4,`#${x}-trick > .tc-card`);await p.waitForTimeout(450)
  await fits(p,width,height,name+' trick');await shot(p,name+'-trick')
  // Then all four go to the winner, whose turn it is.
  if(moves){await p.locator('.trick-lift .tc-card').first().waitFor({state:'attached'});assert.equal(await p.locator('.trick-lift .tc-card').count(),4)}
  else await p.waitForFunction(s=>document.querySelectorAll(s).length<4,`#${x}-trick > .tc-card`)
  await mine.first().waitFor();await settled(p)
  // A saved game deals the same cards back in.
  const held=await hand(),table=await trick();await p.evaluate(()=>dispatchEvent(new Event('pagehide')))
  await p.reload();await p.locator('[data-resume]').click();await settled(p)
  assert.deepEqual(await hand(),held);assert.deepEqual(await trick(),table)
  // Turning the screen swaps the faces and keeps the cards.
  if(width===1280){await p.setViewportSize({width:390,height:844});await p.waitForFunction(()=>!document.querySelector('.card-rich'));assert.equal(await p.locator('.trick-table .cf').count(),0)
    assert.deepEqual(await hand(),held);await p.setViewportSize({width,height});await p.waitForFunction(()=>document.querySelector('.card-rich'));assert.equal(await p.locator('.trick-table .tc-card:not(:has(.cf))').count(),0)}
  assert.deepEqual(errors,[]);await context.close();console.log('Trick table passed',name,height,reducedMotion?'still':'')
}
// Two whole rounds as fast as the page allows: every card is played once.
async function rounds(browser,base,slug,width,height){
  const x=slug==='hearts'?'hc':'sp',name=`${slug}-${width}-round`,errors=[],context=await browser.newContext({viewport:{width,height}}),p=await context.newPage();p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{const t=window.setTimeout;window.setTimeout=(f,d,...a)=>t(f,Math.min(d||0,20),...a)})
  await p.goto(`${base}/play/${slug}/`)
  for(let round=1;round<=2;round++){
    const end=Date.now()+30000,seen=new Set
    while(!await p.locator(`#${x}-next`).count()){
      assert(Date.now()<end,'round finishes')
      const [phase,faces]=await p.evaluate(x=>{const all=[...document.querySelectorAll(`#${x}-hand > .tc-card,#${x}-trick > .tc-card`)].map(e=>e.dataset.face)
        const n=document.querySelectorAll(`#${x}-hand > .tc-card`).length,q=s=>document.querySelector(s)
        const go=q('#hc-pass:enabled')||q('.tc-bids .btn-game--primary')||(q('#hc-pass')&&q(`#${x}-hand button[aria-pressed=false]`))||q(`#${x}-hand button:enabled`)
        if(go)go.click()
        return [n,all]},x)
      assert.equal(new Set(faces).size,faces.length,'no card twice');faces.forEach(f=>seen.add(f));assert(phase<=13)
      await p.waitForTimeout(5)
    }
    assert(seen.size>=13);await settled(p)
    assert.equal(await p.locator('.trick-table .tc-card,.tc-fan i').count(),0,'the table is clear')
    await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await fits(p,width,height,name);await shot(p,name)
    await p.locator(`#${x}-next`).click();await settled(p);assert.equal(await p.locator(`#${x}-hand > .tc-card`).count(),13)
  }
  assert.deepEqual(errors,[]);await context.close();console.log('Trick table passed',name)
}
server.listen(0,async()=>{const base='http://127.0.0.1:'+server.address().port,browser=await chromium.launch()
  try{for(const slug of ['hearts','spades']){
    await Promise.all([[1280,800],[768,1024],[390,844],[320,700],[1280,720,true]].map(a=>play(browser,base,slug,...a)).concat([[1280,800],[320,700]].map(a=>rounds(browser,base,slug,...a))))}}
  catch(e){console.error(e);process.exitCode=1}
  await browser.close();server.close()})
