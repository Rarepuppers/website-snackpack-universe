// Plays every website-only game that uses kit-view.js, plus Escoba and Russian
// Solitaire, through the page's own buttons. Add game ids to run only those.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {preview}=require('../freecell-touch.cjs')
const root=path.resolve(__dirname,'../..')
const only=process.argv.slice(2)
const games=require('../../scripts/more-games.cjs').filter(g=>!only.length||only.includes(g.id))
const homes={dominoes:'dominoes','crazy-eights':'crazy-eights'}
async function check(browser,g){
  const {page:p,errors}=await preview(browser,root,'/play/',390)
  await p.addInitScript(()=>{
    window.SP_EVENTS_DEBUG=[]
    // Board rivals think for a set time. A faster clock keeps the run short.
    const clock=performance.now.bind(performance)
    if(/xiangqi|hnefatafl|surakarta|bagh-chal|hus/.test(location.pathname))performance.now=()=>clock()*12
    let seed=Number(localStorage.getItem('test.seed')||46)
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
    const delay=setTimeout
    // Go thinks for seconds a move. A shorter search still goes through the worker.
    const post=Worker.prototype.postMessage
    Worker.prototype.postMessage=function(d){window.workerUsed=true;return post.call(this,d?.tries?{...d,tries:100}:d)}
    window.setTimeout=(fn,ms,...a)=>delay(fn,ms>=100&&ms<=2000?2:ms,...a)
  })
  const key='sp.port.'+g.id+'.v1'
  const saved=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  const shot=name=>process.env.SHOTS&&p.screenshot({path:path.join(process.env.SHOTS,g.id+'-'+name+'.png'),fullPage:true})
  const ready=()=>p.waitForSelector('#new:enabled')
  const own='/play/brain-games/'+g.id+'/'
  if(g.of){
    // Modes are reached from the game they belong to.
    await p.goto('http://localhost/play/brain-games/'+(homes[g.of]||g.of)+'/')
    await p.click('.ways a[href="../'+g.id+'/"]')
  }else{
    await p.fill('.arcade-search input',g.name)
    await p.click('[data-slug="'+g.id+'"]')
  }
  await ready()
  assert.equal(await p.locator('a[href*="/apps/"]').count(),0)
  for(const width of [1280,390,320]){
    await p.setViewportSize({width,height:844})
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),g.id+' too wide at '+width)
    const small=await p.locator('#table button:enabled').evaluateAll(a=>Math.min(99,...a.map(b=>Math.min(b.offsetWidth,b.offsetHeight))))
    assert(small>=(g.small||32),g.id+' button '+small+' at '+width)
    await shot(width)
  }
  await p.setViewportSize({width:390,height:844})
  for(const mode of Object.keys(g.modes)){
    await p.goto('http://localhost'+own)
    await ready()
    await p.click('#new')
    await p.selectOption('#mode',mode)
    await p.click('button[value=start]')
    await p.waitForFunction(([k,m])=>{const s=JSON.parse(localStorage.getItem(k));return s?.mode===m&&!s.finished},[key,mode])
    const play=limit=>p.evaluate(async({id,key,limit,layout})=>{
      const r=await import('../ports/'+id+'.js')
      const read=()=>JSON.parse(localStorage.getItem(key))
      const q=x=>document.getElementById(x)
      const click=x=>{const b=q(x);if(!b||b.disabled)throw Error('Cannot press '+x+' '+JSON.stringify(read().state).slice(0,1200));b.click()}
      const until=Date.now()+45000
      for(let i=0;i<limit&&!read().finished;i++){
        if(Date.now()>until)throw Error('Too slow')
        const {state:s,mode}=read()
        const auto=layout==='scopa'?s.turn>0&&!s.result:r.auto?r.auto(s):s.turn>0&&mode!=='local'&&s.phase!=='between'
        if(auto){i--;await new Promise(done=>setTimeout(done,3));continue}
        if(layout==='scopa'){
          if(s.result){document.querySelector('#moves button').click();continue}
          const [at,pick]=r.choose(s)
          click('hand-'+at)
          click('capture-'+r.options(s,at).findIndex(o=>String(o)===String(pick)))
          continue
        }
        const move=await (r.think&&r.choose===undefined?r.think(s):r.choose(s)),text=JSON.stringify(move)
        const b=[...document.querySelectorAll('[data-move]')].find(x=>x.dataset.move===text&&!x.disabled)
        if(b)b.click()
        else{
          const list=r.clicks?.(s,move)
          if(list)for(const x of list)click(x)
          else{
            // Pick the piece first, then the move it offers.
            const first=[...document.querySelectorAll('#table button:enabled')].find(x=>x.id===(Array.isArray(move)?'tile-'+move[0]:''))
            first?.click()
            const next=[...document.querySelectorAll('[data-move]')].find(x=>x.dataset.move===text&&!x.disabled)
            if(!next)throw Error('No button for '+text)
            next.click()
          }
        }
        if(JSON.stringify(read().state)===JSON.stringify(s))throw Error('Nothing happened for '+text)
      }
      return read().finished
    },{id:g.id,key,limit,layout:g.layout})
    if(g.id==='spit'){
      // A live race: tap glowing cards until the round is won.
      const done=await p.evaluate(async key=>{
        const read=()=>JSON.parse(localStorage.getItem(key)),q=x=>document.querySelector(x),until=performance.now()+45000
        while(!read().finished&&performance.now()<until){
          (q('#run')||q('#next')||q('.sp-centre button')||q('.sp-row button.playable'))?.click()
          await new Promise(done=>setTimeout(done,15))
        }
        return read().finished
      },key)
      assert(done,'Spit did not finish')
      assert.equal(await p.evaluate(()=>SP_EVENTS_DEBUG.filter(e=>e.endsWith('/complete')).length),1)
      console.log(g.id,mode,'·',(await p.innerText('#status')).split('\n')[0])
      await p.getByText('Play again',{exact:true}).tap()
      await p.click('#run')
      await p.getByText('Pause',{exact:true}).click()
      await p.reload()
      await p.waitForSelector('#run,.rest')
      await shot(mode)
      continue
    }
    if(g.layout==='expansion'){
      await p.getByText('Hint',{exact:true}).click()
      await p.locator('#table .target').first().click()
      assert.equal((await saved()).state.moves,1)
      await p.getByText('Undo',{exact:true}).click()
      assert.equal((await saved()).state.moves,0)
      continue
    }
    await play(2)
    await p.waitForFunction(()=>document.querySelector('#table button:enabled,#moves button:enabled'))
    await shot(mode)
    const before=await saved()
    await p.reload()
    await ready()
    if(!before.finished&&!before.state.turn)assert.deepEqual(await saved(),before)
    assert(await play(9999),g.id+' '+mode+' did not finish')
    if(!before.finished)assert.equal(await p.evaluate(()=>SP_EVENTS_DEBUG.filter(e=>e.endsWith('/complete')).length),1,g.id+' complete once')
    if(g.id==='go'&&!mode.startsWith('local'))assert(await p.evaluate(()=>window.workerUsed),'Go should think off the page')
    await shot(mode+'-end')
    const end=await p.innerText('#status')
    await p.reload()
    await p.getByText('Play again',{exact:true}).tap()
    assert(!(await saved()).finished)
    console.log(g.id,mode,'·',end.split('\n')[0])
  }
  assert.deepEqual(errors,[])
  await p.context().close()
}
chromium.launch().then(async b=>{
  const queue=[...games]
  try{
    await Promise.all(Array.from({length:4},async()=>{for(let g;g=queue.shift();)await check(b,g).catch(e=>{throw Error(g.id+': '+e.message)})}))
    console.log(games.length+' website-only games passed')
  }finally{await b.close()}
})
