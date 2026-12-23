// Spider, TriPeaks and Golf: cards deal, fly and turn over without blocking
// play or leaving pieces behind, and the table fits the screen.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {chromium}=require('playwright')
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'}
const server=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html'
  fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})})
const flying=p=>p.evaluate(()=>document.getAnimations().filter(a=>a.effect.target.closest?.('.big-table,.spi-lift')).length)
const settled=p=>p.waitForFunction(()=>!document.getAnimations().some(a=>a.effect.target.closest?.('.big-table,.spi-lift'))&&!document.querySelector('.card-cover,.spi-lift'))
const shot=(p,name)=>process.env.SHOTS&&p.screenshot({path:`${process.env.SHOTS}/${name}.png`})
const inside=async(p,sel,height)=>{const low=await p.evaluate(s=>{scrollTo({top:0,behavior:'instant'});return Math.max(...[...document.querySelectorAll(s)].map(e=>e.getBoundingClientRect().bottom))},sel);assert(low<=height,`${sel} ends at ${low} of ${height}`)
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scroll')}

async function tapGame(p,base,g,moves,width,height){
  const board=()=>p.evaluate(s=>[...document.querySelectorAll(s+' [data-face]')].map(e=>e.dataset.face).join(),g.board)
  const count=async()=>+await p.locator(g.stock).textContent()
  await p.goto(`${base}/play/${g.slug}/?daily=2026-12-23`,{waitUntil:'domcontentloaded'})
  if(!moves)assert.equal(await flying(p),0)
  await settled(p);const start=await board(),full=await count()
  await shot(p,`${g.slug}-${width}`)
  assert.equal(await p.locator('.card-rich').count(),width>760?1:0)
  if(width>760)await inside(p,g.waste+' [data-face]',height)
  // Two quick draws both count, even mid-flight.
  await p.locator(g.stock).click();assert.equal(await flying(p)>0,moves);await p.locator(g.stock).click()
  assert.equal(await count(),full-2);await settled(p)
  await p.locator(g.undo).click();await p.locator(g.undo).click();await settled(p);assert.equal(await board(),start)
  // Play a card: it lands on the waste, and Undo sends it back.
  let draws=0;while(!await p.locator(g.board+' .playable').count()){await p.locator(g.stock).click();draws++}
  await settled(p);const before=await board(),card=p.locator(g.board+' .playable').first(),face=await card.getAttribute('data-face')
  await card.click();assert.equal(await flying(p)>0,moves);await settled(p)
  assert.equal(await p.locator(g.waste+' [data-face]').getAttribute('data-face'),face)
  assert.equal(await p.locator(`${g.board} [data-face="${face}"]`).count(),0)
  await p.locator(g.undo).click();await settled(p);assert.equal(await board(),before)
  await p.locator(g.stock).click();await p.evaluate(()=>dispatchEvent(new Event('pagehide')))
  await p.reload();await p.locator('[data-resume]').click();await settled(p);assert.equal(await count(),full-draws-1)
}

async function spider(p,base,moves,width,height){
  const state=()=>p.evaluate(()=>[...document.querySelectorAll('#spi-tableau-row .spi-card')].map(e=>[e.dataset.col,e.dataset.n,e.classList.contains('down')].join(':')).join())
  await p.goto(base+'/play/spider-solitaire/',{waitUntil:'domcontentloaded'})
  if(!moves)assert.equal(await flying(p),0)
  await settled(p);const start=await state()
  assert.equal(await p.locator('.card-rich').count(),width>760?1:0)
  await shot(p,'spider-'+width)
  // Dealing a row turns ten cards over; Undo takes them back.
  await p.locator('#spi-stock').click();assert.equal(await flying(p)>0,moves);await p.locator('#spi-stock').click()
  assert.equal(await p.locator('#spi-tableau-row .spi-pile > .spi-card').count(),74);await settled(p)
  await p.locator('#spi-undo').click();await p.locator('#spi-undo').click();await settled(p);assert.equal(await state(),start)
  // A saved game from before cards had numbers: long columns, twins, and a run one move from done.
  await p.locator('#spi-stock').click();await p.evaluate(()=>{dispatchEvent(new Event('pagehide'))
    const k=Object.keys(localStorage).find(k=>k.includes('spider')&&k.includes('save')),e=JSON.parse(localStorage[k]),c=(r,up)=>({s:0,r,up})
    const run=(from,to)=>Array.from({length:from-to+1},(_,i)=>c(from-i,true)),shut=n=>Array.from({length:n},(_,i)=>c(i%13+1,false))
    const cols=[shut(3).concat(run(12,1)),shut(5).concat(run(13,2)),shut(1).concat(c(13,true)),...Array.from({length:7},()=>shut(4).concat(c(9,true)))]
    const left=104-13-cols.flat().length;Object.assign(e.payload,{cols,stock:shut(left),completed:[0],moves:9,seconds:60,history:[]});window.name=JSON.stringify([k,JSON.stringify(e)])})
  await p.goto(base+'/play/daily/');await p.evaluate(()=>{const [k,v]=JSON.parse(window.name);localStorage[k]=v})
  await p.goto(base+'/play/spider-solitaire/');await p.locator('[data-resume]').click();await settled(p)
  await shot(p,'spider-long-'+width)
  if(width>760){await inside(p,'#spi-tableau-row .spi-card',height)
    assert(await p.evaluate(()=>[...document.querySelectorAll('.spi-pile .spi-card:not(.down):not(:last-child)')].every(c=>{const next=c.nextElementSibling.getBoundingClientRect().top;return [...c.querySelectorAll(':scope>.cf>.cf-r,:scope>.cf>.cf-s .card-suit-icon')].every(e=>e.getBoundingClientRect().bottom<=next+1)})),'rank and suit stay readable')}
  await shot(p,'spider-long-'+width)
  const saved=await state(),pile=n=>p.locator('#spi-tableau-row .spi-pile').nth(n),run=pile(0).locator('.spi-card').nth(3)
  // A refused drop glides home; nothing stays hidden.
  const box=await run.boundingBox(),wrong=await pile(5).boundingBox()
  await p.mouse.move(box.x+8,box.y+8);await p.mouse.down();await p.mouse.move(wrong.x+12,wrong.y+20,{steps:5})
  assert.equal(await p.locator('.spi-drag .spi-card').count(),12);assert.equal(await p.locator('.lifted').count(),12)
  await p.mouse.up();await settled(p);assert.equal(await p.locator('.spi-drag,.lifted').count(),0);assert.equal(await state(),saved)
  // Finishing a run sends it to its marker, and one Undo brings it back.
  await run.click({position:{x:8,y:8}});await pile(2).locator('.spi-card').last().click()
  assert.equal(await p.locator('#spi-runs').textContent(),'2/8');assert.equal(await p.locator('.spi-lift').count(),moves?1:0)
  if(moves){await p.waitForTimeout(330);await shot(p,'spider-run-'+width)}
  await settled(p);assert.equal(await p.locator('.spi-done.filled').count(),2)
  await p.locator('#spi-undo').click();await settled(p);assert.equal(await p.locator('#spi-runs').textContent(),'1/8');assert.equal(await state(),saved)
}
const games=[{slug:'tripeaks',board:'#tp-peaks',waste:'#tp-waste',stock:'#tp-draw',undo:'#tp-undo'},{slug:'golf-solitaire',board:'#gs-cols',waste:'#gs-waste',stock:'#gs-draw',undo:'#gs-undo'}]
async function run(browser,base,width,height,reducedMotion){
  for(const g of [...games,null]){
    const p=await browser.newPage({viewport:{width,height},reducedMotion}),errors=[],moves=reducedMotion!=='reduce'
    p.on('pageerror',e=>errors.push(e.message))
    await (g?tapGame(p,base,g,moves,width,height):spider(p,base,moves,width,height))
    assert.deepEqual(errors,[]);await p.close();console.log('Card look passed',g?g.slug:'spider-solitaire',width,reducedMotion)
  }
}
server.listen(0,'127.0.0.1',async()=>{const browser=await chromium.launch(),base='http://127.0.0.1:'+server.address().port
  const all=await Promise.allSettled([[1280,800,'no-preference'],[390,844,'no-preference'],[320,700,'no-preference'],[1280,800,'reduce']].map(a=>run(browser,base,...a)))
  for(const r of all)if(r.reason){console.error(r.reason);process.exitCode=1}
  await browser.close();server.close()})
