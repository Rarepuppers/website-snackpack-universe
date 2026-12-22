const {chromium}=require('playwright')
const {preview}=require('../freecell-touch.cjs')
const assert=require('node:assert/strict')
const path=require('node:path')

async function check(browser){
  const {page:p,errors}=await preview(browser,path.resolve(__dirname,'../..'),'/play/',360)
  await p.addInitScript(()=>{
    window.SP_EVENTS_DEBUG=[]
    let seed=1
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
    const delay=setTimeout
    window.setTimeout=(f,t,...args)=>delay(f,[430,540].includes(t)?1:t,...args)
  })
  for(const id of ['canfield','mexican-train','hex']){
    await p.goto('http://localhost/play/')
    await p.evaluate(()=>localStorage.setItem('brain.arcade.recent','["akari"]'))
    await p.fill('.arcade-search input',id.replace('-',' '))
    await p.click('[data-slug="'+id+'"]')
    await p.waitForSelector('#new:enabled')
    assert(!await p.locator('a[href*="/apps/"]').count())
    assert(await p.evaluate(()=>arcadeLibrary.recent().some(g=>g.slug==='akari')))
    for(const width of [1200,390,320]){
      await p.setViewportSize({width,height:825})
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    }
    const key='sp.port.'+id+'.v1'
    const saved=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
    const original=await saved()
    if(id==='canfield'){
      await p.tap('#stock')
      await p.getByText('Undo',{exact:true}).click()
      assert.deepEqual(await saved(),original)
    }
    await p.reload()
    await p.waitForSelector('#new:enabled')
    assert.deepEqual(await saved(),original)
    const outcome=await p.evaluate(async ({id,key})=>{
      const read=()=>JSON.parse(localStorage.getItem(key))
      const game=await import('../ports/'+id+'.js')
      const click=sel=>{
        const b=document.querySelector(sel)
        if(!b||b.disabled)throw Error('Unavailable '+sel)
        b.click()
      }
      for(let n=0;n<240&&!read().finished;n++){
        const s=read().state
        if(id==='canfield'){
          const h=game.hint(s)
          if(!h||(h[1]<4&&typeof h[0][0]==='number'&&h[0][1]>0))click('#stock')
          else{
            const [[from,i],dest]=h
            click(typeof from==='number'?'#col-'+from+'-'+i:'#'+from)
            click(dest>=4?'#pile-'+dest:'.cf-grid .column:nth-child('+(5+dest)+') .target')
          }
        }else if(id==='hex'){
          if(s.turn===1)click('#hex-'+game.choose(s))
          else await new Promise(r=>setTimeout(r,8))
        }else if(s.turn===0){
          const m=game.choose(s)
          if(!m)click('#moves button')
          else {click('#tile-'+m.i);click('#track-'+m.k)}
        }else await new Promise(r=>setTimeout(r,8))
      }
      return [read().finished,document.querySelector('#status').textContent,SP_EVENTS_DEBUG]
    },{id,key})
    console.log(id,outcome[1])
    assert(outcome[0])
    for(const event of ['start','complete'])assert.equal(outcome[2].filter(e=>e==='/arcade/'+id+'/'+event).length,1)
    await p.reload()
    await p.getByText('Play again',{exact:true}).click()
    assert(!(await saved()).finished)
    assert(!await p.evaluate(()=>SP_EVENTS_DEBUG.some(e=>e.endsWith('/complete'))))
    await p.click('#new')
    await p.selectOption('#mode',id==='hex'?'local':id==='canfield'?'three':'nine')
    await p.click('button[value=start]')
    await p.waitForFunction(k=>["local","three","nine"].includes(JSON.parse(localStorage.getItem(k)).mode) && !document.querySelector('dialog').open,key)
    if(id==='hex'){
      await p.waitForFunction(()=>document.querySelector('#status').dataset.mode.includes('Two players'))
      for(let y=0;y<7;y++){
        await p.tap('#hex-'+7*y)
        if(y<6)await p.tap('#hex-'+(7*y+1))
      }
      assert.equal(await p.locator('.chain').count(),7)
    }else if(id==='canfield'){
      await p.tap('#stock')
      assert.equal((await saved()).state.waste.length,3)
    }else assert.equal((await saved()).state.engine,9)
    const checks=await p.evaluate(async id=>{
      const g=await import('../ports/'+id+'.js')
      if(id==='mexican-train'){
        for(const mode of ['six','nine']){
          for(let trial=0;trial<50;trial++){
            let s=g.start(mode)
            for(let n=0;!s.result&&n<250;n++){
              const m=g.choose(s)
              if(m&&s.cover!==null&&m.k!==s.cover)return false
              s=g.advance(s,m)
              const tiles=[...s.yard,...s.hands.flat(),...s.lines.flat()]
              if(new Set(tiles.map(t=>[t.a,t.b].sort().join('-'))).size!==tiles.length||
                tiles.length!==(s.engine+1)*(s.engine+2)/2-1)return false
              for(const line of s.lines){
                if(line.some((t,i)=>t.a!==(line[i-1]?.b??s.engine)))return false
              }
            }
            if(!s.result)return false
          }
        }
        const blocked={...g.start('six'),yard:[],hands:[[{a:0,b:1}],[{a:1,b:3}],[{a:3,b:5}]]}
        return g.advance(g.advance(g.advance(blocked))).result.startsWith('Blocked · You')
      }
      if(id==='hex'){
        for(const mode of ['cpu','large']){
          const s=g.start(mode)
          for(let i=0;i<s.size;i++)s.board[i]=2
          if(g.route(s,2).cost!==0||g.route(s,1).cost!==Infinity)return false
          s.board[2]=0
          if(g.choose(s)!==2)return false
        }
        return true
      }
      const s=g.start('three')
      const before=s.stock.map(c=>c.id)
      let round=s
      while(round.stock.length)round=g.drawCards(round)
      return g.drawCards(round).stock.every((c,i)=>c.id===before[i])
    },id)
    assert(checks,id)
    await p.click('.arcade-return')
    await p.waitForSelector('.arcade-search input')
    assert.equal(await p.inputValue('.arcade-search input'),id.replace('-',' '))
  }
  assert.deepEqual(errors,[])
}
chromium.launch().then(async b=>{try{await check(b)}finally{await b.close()}})
