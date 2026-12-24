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
    window.setTimeout=(fn,ms,...args)=>delay(fn,[620,680,1150].includes(ms)?2:ms,...args)
  })
  for(const id of ['briscola','fifteen-puzzle','fox-and-geese']){
    const key='sp.port.'+id+'.v1'
    const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
    await p.goto('http://localhost/play/')
    await p.fill('.arcade-search input',id.replaceAll('-',' '))
    await p.click('[data-slug="'+id+'"]')
    await p.waitForSelector('#new:enabled')
    assert.equal(await p.locator('a[href*="/apps/"]').count(),0)
    for(const width of [1280,390,320]){
      await p.setViewportSize({width,height:844})
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('#table').scrollWidth<=document.querySelector('#table').clientWidth+1))
    }
    if(id==='fifteen-puzzle'){
      const initial=await read()
      const hole=initial.state.board.indexOf(0)
      await p.keyboard.press(hole<12?'ArrowUp':'ArrowDown')
      assert.equal((await read()).state.history.length,1)
      await p.getByText('Undo',{exact:true}).tap()
      assert.deepEqual(await read(),initial)
      await p.getByText('Hint',{exact:true}).tap()
      await p.tap('.slide-tile.picked')
    }else if(id==='briscola'){
      await p.tap('#br-0')
      await p.waitForFunction(k=>{
        const s=JSON.parse(localStorage.getItem(k)).state
        return s.tricks===1&&s.pair.length<2&&s.turn===0
      },key)
    }else{
      await p.locator('.fg-point:enabled').first().tap()
      await p.locator('.fg-point.goal').first().tap()
      await p.waitForSelector('.fg-point:enabled')
    }
    const snapshot=await read()
    await p.reload()
    await p.waitForSelector('#new:enabled')
    assert.deepEqual(await read(),snapshot)
    await p.evaluate(async({id,key})=>{
      const r=await import('../ports/'+id+'.js')
      const read=()=>JSON.parse(localStorage.getItem(key))
      function click(sel){
        const b=document.querySelector(sel)
        if(!b||b.disabled)throw Error('Unavailable '+sel)
        b.click()
      }
      for(let n=0;n<1200&&!read().finished;n++){
        const s=read().state
        if(s.turn||s.pair?.length===2)await new Promise(resolve=>setTimeout(resolve,6))
        else if(id==='briscola')click('#br-'+r.choose(s))
        else if(id==='fifteen-puzzle')click('#tile-'+s.route.at(-1))
        else{
          const m=r.choose(s)
          click('#point-'+m.from)
          click('#point-'+m.to)
        }
      }
      if(!read().finished)throw Error('Stalled '+id)
      if(id==='briscola'){
        const ace={rank:1,suit:'C'}
        if(!r.beats(ace,{rank:2,suit:'D'},'D')||r.beats(ace,{rank:3,suit:'C'},'D'))throw Error('Rank order')
        for(let i=0;i<100;i++){
          let s=r.start()
          for(let j=0;j<59;j++)s=r.advance(s,r.choose(s))
          if(s.tricks!==20||s.scores[0]+s.scores[1]!==120||s.hands.flat().length||s.stock.length)throw Error('Score or deal')
        }
      }else if(id==='fifteen-puzzle'){
        for(const mode of ['easy','classic','hard'])for(let i=0;i<50;i++){
          let s=r.start(mode)
          if(new Set(s.board).size!==16||r.won(s.board))throw Error('Invalid board')
          for(const tile of [...s.solution].reverse())s=r.move(s,s.board.indexOf(tile))
          if(!r.won(s.board))throw Error('Unsolvable board')
        }
      }else{
        const s=r.start('local')
        if(r.cells.length!==33||s.flock.length!==15)throw Error('Setup')
        const jump=r.move({...s,turn:1,flock:[2,3,4,25]},24,26)
        if(jump.fox!==26||jump.flock.includes(25))throw Error('Failed capture')
        const quiet={...s,turn:1,quiet:39}
        if(!r.move(quiet,24,31).result?.includes('40 moves'))throw Error('Quiet draw')
        const after=r.move(s,21,22)
        const ids=Object.keys(after.seen)
        if(!r.move({...s,seen:{[ids[1]]:2}},21,22).result?.includes('three times'))throw Error('Repetition draw')
        for(let i=0;i<10;i++){
          let game=r.start('geese')
          for(let n=0;n<500&&!game.result;n++){
            const m=r.choose(game)
            game=r.move(game,m.from,m.to)
          }
          if(!game.result)throw Error('Stalled computer match')
        }
      }
    },{id,key})
    const events=await p.evaluate(()=>SP_EVENTS_DEBUG)
    for(const name of ['start','complete'])assert.equal(events.filter(e=>e==='/arcade/'+id+'/'+name).length,1)
    console.log(id,await p.innerText('#status'))
    await p.reload()
    await p.getByText('Play again',{exact:true}).tap()
    assert(!(await read()).finished)
    assert(!await p.evaluate(()=>SP_EVENTS_DEBUG.some(e=>e.endsWith('/complete'))))
    if(id==='fox-and-geese'){
      for(const mode of ['fox','local']){
        await p.tap('#new')
        await p.selectOption('#mode',mode)
        await p.tap('button[value=start]')
        await p.waitForFunction(({key,mode})=>JSON.parse(localStorage.getItem(key)).mode===mode,{key,mode})
        if(mode==='local'){
          await p.locator('.fg-point:enabled').first().tap()
          await p.locator('.fg-point.goal').first().tap()
        }
        await p.locator('.fg-point.goal').first().tap()
        assert((await read()).state.moves>=2)
      }
    }
    await p.click('.arcade-return')
    await p.waitForSelector('.arcade-search input')
    assert.equal(await p.inputValue('.arcade-search input'),id.replaceAll('-',' '))
  }
  assert.deepEqual(errors,[])
}
chromium.launch().then(async b=>{try{await check(b)}finally{await b.close()}})
