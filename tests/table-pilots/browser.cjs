const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
;(async()=>{
  const browser=await chromium.launch()
  try{
    for(const [width,slug,level,n] of [
      [320,'gin','casual'],[390,'mancala','standard'],[320,'boxes','standard','3'],
      [390,'gin','standard'],[320,'mancala','local'],[390,'boxes','local','4'],
      [1200,'boxes','standard','4'],[1200,'mancala','sharp'],[1200,'gin','sharp']
    ]){
      if(process.env.GAME && process.env.GAME!==slug)continue
      const p=await browser.newPage({viewport:{width,height:800},hasTouch:true})
      p.setDefaultTimeout(3500)
      const errors=[]
      p.on('pageerror',e=>errors.push(e.message))
      await p.addInitScript(()=>{let seed=173; Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)})
      await p.clock.install()
      await p.clock.pauseAt(new Date(Date.now()+1000))
      await p.goto(pathToFileURL(path.join(__dirname,'index.html')).href+'#'+slug)
      await p.click('#new')
      await p.selectOption('#level',level)
      if(n)await p.selectOption('#n',n)
      await Promise.all([
        p.evaluate(()=>new Promise(resolve=>document.querySelector('dialog').addEventListener('close',()=>resolve(true),{once:true}))),
        p.click('[value=start]')
      ])
      if(slug==='boxes'){
        assert.deepEqual(errors,[])
        await p.locator(".grid").waitFor()
        const r=await p.locator('.grid').boundingBox()
        await p.touchscreen.tap(r.x+2,r.y+2)
        assert.equal(await p.locator('.preview').count(),1)
        await p.locator('#actions').getByText('Cancel',{exact:true}).click()
      }
      if(slug==='mancala'){
        await p.locator('[data-pit="2"]').tap()
        assert.match(await p.innerText('#status'),/go again/)
        await p.locator('#actions').getByText('Cancel',{exact:true}).click()
      }
      let paused=false
      for(let step=0;step<1300;step++){
        assert.deepEqual(errors,[])
        const s=await p.evaluate(()=>({data:JSON.stringify(game),turn:game.turn,phase:game.phase,local:game.local,done:game.finished||game.phase==='gameover',width:document.documentElement.scrollWidth}))
        assert.ok(s.width<=width,'overflow '+slug+' '+s.width)
        if(!paused&&s.turn&&!s.local&&!s.done&&s.phase!=='roundover'){
          await p.click('summary')
          await p.getByText(/Close the rules to resume/).waitFor()
          await p.clock.runFor(1500)
          assert.equal(await p.evaluate(()=>JSON.stringify(game)),s.data)
          await p.click('summary')
          await p.getByText(/CPU thinking/).waitFor()
          paused=true
        }
        if(step===1){
          await p.reload()
          assert.equal(await p.evaluate(()=>JSON.stringify(game)),s.data)
        }
        if(step===(n?10:slug==='gin'?1:4)&&process.argv[2])await p.screenshot({path:path.join(process.argv[2],slug+width+'.png'),fullPage:true})
        if(s.done){
          await p.getByText('Play again',{exact:true}).click()
          assert.ok(await p.evaluate(()=>!game.finished&&game.phase!=='gameover'&&game.turn===0))
          console.log(slug,width,level,step)
          break
        }
        assert.ok(step<1299)
        if(s.phase==='roundover')await p.click('#actions button')
        else if(s.turn&&!s.local)await p.clock.runFor(650)
        else if(n){
          const line=p.locator('.edge:enabled').first()
          if(width===320)await line.press('Enter')
          else await line.tap()
        }else if(slug==='mancala'){
          await p.locator('.pit:enabled').first().tap()
          await p.click('#actions .primary')
        }else if(s.phase==='draw'){
          await p.locator(step===0?'.pile:not(.stock)':'.stock').tap()
          if(step===0)assert.equal(await p.locator('.kept:disabled').count(),1)
        }else if(await p.locator('#actions .primary').count())await p.click('#actions .primary')
        else {
          const label=await p.evaluate(()=>Gin.cardLabel(Gin.bestKnockDiscard(game.hands[0],Gin.discardRestriction(game)).card))
          await p.getByLabel('Discard '+label,{exact:true}).tap()
        }
      }
      if(level!=='local')assert.ok(paused)
      if(slug==='gin'&&width===390){
        await p.locator('.arcade-return').click()
        await p.getByRole('link',{name:/Dominoes/}).click()
        await p.locator('#rack').waitFor()
        await p.locator('.arcade-return').click()
        await p.getByRole('link',{name:/Gin Rummy/}).click()
        await p.locator('.hand').waitFor()
      }
      await p.evaluate(()=>localStorage.setItem(key(),'{bad'))
      await p.reload()
      assert.equal(await p.evaluate(()=>game.turn),0)
      assert.deepEqual(errors,[])
      await p.close()
    }
  }finally{await browser.close()}
})()
