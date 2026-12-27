// Run from the game directory. PLAYWRIGHT_HOME can point to the website checkout with Playwright.
const {createRequire}=require('node:module');
const path=require('node:path');
const {chromium}=createRequire(path.join(process.env.PLAYWRIGHT_HOME || path.resolve(__dirname,'../../..','..'),'package.json'))('@playwright/test');
const {readFileSync,statSync}=require('node:fs');
const assert=require('node:assert/strict'), http=require('node:http');
const {pathToFileURL}=require('node:url');
const out=process.env.WH_OUT;
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.woff2':'font/woff2','.m4a':'audio/mp4','.ogg':'audio/ogg'};
const server=http.createServer((q,r)=>{
  let f=path.join(process.cwd(),new URL(q.url,'http://localhost').pathname);
  try {if(statSync(f).isDirectory())f=path.join(f,'index.html');const data=readFileSync(f);
  r.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');r.end(data);
  } catch {r.writeHead(404).end();}
});
(async()=>{
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const base='http://127.0.0.1:'+server.address().port+'/';
  const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
  const context=await browser.newContext({viewport:{width:844,height:390},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  try {
    const data=await import(pathToFileURL(path.resolve('storybook/targets.js')).href);
    const {chapters}=await import(pathToFileURL(path.resolve('storybook/chapters.js')).href);
    const [bakery,harbour,bakeryGrand,harbourGrand]=chapters;
    const page=await context.newPage();
    const failures=[];
    page.on('pageerror',e=>failures.push(e.message));
    await page.goto(base+'storybook/');
    await page.locator('#art').evaluate(img=>img.decode());
    await page.waitForFunction(()=>navigator.serviceWorker.controller);
    if(out) await page.screenshot({path:path.join(out,'whos-hiding-storybook-playtest.png')});
    const original=await page.locator('#world').boundingBox();
    const session=await context.newCDPSession(page);
    const contacts=(a,b)=>[{x:a,y:195,id:1},{x:b,y:195,id:2}];
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:contacts(370,470)});
    await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:contacts(320,520)});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.ok((await page.locator('#world').boundingBox()).width>original.width*1.5);
    assert.equal(await page.locator('#count').textContent(),'0 / 10');
    for(let i=0;i<6&&await page.locator('#zoom-out').isEnabled();i++) await page.locator('#zoom-out').tap();
    const world=()=>page.locator('#world').boundingBox();
    async function worldPoint(u,v){
      const b=await world();
      return {x:b.x+u*b.width,y:b.y+v*b.height};
    }
    async function pointOn(card,chapter=bakery){
      const {width=data.WIDTH,height=data.HEIGHT}=chapter;
      const {left,right,top,bottom}=card.bounds;
      const interior=[.5,.6,.4,.7,.3].flatMap(y=>[.5,.6,.4].map(x=>[
        (left+x*(right-left))/width,(top+y*(bottom-top))/height
      ])).find(([u,v])=>data.contains(card.polygon,u,v));
      assert.ok(interior,card.name+' has no usable interior point');
      const [u,v]=interior;
      assert.equal([...chapter.targets,chapter.golden,...chapter.secrets].filter(t=>data.contains(t.polygon,u,v)).length,1);
      return worldPoint(u,v);
    }
    async function tapTarget(card,chapter) {
      const {x,y}=await pointOn(card,chapter);
      await page.touchscreen.tap(x,y);
    }
    await page.getByRole('button',{name:/Granny Crumb/}).tap();
    assert.match(await page.locator('#notice').textContent(),/Silver bun/);
    await page.locator('#hint').tap();
    assert.ok(await page.locator('#region').isVisible());
    await tapTarget(data.golden);
    assert.equal(await page.locator('#gold').textContent(),'★');
    await tapTarget(data.secret);
    assert.match(await page.locator('#notice').textContent(),/Secret found/);
    await tapTarget(data.secret);
    assert.match(await page.locator('#notice').textContent(),/Already found/);
    await tapTarget(data.targets[0]);
    await tapTarget(data.targets[0]);
    assert.equal(await page.locator('#count').textContent(),'1 / 10');
    await page.waitForTimeout(150);
    await context.setOffline(true);
    await page.reload();
    await page.locator('#art').evaluate(img=>img.decode());
    assert.equal(await page.locator('#count').textContent(),'1 / 10');
    for(const [index,target] of data.targets.slice(1).entries()){
      await tapTarget(target);
      assert.equal(await page.locator('#count').textContent(),`${index+2} / 10`);
    }
    await page.getByRole('heading',{name:'Hunt complete'}).waitFor();
    assert.match(await page.locator('#summary').textContent(),/10 of 10 found.*Golden snack found/);
    await page.getByRole('button',{name:'Play again'}).tap();
    assert.equal(await page.locator('#count').textContent(),'0 / 10');
    assert.deepEqual(failures,[]);
    console.log('PASS Storybook real touch pinch; authored target, bonus and secret hits; repeat ignored; offline reload; 10/10 clear; replay');
    await tapTarget(bakery.targets[0]);
    await page.getByRole('button',{name:'Places',exact:true}).tap();
    await page.locator('.wm-list').tap();
    await page.getByRole('link',{name:harbour.title}).tap();
    await page.getByRole('heading',{name:new RegExp(harbour.title)}).waitFor();
    await page.locator('#art').evaluate(img=>img.decode());
    assert.equal(await page.locator('#count').textContent(),'0 / 10');
    for(let i=0;i<6&&await page.locator('#zoom-out').isEnabled();i++) await page.locator('#zoom-out').tap();

    const pointer=await pointOn(harbour.targets[0],harbour);
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pointer]});
    await page.locator('#lens').waitFor({state:'visible'});
    await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:pointer.x+26,y:pointer.y+9}]});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.ok(await page.locator('#lens').isHidden());
    assert.equal(await page.locator('#count').textContent(),'0 / 10','a long press only examines the scene');
    await page.getByRole('button',{name:'Toggle centre magnifier'}).tap();
    assert.ok(await page.locator('#lens').isVisible());
    await page.getByRole('button',{name:'Toggle centre magnifier'}).tap();
    assert.ok(await page.locator('#lens').isHidden());

    for (const secret of harbour.secrets) {
      await tapTarget(secret,harbour);
      assert.ok(await page.locator('[data-kind="'+secret.id.slice(4)+'"]').isVisible());
      assert.match(await page.locator('#notice').textContent(),/Secret found/);
    }
    await tapTarget(harbour.secrets[1],harbour);
    assert.equal(await page.locator('#markers .marker').count(),2,'repeat reactions do not repeat the reward');
    if(out) await page.screenshot({path:path.join(out,'whos-hiding-storybook-harbour.png')});

    await tapTarget(harbour.golden,harbour);
    assert.equal(await page.locator('#gold').textContent(),'★');
    for(const [index,card] of harbour.targets.entries()){
      await tapTarget(card,harbour);
      assert.equal(await page.locator('#count').textContent(),`${index+1} / 10`);
    }
    await page.getByRole('heading',{name:'Hunt complete'}).waitFor();
    assert.match(await page.locator('#summary').textContent(),/10 of 10 found.*Golden snack found.*2 of 2 secrets found/);
    assert.equal(await page.locator('#next-chapter').textContent(),bakeryGrand.title,'replay retains the first clear');
    await page.locator('#explore').tap();
    await page.locator('#places').tap();
    await page.locator('.wm-list').tap();
    await page.getByRole('link',{name:bakery.title}).tap();
    await page.locator('#art').evaluate(img=>img.decode());
    assert.equal(await page.locator('#count').textContent(),'1 / 10','Bakery Hills keeps its own progress offline');
    await page.getByRole('button',{name:'Places',exact:true}).tap();
    await page.locator('.wm-list').tap();
    await page.getByRole('link',{name:harbour.title}).tap();
    await page.getByRole('heading',{name:'Hunt complete'}).waitFor();
    assert.deepEqual(failures,[]);
    console.log('PASS Honey Harbour: ten targets, golden snack, bell and beacon; loupe gestures; chapter navigation, separate progress and both chapters offline');
    await context.setOffline(false);
    const requestedArt=[];
    page.on('request',request=>{
      if (/-grand(?:-overview)?\.webp$/.test(request.url())) requestedArt.push(request.url());
    });
    await page.goto(base+'storybook/');
    assert.ok(await page.locator('#fit-page').isHidden());
    assert.deepEqual(requestedArt,[],'the standard page leaves Grand Hunt artwork unloaded');
    await page.getByRole('button',{name:'Places',exact:true}).tap();
    await page.locator('.wm-list').tap();
    await page.getByRole('link',{name:bakeryGrand.title}).tap();
    const wrongTaps=[
      [[900,145],[1440,54],[2802,467],[3120,822]],
      [[240,675],[1904,654],[2046,594],[3060,321]],
    ];
    for (const [index,grand] of [bakeryGrand,harbourGrand].entries()) {
      await page.getByRole('heading',{name:new RegExp(grand.title)}).waitFor();
      const detailReady=()=>page.waitForFunction(({detail,width})=>{
        const art=document.querySelector('#art');
        return art.naturalWidth===width && art.src.endsWith('/'+detail);
      },{detail:grand.detail,width:grand.width});
      await detailReady();
      const firstRequest=requestedArt.find(url=>url.includes(grand.id));
      assert.match(firstRequest,/overview\.webp$/);
      assert.ok(requestedArt.some(url=>url.endsWith('/'+grand.detail)));
      if (index===0) assert.ok(requestedArt.every(url=>!url.includes(harbourGrand.id)));
      assert.equal(await page.locator('#count').textContent(),'0 / 17');
      assert.equal(await page.locator('#tray li').count(),5);
      if(out) await page.screenshot({path:path.join(out,grand.id+'-entry.png')});
      const fourth=page.locator('#tray button').nth(3);
      await fourth.tap();
      await page.locator('#hint').tap();
      assert.equal(await fourth.getAttribute('aria-pressed'),'true');
      assert.ok((await page.locator('#notice').textContent()).includes(grand.targets[3].name));
      await page.locator('#area').tap();
      assert.equal(await page.locator('#area').textContent(),'Go back');
      await page.locator('#area').tap();
      await fourth.tap();

      const entry=await world();
      const fit=page.getByRole('button',{name:'Fit page'});
      await fit.tap();
      const fitted=await world(), frame=await page.locator('#scene').boundingBox();
      assert.ok(fitted.width<entry.width);
      assert.ok(fitted.x>=frame.x-1 && fitted.x+fitted.width<=frame.x+frame.width+1);
      assert.ok(fitted.y>=frame.y-1 && fitted.y+fitted.height<=frame.y+frame.height+1);
      await page.locator('#zoom-in').tap();
      const enlarged=await world();
      assert.ok(enlarged.width>fitted.width);
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:465,y:190}]});
      await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:352,y:190}]});
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      assert.ok((await world()).x<enlarged.x);
      assert.equal(await page.locator('#count').textContent(),'0 / 17');
      await fit.tap();
      assert.deepEqual(await world(),fitted);
      if(out) await page.screenshot({path:path.join(out,grand.id+'-fit.png')});

      for (const [x,y] of wrongTaps[index]) {
        const point=await worldPoint(x/grand.width,y/grand.height);
        await page.touchscreen.tap(point.x,point.y);
      }
      assert.equal(await page.locator('#count').textContent(),'0 / 17');
      assert.equal(await page.locator('#markers .marker').count(),0);
      const [lastSecret,...earlySecrets]=grand.secrets;
      for (const secret of earlySecrets) {
        await tapTarget(secret,grand);
        assert.match(await page.locator('#notice').textContent(),/Secret found/);
        assert.ok(await page.locator('[data-kind="'+secret.id.slice(4)+'"]').isVisible());
      }
      assert.equal(await page.locator('#count').textContent(),'0 / 17','secrets do not count towards completion');
      await tapTarget(grand.targets[0],grand);
      await page.waitForFunction(async files=>{
        const cache=await caches.open('whoshiding-storybook-grand-art');
        return (await Promise.all(files.map(file=>cache.match(file)))).every(Boolean);
      },[grand.image,grand.detail]);
      await context.setOffline(true);
      await page.reload();
      await page.locator('#art').evaluate(img=>img.decode());
      assert.deepEqual(await world(),fitted,'Fit page camera survives offline reload');
      assert.equal(await page.locator('#count').textContent(),'1 / 17');
      await page.locator('#zoom-in').tap();
      await page.locator('#zoom-in').tap();
      await detailReady();
      await fit.tap();
      for (const [index,card] of grand.targets.slice(1).entries()) {
        await tapTarget(card,grand);
        assert.equal(await page.locator('#count').textContent(),`${index+2} / 17`,card.name);
      }
      await page.getByRole('heading',{name:'Hunt complete'}).waitFor();
      assert.ok(await page.locator('#souvenir').isVisible());
      if(out) await page.screenshot({path:path.join(out,grand.id+'-complete.png')});
      assert.match(await page.locator('#summary').textContent(),/17 of 17 found.*2 of 3 secrets found/);
      await page.getByRole('button',{name:'Keep exploring for bonuses'}).tap();
      await tapTarget(lastSecret,grand);
      await tapTarget(grand.golden,grand);
      await page.getByRole('button',{name:'View hunt results'}).tap();
      assert.match(await page.locator('#summary').textContent(),/17 of 17 found.*Golden snack found.*3 of 3 secrets found/);
      await page.reload();
      assert.match(await page.locator('#summary').textContent(),/17 of 17 found.*Golden snack found.*3 of 3 secrets found/);
      assert.deepEqual(failures,[]);
      console.log('PASS '+grand.title+': 17 finds, four wrong taps ignored, golden snack and three optional reactions, panning, Fit page and offline resume');
      if (index===0) {
        await context.setOffline(false);
        await page.getByRole('link',{name:harbourGrand.title}).tap();
      }
    }
    const stored=await page.evaluate(keys=>keys.map(key=>JSON.parse(localStorage.getItem(key)).hunt),
      [bakery.saveKey,harbour.saveKey,bakeryGrand.saveKey]);
    assert.deepEqual(stored.map(hunt=>hunt.found.length),[1,10,17]);
    await context.setOffline(false);
    for(const chapter of chapters.filter(c=>c.districts)){
      await page.getByRole('link',{name:chapter.title}).tap();
      await page.waitForFunction(w=>document.querySelector('#art')?.naturalWidth===w,chapter.width);
      if(out) await page.screenshot({path:path.join(out,chapter.id+'-entry.png')});
      if(chapter.riddles){
        const first=page.locator('#tray button').first();
        await first.tap();
        assert.equal(await page.innerText('#notice'),chapter.targets[0].clue);
        await first.tap();
        assert.equal(await first.locator('.peek').count(),1);
        await first.tap();
      }
      await page.locator('#fit-page').tap();
      if(out) await page.screenshot({path:path.join(out,chapter.id+'-fit.png')});
      await tapTarget(chapter.golden,chapter);
      for(const secret of chapter.secrets) await tapTarget(secret,chapter);
      for(const [i,card] of chapter.targets.entries()){
        await tapTarget(card,chapter);
        assert.equal(await page.innerText('#count'),(i+1)+' / '+chapter.targets.length,card.name);
        if(i===5){
          await context.setOffline(true);
          await page.reload();
          await page.locator('#art').evaluate(img=>img.decode());
          assert.equal(await page.innerText('#count'),'6 / '+chapter.targets.length);
        }
      }
      await page.locator('#result').waitFor();
      assert.match(await page.innerText('#summary'),/Golden snack found.*3 of 3 secrets/);
      assert.equal(await page.locator('#souvenir').isVisible(),!chapter.riddles);
      console.log('PASS',chapter.id,chapter.targets.length,'targets, secrets and offline resume');
    }
    await page.getByRole('link',{name:'Back to book'}).tap();
    assert.equal(await page.locator('#chapter-list .complete').count(),6);
    await page.getByRole('link',{name:bakeryGrand.title}).tap();
    await page.getByRole('heading',{name:'Hunt complete'}).waitFor();
    await page.locator('#art').evaluate(img=>img.decode());
    await context.setOffline(false);
    const upgrading=await browser.newContext();
    try {
      const legacy=await upgrading.newPage();
      await legacy.goto(base+'storybook/harvest-fair.webp');
      await legacy.evaluate(async files=>{
        const cache=await caches.open('whoshiding-storybook-places-v3');
        await cache.addAll(files);
      },[bakeryGrand.image,bakeryGrand.detail]);
      await legacy.goto(base+'storybook/');
      await legacy.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/offline.js?v=13'));
      await upgrading.setOffline(true);
      await legacy.goto(base+'storybook/'+bakeryGrand.href);
      await legacy.waitForFunction(width=>document.querySelector('#art').naturalWidth===width,bakeryGrand.width);
      assert.equal(await legacy.locator('#count').textContent(),'0 / 17');
      console.log('PASS Storybook update preserves previously cached Bakery Hills Grand Hunt art');
    } finally {
      await upgrading.close();
    }
    const audio=await context.newPage();
    await audio.addInitScript(()=>{
      const AudioClass=window.Audio;
      window.audioPlayers=[];
      window.Audio=function(...args){const player=new AudioClass(...args);window.audioPlayers.push(player);return player;};
      localStorage.setItem('whoshiding_save_v1',JSON.stringify({rev:1,contentRev:3,settings:{music:23,sound:37,haptic:false}}));
    });
    await audio.goto(base+'?hunt=1');
    await audio.waitForFunction(()=>window.WhosHiding?.state().playing);
    const rotate=await audio.evaluate(()=>{
      const player=audioPlayers[0], log=[player.src.split('/').at(-1)];
      for(let i=0;i<4;i++){
        Object.defineProperty(player,'ended',{configurable:true,value:true});
        player.dispatchEvent(new Event('ended'));log.push(player.src.split('/').at(-1));
      }
      return log.map(file=>file.split('.')[0]);
    });
    assert.deepEqual(rotate,['harvest-theme','apple-cart-waltz','market-morning','orchard-stroll','harvest-theme']);
    await audio.getByRole('button',{name:'Mute game audio'}).tap();
    assert.ok(await audio.evaluate(()=>audioPlayers[0].paused));
    await audio.getByRole('button',{name:'Pause'}).tap();
    await audio.getByRole('button',{name:'Settings'}).tap();
    await audio.getByRole('checkbox',{name:'Music',exact:true}).uncheck();
    await audio.getByRole('button',{name:'Back',exact:true}).tap();
    await audio.getByRole('button',{name:'Resume'}).tap();
    await audio.getByRole('button',{name:'Mute game audio'}).tap();
    const settings=await audio.evaluate(()=>JSON.parse(localStorage.whoshiding_save_v1).settings);
    assert.deepEqual([settings.music,settings.sound,settings.haptic,settings.musicOn,settings.muted],[23,37,false,false,false]);
    assert.ok(await audio.evaluate(()=>audioPlayers[0].paused));
    console.log('PASS 3D music rotates without repeats and keeps a saved custom mix; Music off survives unmute');
  } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
