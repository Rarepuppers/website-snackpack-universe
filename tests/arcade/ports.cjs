const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {preview}=require('../freecell-touch.cjs')
const root=path.resolve(__dirname,'../..')
const games=['speed','ludo','euchre','battleships','bubble-shooter']
async function run(browser){
  const {page:p,errors}=await preview(browser,root,'/play/',360)
  p.on('pageerror',e=>console.error(e))
  p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,120))})
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.addInitScript(()=>{
    let seed=8711
    Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
    window.SP_EVENTS_DEBUG=[]
    // Keep game clocks real, fast-forward computer thinking time only.
    const delay=window.setTimeout.bind(window)
    if(!location.pathname.includes('/speed/'))window.setTimeout=(fn,ms,...args)=>delay(fn,Math.min(4,ms),...args)
  })
  const start=async mode=>{
    await p.click('#new')
    await p.selectOption('#mode',mode)
    await p.evaluate(()=>{document.querySelector('dialog').addEventListener('close',()=>document.body.dataset.ready='1',{once:true})})
    await p.click('button[value=start]')
    await p.waitForFunction(()=>document.body.dataset.ready==='1')
    await p.evaluate(()=>delete document.body.dataset.ready)
  }
  const go=async id=>{
    await p.goto('http://localhost/play/brain-games/'+id+'/')
    await p.waitForSelector('#table > *')
  }
  for(const id of games){
    await go(id)
    assert.equal(await p.locator('.arcade-return').innerText(),'‹ All games')
    for(const width of [320,390,1100]){
      await p.setViewportSize({width,height:844})
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+width)
      await p.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())))
      if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,id+width+'.png')})
    }
    assert.deepEqual(await p.evaluate(()=>SP_EVENTS_DEBUG),[])
  }
  assert.deepEqual(errors,[])
  console.log('All five pages and images passed at 320, 390 and 1100')
  await p.setViewportSize({width:360,height:780})
  for(const id of games){
    await go(id)
    if(id==='ludo')await start('2p')
    if(id==='speed')await start('practice')
    const result=await p.evaluate(async id=>{
      const key='sp.port.'+id+'.v1'
      const get=()=>JSON.parse(localStorage.getItem(key))
      const q=s=>document.querySelector(s)
      const tick=()=>new Promise(resolve=>setTimeout(resolve,5))
      let passes=0
      if(id==='speed'){
        q('#moves button').click()
        for(let i=0;i<30&&!get().finished;i++){
          q('button[data-card]').click()
          q('button[data-pile]').click()
        }
      }
      if(id==='euchre'||id==='ludo'){
        for(let i=0;i<4000&&!get().finished;i++){
          const b=q('#moves button:enabled')||q('.hand button:enabled')
          if(b){
            if(b.textContent.startsWith('Pass to'))passes++
            b.click()
          }else await tick()
        }
        if(id==='ludo'&&!passes)throw Error('No handoff')
      }
      if(id==='battleships'){
        const {EASY}=await import('/play/brain-games/ports/puzzles.js')
        const {validateBattleships}=await import('/play/brain-games/ports/battleships.js')
        const p=EASY[0], marks={}, counts=p.cols.slice()
        function solve(r){
          if(r===p.n)return validateBattleships(p,marks).solved
          for(let mask=0;mask<1<<p.n;mask++){
            const cells=p.cols.map((_,c)=>c).filter(c=>mask&(1<<c))
            if(cells.length!==p.rows[r]||cells.some(c=>!counts[c]))continue
            for(const c of cells){counts[c]--;marks[r*p.n+c]='ship'}
            if(!validateBattleships(p,marks).invalidShipCells.size&&solve(r+1))return true
            for(const c of cells){counts[c]++;delete marks[r*p.n+c]}
          }
        }
        if(!solve(0))throw Error('no solution')
        for(const i of Object.keys(marks))q('#cell-'+i).click()
      }
      if(id==='bubble-shooter'){
        for(let i=0;i<200&&!get().finished;i++){
          q('.bubbles').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))
          await tick()
        }
      }
      return {finished:get().finished,events:SP_EVENTS_DEBUG,status:q('#status').textContent}
    },id)
    console.log(id,result.status)
    assert(result.finished,id)
    assert.deepEqual(result.events,['/arcade/'+id+'/start','/arcade/'+id+'/complete'])
    await p.reload()
    await p.getByText('Play again',{exact:true}).click()
    assert.deepEqual(await p.evaluate(()=>SP_EVENTS_DEBUG),[])
    assert.deepEqual(errors,[])
  }
  await go('euchre')
  assert(await p.evaluate(async()=>{
    const E=await import('/play/brain-games/ports/euchre.js')
    const left={s:1,r:11}
    return E.effectiveSuit(left,3)===3 && E.legalMoves({hands:[[left,{s:1,r:9}]],trick:[{c:{s:3,r:10}}],trumpSuit:3},0).length===1
  }))
  await go('battleships')
  await start('hard')
  await p.waitForSelector('#cell-63')
  await p.click('#cell-0')
  await p.keyboard.press('ArrowRight')
  assert.equal(await p.evaluate(()=>document.activeElement.id),'cell-1')
  await p.getByText('Undo',{exact:true}).click()
  assert.equal(await p.locator('.sea .ship').count(),0)
  await go('speed')
  await start('standard')
  await p.getByText('Start race',{exact:true}).click()
  await p.getByText('Pause',{exact:true}).click()
  await p.reload()
  await p.getByText('Resume',{exact:true}).click()
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('sp.port.speed.v1')).state.elapsed>=1300)
  await go('bubble-shooter')
  const field=await p.locator('.bubbles').boundingBox()
  await p.touchscreen.tap(field.x+field.width*.18,field.y+field.height*.6)
  await p.waitForFunction(()=>document.querySelector('#stats').textContent.includes('Shots · 1'))
  await p.reload()
  await p.waitForSelector('.bubbles')
  assert.match(await p.innerText('#stats'),/Shots · 1/)
  // A final pair straddling the centre line clears with one straight shot.
  await p.evaluate(()=>{
    const key='sp.port.bubble-shooter.v1'
    const saved=JSON.parse(localStorage.getItem(key))
    saved.state.grid.fill(-1)
    saved.state.grid[3]=saved.state.grid[4]=saved.state.current
    saved.state.score=0
    localStorage.setItem(key,JSON.stringify(saved))
  })
  await p.reload()
  await p.getByText('Shoot',{exact:true}).click()
  await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('Board cleared'))
  assert.match(await p.innerText('#status'),/30 points/)
  assert.deepEqual(await p.evaluate(()=>SP_EVENTS_DEBUG.map(e=>e.split('/').at(-1))),['replay-start','start','complete','repeat'])
  await p.evaluate(()=>localStorage.setItem('sp.analytics.off','1'))
  await go('ludo')
  await p.click('#moves button')
  assert.deepEqual(await p.evaluate(()=>SP_EVENTS_DEBUG),[])
  assert.deepEqual(errors,[])
}
chromium.launch().then(async browser=>{try{await run(browser)}finally{await browser.close()}})
