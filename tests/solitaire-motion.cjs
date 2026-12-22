// Solitaire's dealing, drawing, dragging and undo: the movement must never
// block play, leave pieces behind, or run for people who ask for less motion.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {chromium}=require('playwright')
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'}
const server=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html'
  fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':types[path.extname(f)]||'application/octet-stream'});r.end(d)})})
const flying=p=>p.evaluate(()=>document.getAnimations().filter(a=>a.effect.target.closest('#sol-table')).length)
const settled=p=>p.waitForFunction(()=>!document.getAnimations().some(a=>a.effect.target.closest('#sol-table'))&&!document.querySelector('.is-covered,.card-cover'))
const state=p=>p.evaluate(()=>[...document.querySelectorAll('#sol-table [data-face]')].map(e=>e.dataset.face+'@'+e.dataset.pi).join())
async function run(browser,base,width,height,reducedMotion){
  const p=await browser.newPage({viewport:{width,height},reducedMotion}),errors=[],moves=reducedMotion!=='reduce'
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(base+'/play/solitaire/?deal=2167',{waitUntil:'domcontentloaded'})
  if(!moves)assert.equal(await flying(p),0)
  await settled(p)
  const start=await state(p)
  // Two quick taps on the stock draw two cards, even mid-flight.
  const stock=await p.locator('#sol-stock').boundingBox(),x=stock.x+stock.width/2,y=stock.y+stock.height/2
  await p.mouse.click(x,y);const running=await flying(p);assert.equal(running>0,moves)
  await p.mouse.click(x,y);await settled(p)
  assert.equal(await p.locator('#sol-moves').textContent(),'0')
  assert.equal(await p.locator('#sol-waste .sol-card').count(),1)
  await p.locator('#sol-undo').click();await p.locator('#sol-undo').click();await settled(p)
  assert.equal(await state(p),start);assert.equal(await p.locator('#sol-waste .sol-card').count(),0)
  // A refused drop returns; an allowed one lands. Nothing stays hidden.
  const card=p.locator('#sol-tableau-row .sol-pile').first().locator('.sol-card'),box=await card.boundingBox()
  await p.mouse.move(box.x+10,box.y+10);await p.mouse.down();await p.mouse.move(box.x+30,box.y+box.height,{steps:4})
  assert.equal(await p.locator('.sol-drag').count(),1);await p.mouse.up();await settled(p)
  assert.equal(await p.locator('.lifted,.sol-drag').count(),0);assert.equal(await state(p),start)
  await card.dragTo(p.locator('#sol-tableau-row .sol-pile').nth(4).locator('.sol-card').last());await settled(p)
  assert.equal(await p.locator('#sol-moves').textContent(),'1');const played=await state(p)
  // Run the stock out, recycle it, then come back to the game.
  for(let i=0;i<24;i++)await p.locator('#sol-stock .sol-card').dispatchEvent('click')
  await p.locator('#sol-stock .recycle').click();await settled(p)
  assert.equal(await state(p),played)
  await p.evaluate(()=>dispatchEvent(new Event('pagehide')));await p.goto(base+'/play/solitaire/')
  await settled(p);await p.locator('[data-resume]').click();await settled(p);assert.equal(await state(p),played)
  // The longest possible column stays on screen.
  await p.evaluate(()=>{const k=Object.keys(localStorage).find(k=>k.includes('solitaire')&&k.includes('save')),e=JSON.parse(localStorage[k]),all=[]
    for(let s=0;s<4;s++)for(let r=1;r<=13;r++)all.push({s,r,up:false})
    const take=(s,r,up)=>Object.assign(all.splice(all.findIndex(c=>c.s===s&&c.r===r),1)[0],{up})
    const run=Array.from({length:12},(_,i)=>take(i%2,13-i,true)),shut=Array.from({length:6},()=>Object.assign(all.shift(),{up:false}))
    Object.assign(e.payload,{tableau:[[],[],[],[],[],[],shut.concat(run)],stock:all,waste:[],foundations:[[],[],[],[]],moves:9,history:[]});window.__save=[k,JSON.stringify(e)]})
  const save=await p.evaluate(()=>window.__save);await p.goto(base+'/play/daily/');await p.evaluate(([k,v])=>localStorage.setItem(k,v),save)
  await p.goto(base+'/play/solitaire/');await p.locator('[data-resume]').click();await settled(p);await p.evaluate(()=>scrollTo(0,0))
  const last=await p.locator('#sol-tableau-row .sol-pile').last().locator('.sol-card').last().boundingBox()
  assert(last.y+last.height<=height,`column ends at ${last.y+last.height} of ${height}`)
  if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/long-${width}.png`})
  assert.deepEqual(errors,[]);await p.close();console.log('Solitaire motion passed',width,reducedMotion)
}
server.listen(0,'127.0.0.1',async()=>{const browser=await chromium.launch(),base='http://127.0.0.1:'+server.address().port
  try{await Promise.all([[1280,800,'no-preference'],[390,844,'no-preference'],[1280,800,'reduce']].map(a=>run(browser,base,...a)))}
  catch(e){console.error(e);process.exitCode=1}
  finally{await browser.close();server.close()}})
