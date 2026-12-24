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
    window.setTimeout=(fn,ms,...args)=>delay(fn,ms===650?2:ms,...args)
  })
  for(const id of ['word-ladder','aces-up','pig']){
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
    if(id==='word-ladder'){
      const tested=await p.evaluate(async()=>{
        const r=await import('../ports/word-ladder.js')
        for(const path of r.puzzles){
          let s={steps:[path[0]],goal:path[4]}
          if(r.changes(path[0],s.goal)!==4||r.move(s,'!!!!!')!==s)throw Error('Invalid route')
          for(const word of path.slice(1))s=r.move(s,word)
          if(s.steps.length!==5||s.steps[4]!==s.goal)throw Error('Broken step')
        }
        return r.puzzles.length
      })
      assert(tested>=590)
      await p.click('#new')
      await p.selectOption('#mode','daily')
      await p.click('button[value=start]')
      await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).mode==='daily',key)
      for(let i=0;i<4;i++){
        await p.getByText('Hint',{exact:true}).tap()
        const word=(await p.innerText('#status')).match(/Try ([A-Z]{5})/)[1]
        const last=(await read()).state.steps.at(-1)
        const pos=[...word].findIndex((c,j)=>c!==last[j])
        if(i===0)await p.keyboard.type(word[pos])
        else await p.tap('#key-'+word[pos])
        if(!i){
          await p.getByText('Undo',{exact:true}).tap()
          await p.tap('#letter-'+pos)
          await p.tap('#key-'+word[pos])
        }
      }
    }else if(id==='aces-up'){
      const before=await read()
      await p.tap('#deal')
      await p.getByText('Undo',{exact:true}).tap()
      assert.deepEqual(await read(),before)
    }
    const snapshot=await read()
    await p.reload()
    await p.waitForSelector('#new:enabled')
    assert.deepEqual(await read(),snapshot)
    if(id==='word-ladder'){
      assert(snapshot.finished)
      assert.equal(snapshot.state.steps.length,5)
      await p.getByText('Play again',{exact:true}).tap()
      assert.equal((await read()).state.goal,snapshot.state.goal)
      await p.reload()
      await p.waitForSelector('#new:enabled')
    }
    await p.evaluate(async({id,key})=>{
      const r=await import('../ports/'+id+'.js')
      const read=()=>JSON.parse(localStorage.getItem(key))
      function click(selector){
        const b=document.querySelector(selector)
        if(!b||b.disabled)throw Error('Unavailable '+selector)
        b.click()
      }
      for(let n=0;n<700&&!read().finished;n++){
        const s=read().state
        if(id==='pig'){
          if(s.turn)await new Promise(resolve=>setTimeout(resolve,5))
          else click('#'+r.choose(s))
        }else if(id==='aces-up'){
          const [from,to]=r.hint(s)
          if(to!==undefined)click('#space-'+to)
          click(from==='deal'?'#deal':'#au-'+from)
        }else{
          const word=r.hint(s)
          const i=[...word].findIndex((c,j)=>c!==s.steps.at(-1)[j])
          click('#letter-'+i)
          click('#key-'+word[i])
        }
      }
      if(!read().finished)throw Error('Game stalled')
      if(id==='aces-up'){
        for(let trial=0;trial<50;trial++){
          let s=r.start()
          for(let i=0;i<110&&r.hint(s);i++)s=r.move(s,...r.hint(s))
          if(s.stock.length||r.hint(s)||s.piles.flat().filter(c=>c.rank===1).length!==4)throw Error('Missing aces or stalled')
        }
      }
      if(id==='pig'){
        const s=r.start('local')
        s.scores[0]=96
        s.bank=5
        if(r.advance(s,'hold').scores[0]!==101)throw Error('Bank past 100')
        const random=Math.random
        try{
          Math.random=()=>0
          const bust=r.advance(s,'roll')
          if(bust.bank||bust.turn!==1||bust.scores[0]!==96)throw Error('Incorrect bust')
        }finally{Math.random=random}
      }
    },{id,key})
    const events=await p.evaluate(()=>SP_EVENTS_DEBUG)
    for(const name of ['start','complete'])assert.equal(events.filter(e=>e==='/arcade/'+id+'/'+name).length,1)
    console.log(id,await p.innerText('#status'))
    await p.reload()
    await p.getByText('Play again',{exact:true}).tap()
    assert(!(await read()).finished)
    assert(!await p.evaluate(()=>SP_EVENTS_DEBUG.some(e=>e.endsWith('/complete'))))
    if(id==='pig'){
      await p.click('#new')
      await p.selectOption('#mode','local')
      await p.click('button[value=start]')
      await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).mode==='local',key)
      await p.tap('#roll')
      if((await read()).state.bank)await p.tap('#hold')
      assert.equal((await read()).state.turn,1)
    }
    await p.click('.arcade-return')
    await p.waitForSelector('.arcade-search input')
    assert.equal(await p.inputValue('.arcade-search input'),id.replaceAll('-',' '))
  }
  assert.deepEqual(errors,[])
}
chromium.launch().then(async b=>{try{await check(b)}finally{await b.close()}})
