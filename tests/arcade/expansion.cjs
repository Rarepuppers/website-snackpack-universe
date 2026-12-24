const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {preview}=require('../freecell-touch.cjs')
const root=path.resolve(__dirname,'../..')
require('../../play/brain-games/arcade/catalog.js')
async function run(browser){
  const {page:p,errors}=await preview(browser,root,'/play/',360)
  p.on('pageerror',e=>console.error(e))
  await p.addInitScript(()=>{
    let seed=288
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
    window.SP_EVENTS_DEBUG=[]
    const delay=setTimeout
    window.setTimeout=(fn,ms,...args)=>delay(fn,ms===700?1:ms,...args)
  })
  const games=arcadeGames.filter(g=>g.expansion)
  assert.equal(games.length,6)
  for(const {id} of games){
    await p.goto('http://localhost/play/brain-games/'+id+'/?browse=hub%3D1')
    await p.waitForSelector('#table .surface')
    if(id==='cribbage'){
      const ranks=await p.evaluate(()=>JSON.parse(localStorage.getItem('sp.port.cribbage.v1')).state.hands[0].map(c=>c.rank))
      assert.deepEqual(ranks,[...ranks].sort((a,b)=>a-b))
    }
    for(const width of [320,390,1100]){
      await p.setViewportSize({width,height:850})
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id)
      await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
      if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,id+width+'.png')})
    }
    await p.setViewportSize({width:360,height:800})
    assert.deepEqual(await p.evaluate(()=>SP_EVENTS_DEBUG),[])
    if(id==='yukon-solitaire'){
      await p.locator('.strip button.card').first().click()
      assert.deepEqual(await p.evaluate(()=>SP_EVENTS_DEBUG),[])
      // A saved position one king short of a win.
      await p.evaluate(()=>{
        const key='sp.port.yukon-solitaire.v1',save=JSON.parse(localStorage.getItem(key))
        const cards=save.state.columns.flat().map(c=>({...c,faceUp:true}))
        const homes=[...'CDSH'].map(s=>cards.filter(c=>c.suit===s).sort((a,b)=>a.rank-b.rank))
        save.state={...save.state,homes,columns:[[homes[0].pop()],[],[],[],[],[],[]],source:-1,index:-1}
        localStorage.setItem(key,JSON.stringify(save))
      })
      await p.reload()
      await p.getByRole('button',{name:'Hint',exact:true}).click()
      assert.equal(await p.locator('#part-1-0').getAttribute('aria-pressed'),'true')
      assert.deepEqual(await p.evaluate(()=>SP_EVENTS_DEBUG),[])
      // A second tap sends the king home.
      await p.click('#part-1-0')
    }else await p.evaluate(async id=>{
      const engine=await import('/play/brain-games/ports/'+id+'.js')
      const q=s=>document.querySelector(s)
      for(let i=0;i<1800;i++){
        if(SP_EVENTS_DEBUG.some(e=>e.endsWith('/complete')))return
        const s=JSON.parse(localStorage.getItem('sp.port.'+id+'.v1')).state
        const view=engine.view(s,()=>{})
        if(view.cpu){await new Promise(resolve=>setTimeout(resolve,5));continue}
        let next=q('#moves button:enabled')
        if(id==='farkle'){
          const bank=[...document.querySelectorAll('#moves button:enabled')].find(b=>b.textContent.startsWith('Bank'))
          if(bank)next=bank
          if(!next){
            const {subsets}=await import('/play/brain-games/ports/scene.js')
            const scoring=subsets(s.dice.map((_,i)=>i)).find(a=>engine.points(a.map(i=>s.dice[i])))
            const die=scoring.find(n=>!s.selected.includes(n))
            next=q('#part-'+(1+Math.floor(die/3))+'-'+die%3)
          }
        }
        if(id==='chinese-checkers'){
          const {from,to}=engine.choose(s)
          const at=n=>document.querySelectorAll('.part')[n]
          at(from).click()
          next=at(to)
        }
        if(!next)next=q('#table button:not(.selected)')
        if(!next)throw Error(id+' stuck '+q('#status').textContent)
        next.click()
      }
      throw Error(id+' did not finish')
    },id)
    assert.deepEqual(await p.evaluate(()=>SP_EVENTS_DEBUG),['/arcade/'+id+'/start','/arcade/'+id+'/complete'],id)
    const results=()=>p.locator('#status .results').allTextContents()
    const expected={'yukon-solitaire':/^Deals solved: 1 · Fewest moves: 1$/,cribbage:/^Won [01] of 1$/}[id]
    const shown=await results()
    if(expected)assert.match(shown[0],expected)
    else assert.deepEqual(shown,[])
    await p.reload()
    await p.getByText('Play again',{exact:true}).waitFor()
    // Reopening a finished game must not count it again.
    assert.deepEqual(await results(),shown)
    await p.getByText('Play again',{exact:true}).click()
    assert.deepEqual(await p.evaluate(()=>SP_EVENTS_DEBUG),[])
    assert.deepEqual(errors,[])
    console.log(id,'finished, restored, replayed')
  }
}
chromium.launch().then(async browser=>{try{await run(browser)}finally{await browser.close()}})
