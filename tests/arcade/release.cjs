// Simulate the production paths offline and capture events before any network I/O.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {chromium}=require('playwright')
const root=path.resolve(__dirname,'../..')
const home='https://localhost/play/brain-games/arcade/'
const moves=require('../logic-pilots/moves.cjs')
require('../../play/brain-games/arcade/catalog.js')
;(async()=>{
 const browser=await chromium.launch()
 try {
  const p=await browser.newPage({viewport:{width:320,height:640},hasTouch:true,reducedMotion:'reduce'})
  const errors=[]
  p.setDefaultTimeout(4000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',r=>{
    const u=new URL(r.request().url())
    const file=path.join(root,u.pathname,u.pathname.endsWith('/')?'index.html':'')
    if(u.origin!=='https://localhost'||!file.startsWith(root+path.sep)||!fs.existsSync(file)){
      errors.push(u.pathname)
      return r.abort()
    }
    return r.fulfill({path:file})
  })
  await p.addInitScript(()=>{window.SP_EVENTS_DEBUG=[]})
  await p.addInitScript(()=>{let seed=751;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296})
  const events=()=>p.evaluate(()=>window.SP_EVENTS_DEBUG.filter(e=>!/(catalog-view|replay-start|start)$/.test(e)))
  assert.equal(arcadeGames.length,63)
  await p.goto(home)
  assert.equal(await p.locator('#list a').count(),63)
  await p.getByLabel('Search games').fill('Magic Square')
  assert(!p.url().includes('Magic'))
  await p.locator('#list a').evaluate(a=>{a.addEventListener('click',e=>e.preventDefault());a.click()})
  assert.deepEqual(await events(),['/arcade/magic-square/discover'])
  for(const g of arcadeGames.filter(g=>!g.port&&!g.expansion)){
    await p.evaluate(()=>{window.SP_EVENTS_DEBUG.length=0})
    await p.goto(new URL('../'+g.url,home).href)
    await p.waitForFunction(id=>document.body.dataset.game===id,g.id,{timeout:3000})
    assert.deepEqual(await p.evaluate(()=>SP_EVENTS_DEBUG),[])
    assert.equal(await p.locator('a[href*="play.google.com"]').count(),1,g.id)
    const apple = p.locator('a[href*="apps.apple.com"]')
    assert.equal(await apple.count(),1,g.id)
    const listing = {1:'6837927540',2:'6850524240',3:'6851230003'}[g.volume]
    assert.equal(new URL(await apple.getAttribute('href')).pathname.split('/').at(-1),'id'+listing,g.id)
    assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
    assert(!/private|SnackPack preview/i.test(await p.locator('body').innerText()))
    await p.waitForFunction(()=>!!window.SPAccount?.finish)
    const recorded=()=>p.evaluate(id=>JSON.parse(localStorage.getItem('sp.device.record.'+id))?.all.finished||0,g.id)
    async function verifyRecord(){
      if(['gomoku','morris'].includes(g.id)){
        assert.equal(await recorded(),0,g.id+' shared seats are not attributable')
        return
      }
      await p.waitForFunction(id=>!!localStorage.getItem('sp.device.record.'+id),g.id)
      assert.equal(await recorded(),1,g.id+' guest finish')
    }
    if(!g.solo){
      // Some fixtures below call the engine directly after a human input.
      await p.locator('body').dispatchEvent('pointerdown')
      const plan=g.url.startsWith('logic/') ? moves(g.id,packs[g.id][0]) : []
      await p.evaluate(({id,plan})=>{
        if(plan.length){
          for(const cell of plan) document.querySelector('[data-cell="'+cell+'"]').click()
          return
        }
        if(id==='gomoku'){
          commit(fresh(1))
          for(const sq of [0,15,1,16,2,17,3,18,4]) commit({local:true,moves:[...state.moves,sq]})
          return
        }
        if(id==='morris') start('local')
        for(let i=0;i<600 && !window.SP_EVENTS_DEBUG.some(e=>e.endsWith("/complete"));i++){
          switch(id){
            case 'hashi': Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Apply hint').click();break
            case 'crazy-eights': commit(Eights.cpu(state));break
            case 'mancala': commit(Mancala.sow(game,Mancala.aiChoosePit(game)));break
            case 'dots-and-boxes': commit(Boxes.play(game,Boxes.cpu(game)));break
            case 'gin-rummy':
              commit(game.phase==='roundover'?Gin.nextRound(game):game.phase==='draw'?Gin.aiDraw(game):Gin.aiDiscardOrKnock(game))
              break
            case 'morris': takeTurn(M.aiChooseAction(game));break
            case 'dominoes':
              if(game.phase==='handover'){ game=nextHand(game);render();break }
              if(legalMoves(game,game.turn).length) move(aiChooseMove(game))
              else take()
              break
            default: throw Error(id)
          }
        }
      },{id:g.id,plan})
      assert.deepEqual(await events(),['/arcade/'+g.id+'/complete'],g.id)
      await verifyRecord()
      await p.reload()
      await verifyRecord()
      assert.deepEqual(await events(),[],g.id+' restored')
    } else {
      const solve=()=>p.evaluate(()=>{
        for(const i of boards[key][0].moves) document.querySelector('[data-cell="'+i+'"]').click()
      })
      await solve()
      assert.deepEqual(await p.evaluate(()=>SP_EVENTS_DEBUG.filter(e=>e.endsWith('/start'))),['/arcade/'+g.id+'/start'])
      const done='/arcade/'+g.id+'/complete'
      assert.deepEqual(await events(),[done],g.id)
      await verifyRecord()
      await p.reload()
      assert.deepEqual(await events(),[])
      await p.getByText('Replay',{exact:true}).click()
      await solve()
      assert.deepEqual(await events(),[done,'/arcade/'+g.id+'/repeat'],g.id)
      assert.deepEqual(await p.evaluate(()=>SP_EVENTS_DEBUG.filter(e=>e.endsWith('/replay-start'))),['/arcade/'+g.id+'/replay-start'])
    }
    assert.deepEqual(errors,[],g.id+': '+errors.join(','))
  }
  await p.evaluate(()=>{brainEvent('not-a-game','complete');brainEvent('akari','free text');localStorage.setItem('sp.analytics.off','1')})
  await p.goto(home)
  assert.equal(await p.evaluate(()=>typeof window.brainEvent),'undefined')
  assert.deepEqual(errors,[])
  console.log('52 release routes and assets, discovery, 52 completions, reloads, repeats and opt-out passed')
 } finally {await browser.close()}
})()
