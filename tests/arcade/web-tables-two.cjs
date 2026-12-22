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
    window.setTimeout=(fn,ms,...args)=>delay(fn,ms===750?2:ms,...args)
  })
  for(const id of ['forty-thieves','scopa','bulls-and-cows']){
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
    if(id==='forty-thieves'){
      const before=await saved()
      await p.tap('#draw')
      await p.getByText('Undo',{exact:true}).tap()
      assert.deepEqual(await saved(),before)
      // Arrange a winnable two-deck opening. Keep all 104 cards, 10 columns
      // and the single stock pass, then use real controls for every move.
      await p.evaluate(k=>{
        const save=JSON.parse(localStorage.getItem(k))
        const cards=save.state.piles.flat()
        const ordered='CDSHCDSH'.split('').flatMap(suit=>Array.from({length:13},(_,i)=>
          cards.splice(cards.findIndex(c=>c.suit===suit&&c.rank===i+1),1)[0]))
        save.state.piles=Array.from({length:19},(_,i)=>i<10?ordered.splice(0,4).reverse():[])
        save.state.piles.push(ordered.reverse())
        localStorage.setItem(k,JSON.stringify(save))
      },key)
      await p.reload()
      await p.waitForSelector('#new:enabled')
      // Column 1 has an ace, but selecting column 2 must never play that ace.
      await p.tap('#ft-1')
      assert.equal(await p.getByText('To foundation',{exact:true}).count(),0)
      await p.tap('#ft-1')
      await p.evaluate(()=>{
        for(let i=0;i<104;i++){
          if(i>=40)document.querySelector('#draw').click()
          document.querySelector('#ft-'+(i<40?Math.floor(i/4):18)).click()
          document.querySelector('#ft-'+(10+Math.floor(i/13))).click()
        }
      })
      assert.equal((await saved()).state.history.length,168)
    }else if(id==='scopa'){
      await p.evaluate(async()=>{
        const r=await import('../ports/scopa.js')
        const c=rank=>({suit:'D',rank})
        const one={hands:[[c(7)]],turn:0,table:[c(2),c(5),c(7)]}
        if(JSON.stringify(r.options(one,0))!=='[[2]]')throw Error('Exact match must win')
        one.table.pop()
        if(JSON.stringify(r.options(one,0))!=='[[0,1]]')throw Error('Sum capture')
        if(r.prime([7,6,1,13].map((rank,i)=>({suit:'CDSH'[i],rank})))!==65)throw Error('Primiera')
        for(let match=0;match<50;match++){
          let s=r.start('match')
          for(let deal=0;deal<40;deal++){
            for(let turn=0;turn<36;turn++)s=r.advance(s,...r.choose(s))
            if(!s.result||new Set(s.taken.flat().map(c=>c.id)).size!==40)throw Error('Lost cards')
            if(s.done)break
            s=r.start('match',s)
          }
          if(!s.done)throw Error('Unfinished match')
        }
      })
      for(let turn=0;turn<18;turn++){
        await p.tap('#hand-0')
        await p.tap('#capture-0')
      }
      await p.waitForSelector('.sc-score')
      assert.equal((await saved()).state.taken.flat().length,40)
    }else{
      await p.keyboard.type('001')
      assert.equal((await saved()).state.input,'01')
      await p.keyboard.press('Backspace')
      await p.reload()
      await p.waitForSelector('#new:enabled')
      assert.equal((await saved()).state.input,'0')
      const code=(await saved()).state.secret
      const guess=code==='0123'?'0124':'0123'
      await p.keyboard.type(guess.slice(1))
      await p.keyboard.press('Enter')
      assert.deepEqual((await saved()).state.guesses,[guess])
      for(let i=1;i<9;i++){
        await p.keyboard.type(guess)
        await p.keyboard.press('Enter')
      }
      assert(await p.evaluate(()=>{
        const log=document.querySelector('.bc-log')
        return log.scrollTop>0 && log.scrollHeight-log.scrollTop<=log.clientHeight+1 &&
          document.querySelector('#guess').getBoundingClientRect().bottom<=innerHeight
      }))
      for(const digit of code)await p.tap('#digit-'+digit)
      await p.tap('#guess')
    }
    assert((await saved()).finished,id)
    const events=await p.evaluate(()=>SP_EVENTS_DEBUG)
    for(const name of ['start','complete'])assert.equal(events.filter(e=>e==='/arcade/'+id+'/'+name).length,1)
    console.log(id,await p.innerText('#status'))
    await p.reload()
    await p.getByText('Play again',{exact:true}).tap()
    assert(!(await saved()).finished)
    assert(!await p.evaluate(()=>SP_EVENTS_DEBUG.some(e=>e.endsWith('/complete'))))
    await p.click('.arcade-return')
    await p.waitForSelector('.arcade-search input')
    assert.equal(await p.inputValue('.arcade-search input'),id.replaceAll('-',' '))
  }
  assert.deepEqual(errors,[])
}
chromium.launch().then(async b=>{try{await check(b)}finally{await b.close()}})
