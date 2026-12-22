const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {preview}=require('../freecell-touch.cjs')

async function check(browser){
  const {page:p,errors}=await preview(browser,path.resolve(__dirname,'../..'),'/play/',360)
  await p.addInitScript(()=>{
    window.SP_EVENTS_DEBUG=[]
    let seed=46
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
    const delay=setTimeout
    window.setTimeout=(fn,ms,...args)=>delay(fn,[480,520].includes(ms)?2:ms,...args)
  })
  for(const id of ['sevens','durak','royal-game-of-ur']){
    const key='sp.port.'+id+'.v1'
    const saved=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
    await p.goto('http://localhost/play/')
    await p.fill('.arcade-search input',id.replaceAll('-',' '))
    await p.click('[data-slug="'+id+'"]')
    await p.waitForSelector('#new:enabled')
    assert.equal(await p.locator('a[href*="/apps/"]').count(),0)
    for(const width of [1280,390,320]){
      await p.setViewportSize({width,height:844})
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    }
    const available='#table button:enabled, #moves button:enabled'
    await p.locator(available).first().tap()
    await p.waitForSelector(available)
    const snapshot=await saved()
    await p.reload()
    await p.waitForSelector(available)
    assert.deepEqual(await saved(),snapshot)
    await p.evaluate(async({id,key})=>{
      const r=await import('../ports/'+id+'.js')
      const read=()=>JSON.parse(localStorage.getItem(key))
      for(let i=0;i<900&&!read().finished;i++){
        const s=read().state
        if(s.turn){await new Promise(resolve=>setTimeout(resolve,6));continue}
        const move=r.choose(s)
        const name=id==='royal-game-of-ur'?'to-'+move:typeof move==='number'?'hand-'+move:move
        const b=document.getElementById(name)
        if(!b||b.disabled)throw Error(id+' unavailable '+name)
        b.click()
      }
      if(!read().finished)throw Error('Unfinished '+id)
      if(id==='royal-game-of-ur'){
        const s=r.start('local')
        s.dice=[1,0,0,0]
        s.tracks[0][0]=7
        s.tracks[1][0]=8
        if(r.legal(s).includes(8))throw Error('Protected rosette')
        s.tracks[1][0]=9
        const bonus=r.advance(s,8)
        if(bonus.turn!==0)throw Error('Extra turn')
        bonus.dice=s.dice
        if(r.advance(bonus,9).tracks[1][0]!==0)throw Error('Capture')
        s.tracks[0].fill(14)
        s.dice=[1,1,0,0]
        if(r.legal(s).includes(15))throw Error('Overshoot')
      }else if(id==='durak'){
        const s=r.start()
        Object.assign(s,{trump:'H',lead:0,turn:1,pairs:[[{rank:9,suit:'D'}]]})
        s.hands[1]=[{rank:6,suit:'H'},{rank:1,suit:'D'},{rank:13,suit:'C'},{rank:8,suit:'D'}]
        if(r.legal(s).join()!=='0,1,take')throw Error('Trump defence')
        s.hands[0]=[{rank:9,suit:'C'},{rank:10,suit:'S'}]
        const taking=r.advance(s,'take')
        if(r.legal(taking).join()!=='0,end')throw Error('Throw in')
        if(r.advance(taking,0).lead!==0)throw Error('Lead after pickup')
      }else{
        const s=r.start()
        const [i]=r.legal(s),first=s.hands[s.turn][i]
        if(first.rank!==7||first.suit!=='D')throw Error('Opening seven')
      }
      for(let trial=0;trial<100;trial++){
        let s=r.start('cpu')
        for(let i=0;i<700&&!s.result;i++){
          s=r.advance(s,r.choose(s))
          if(id==='durak'&&s.hands.flat().length+s.stock.length+s.discard+s.pairs.flat().length!==36)throw Error('Card count')
          if(id==='sevens'&&s.hands.flat().length+Object.values(s.rows).reduce((a,[lo,hi])=>a+hi-lo+1,0)!==52)throw Error('Row count')
        }
        if(!s.result)throw Error('Stalled '+id)
      }
    },{id,key})
    assert((await saved()).finished)
    const events=await p.evaluate(()=>SP_EVENTS_DEBUG)
    assert.equal(events.filter(e=>e==='/arcade/'+id+'/complete').length,1)
    console.log(id,await p.innerText('#status'))
    await p.reload()
    await p.getByText('Play again',{exact:true}).tap()
    assert(!(await saved()).finished)
    assert(!await p.evaluate(()=>SP_EVENTS_DEBUG.some(e=>e.endsWith('/complete'))))
    if(id==='royal-game-of-ur'){
      await p.click('#new')
      await p.selectOption('#mode','local')
      await p.click('button[value=start]')
      await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).mode==='local',key)
      await p.tap('#to-roll')
      await p.locator(available).first().tap()
      assert.equal((await saved()).state.dice,null)
    }
    await p.click('.arcade-return')
    await p.waitForSelector('.arcade-search input')
    assert.equal(await p.inputValue('.arcade-search input'),id.replaceAll('-',' '))
  }
  assert.deepEqual(errors,[])
}
chromium.launch().then(async b=>{try{await check(b)}finally{await b.close()}})
