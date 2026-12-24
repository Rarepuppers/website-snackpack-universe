const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {preview}=require('../freecell-touch.cjs')
const root=path.resolve(__dirname,'../..')
const url='/play/brain-games/president/'
const key='sp.port.president.v1'
async function open(browser,width=390){
  const {page:p,errors}=await preview(browser,root,'/play/',width)
  await p.addInitScript(()=>{
    window.SP_EVENTS_DEBUG=[]
    let seed=46
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
    const delay=setTimeout
    window.setTimeout=(fn,ms,...a)=>delay(fn,ms===520?2:ms,...a)
  })
  const saved=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  const shot=name=>process.env.SHOTS&&p.screenshot({path:path.join(process.env.SHOTS,'president-'+name+'.png'),fullPage:true})
  return {p,errors,saved,shot}
}
// Play every human turn through the page's own controls.
async function finish(p,mode){
  return p.evaluate(async({key,mode})=>{
    const r=await import('../ports/president.js')
    const read=()=>JSON.parse(localStorage.getItem(key))
    const seen={swap:0,between:0}
    for(let i=0;i<6000&&!read().finished;i++){
      const {state:s,mode:m}=read()
      if(m!==mode)throw Error('Mode '+m)
      if(s.phase==='between'){seen.between++;document.getElementById('next-round').click();continue}
      if(s.phase==='swap'){
        seen.swap++
        for(let c=0;c<s.swap.k;c++)document.getElementById('hand-'+c).click()
        document.getElementById('give').click()
        if(read().state.hands.some(h=>h.length!==13))throw Error('Swap')
        continue
      }
      if(s.turn){await new Promise(done=>setTimeout(done,4));continue}
      const move=r.choose(s)
      if(move==='pass')document.getElementById('pass').click()
      else{
        // With a trick to beat, one tap picks the set. A lead is picked card by card.
        for(const c of s.trick?move.slice(0,1):move)document.getElementById('hand-'+c).click()
        const b=document.getElementById('play')
        if(b.disabled)throw Error('Play disabled '+move)
        b.click()
      }
    }
    if(!read().finished)throw Error('Unfinished')
    return seen
  },{key,mode})
}
async function round(browser,mode){
  const {p,errors,saved,shot}=await open(browser)
  await p.goto('http://localhost'+url)
  await p.waitForSelector('#new:enabled')
  if(mode!=='quick'){
    await p.click('#new')
    await p.selectOption('#mode',mode)
    await p.click('button[value=start]')
  }
  const seen=await finish(p,mode)
  const s=(await saved()).state
  assert.equal(s.points.reduce((a,b)=>a+b),mode==='quick'?6:30)
  assert.equal(seen.between,mode==='quick'?0:4)
  assert.equal(await p.evaluate(()=>SP_EVENTS_DEBUG.filter(e=>e==='/arcade/president/complete').length),1)
  await shot(mode+'-end')
  console.log(mode,await p.innerText('#status'))
  await p.reload()
  await p.getByText('Play again',{exact:true}).tap()
  assert(!(await saved()).finished)
  assert.deepEqual(errors,[])
  await p.close()
}
async function rules(browser){
  const {p,errors,saved,shot}=await open(browser)
  await p.fill('.arcade-search input','daifugo')
  await p.click('[data-slug=president]')
  await p.waitForSelector('#new:enabled')
  assert.equal(await p.locator('a[href*="/apps/"]').count(),0)
  await p.waitForSelector('#table button:enabled')
  for(const width of [1280,390,320]){
    await p.setViewportSize({width,height:844})
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    const small=await p.locator('#table button').evaluateAll(a=>Math.min(...a.map(b=>Math.min(b.offsetWidth,b.offsetHeight))))
    assert(small>=32,'Card size '+small+' at '+width)
    await shot(width)
  }
  const before=await saved()
  await p.reload()
  await p.waitForSelector('#table button:enabled')
  assert.deepEqual(await saved(),before)
  // Selecting and deselecting never changes the saved game.
  const first=p.locator('#table button:enabled').first()
  await first.tap()
  assert.equal(await first.getAttribute('aria-pressed'),'true')
  assert(await p.isEnabled('#play'))
  await first.tap()
  assert(!await p.isEnabled('#play'))
  assert.deepEqual(await saved(),before)
  await p.evaluate(async()=>{
    const r=await import('../ports/president.js')
    const c=(rank,suit='S')=>({rank,suit})
    const base=(hands,extra={})=>({mode:'daifugo',round:1,rounds:5,points:[0,0,0,0],hands,turn:0,trick:null,passed:[],out:[],flip:false,phase:'play',swap:null,...extra})
    const ok=(v,m)=>{if(!v)throw Error(m)}
    let s=base([[c(4),c(4,'H'),c(2)],[c(5),c(5,'H'),c(9)],[c(6),c(7)],[c(10),c(11)]])
    ok(!r.allowed(s,[0,2]),'Mixed ranks')
    ok(!r.allowed(s,'pass'),'Pass on a lead')
    s=r.advance(s,[0,1])
    ok(r.legal(s).length===2&&!r.allowed(s,[2]),'Size must match')
    s=r.advance(s,[0,1])
    s=r.advance(r.advance(s,'pass'),'pass')
    ok(s.turn===0,'Everyone gets a chance')
    s=r.advance(s,'pass')
    ok(s.turn===1&&!s.trick&&!s.passed.length,'Winner leads')
    // Eight ends the trick, only in Daifugo.
    const eight=[[c(8),c(3)],[c(9),c(9,'H')],[c(6),c(7)],[c(10),c(11)]]
    ok(r.advance(base(eight),[0]).turn===0,'Eight')
    ok(r.advance(base(eight,{mode:'match'}),[0]).turn===1,'Plain eight')
    // Going out on an eight passes the lead along.
    ok(r.advance(base([[c(8)],[c(9)],[c(6)],[c(10)]]),[0]).turn===1,'Out on eight')
    s=r.advance(base([[c(5),c(5,'H'),c(5,'D'),c(5,'C'),c(3)],[c(9)],[c(6)],[c(10)]]),[0,1,2,3])
    ok(s.flip&&r.value(3,true)>r.value(2,true),'Revolution')
    // A player who has gone out cannot win the lead.
    s=base([[c(13)],[c(4),c(5)],[c(6),c(7)],[c(3),c(3,'H')]],{mode:'match'})
    s=r.advance(s,[0])
    for(let i=0;i<3;i++)s=r.advance(s,'pass')
    ok(s.turn===1&&s.out[0]===0,'Lead after going out')
  })
  await p.click('.arcade-return')
  await p.waitForSelector('.arcade-search input')
  assert.equal(await p.inputValue('.arcade-search input'),'daifugo')
  assert.deepEqual(errors,[])
  await p.close()
}
chromium.launch().then(async b=>{
  try{await Promise.all([rules(b),...['quick','match','daifugo'].map(m=>round(b,m))]);console.log('President passed')}finally{await b.close()}
})
