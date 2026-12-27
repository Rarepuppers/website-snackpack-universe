// Run from the game folder. WH_BUNDLE may point at the native game-dist directory.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,join} from 'node:path';
import {trails,pieces} from '../trails.js';
const baseDir=process.env.WH_BUNDLE||'.';
let failImage=false;
const server=createServer(async(req,res)=>{
  const file=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  try{
    if(failImage && file.endsWith('/beach.webp'))throw Error('simulated unavailable');
    let bytes=await readFile(join(baseDir,file));
    if(!process.env.WH_BUNDLE && file==='index.html')bytes=bytes.toString().replace('<body>','<body data-edition="native">');
    res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp'})[extname(file)]??'application/octet-stream');
    res.end(bytes);
  }catch{res.writeHead(404).end()}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
  for(const [width,height,large] of [[568,320,true],[844,390,false],[1024,768,false]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
    const errors=[];
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>{errors.push(e);console.error(e)});
    await page.addInitScript(large=>{
      const region=()=>({best:{1:1,2:2},secrets:[],collection:[]});
      localStorage.test??=JSON.stringify({rev:1,contentRev:3,settings:{large,muted:true,kid:true,calm:true},best:{1:3},
        regions:{'honey-harbour':region(),'chilli-ridge':region()}});
      window.ReactNativeWebView={postMessage(raw){
        const {type,data}=JSON.parse(raw);
        if(type==='hydrate')window.whosHidingInitialize({save:localStorage.test,fullGame:true});
        if(type==='save')localStorage.test=data;
        if(type==='billing')throw Error('Unexpected checkout');
      }};
    },large);
    const shot=async name=>{if(process.env.WH_OUT)await page.screenshot({path:process.env.WH_OUT+'/'+name+'-'+width+'.png'})};
    const tap=s=>page.locator(s).first().tap();
    const fit=async()=>{if(await page.locator('#magnify').getAttribute('aria-label')==='Fit picture')await tap('#magnify')};
    for(const t of trails){
      const url=base+'?world='+t.town;
      await page.goto(url);
      const enter=async()=>{
        await tap('[data-id="'+t.id+'"]');
        await page.locator('.picture img').evaluate(img=>img.decode());
        assert.deepEqual(await page.locator('.picture img').evaluate(img=>[img.naturalWidth,img.naturalHeight]),[t.width,t.height]);
      };
      await page.locator('.side-trips').waitFor();
      await shot(t.town);
      await tap(".topbar .button");await page.locator(".side-trips").evaluate(el=>{if(el.getBoundingClientRect().bottom>innerHeight+1)throw Error("Side trips offscreen")});
      await enter();
      await fit();
      await shot(t.id);
      const cards=pieces(t);
      const count=()=>page.locator('[data-piece].found').count();
      const centre=async c=>{
        const b=await page.locator('.picture').boundingBox();
        return {x:b.x+c.x*b.width/t.width,y:b.y+c.y*b.height/t.height};
      };
      const hit=async c=>{
        const p=await centre(c);
        const actual=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.dataset.piece,p);
        assert.equal(actual,c.id,t.id+' '+width+' hit '+c.name);
        await page.touchscreen.tap(p.x,p.y);
      };
      for(const c of cards){
        const p=await centre(c);
        assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.dataset.piece,p),c.id);
      }
      const session=await page.context().newCDPSession(page);
      const gesture=(type,offset)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:offset?
        [1,-1].map((s,i)=>({id:i,x:width/2+s*offset,y:height/2})):[]});
      const before=await page.locator('.picture').boundingBox();
      await gesture('touchStart',45);await gesture('touchMove',96);await gesture('touchEnd');
      const after=await page.locator('.picture').boundingBox();
      assert.ok(after.width>before.width*1.6);
      assert.equal(await count(),0);
      const drag=(type,x)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{id:2,x,y:height/2}]:[]});
      await drag('touchStart',width*.54);await drag('touchMove',width*.42);await drag('touchEnd');
      assert.ok((await page.locator('.picture').boundingBox()).x<after.x-20);
      assert.equal(await count(),0);
      await session.detach();
      await fit();
      for(const [i,c] of cards.entries()){
        await tap('#lead');
        assert.ok((await page.innerText('.trail footer')).includes(c.clue));
        await tap('#lead');
        if(i===0){
          await shot(t.id+'-clue');
          const old=await page.locator('.picture').boundingBox();
          await tap('[data-a=back]');await enter();
          const restored=await page.locator('.picture').boundingBox();
          for(const k of ['x','y','width','height'])assert.ok(Math.abs(old[k]-restored[k])<1.1);
        }
        await hit(c);await hit(c);
        assert.equal(await count(),i+1);
        if(i<t.targets.length-1)assert.ok((await page.innerText('.trail footer')).includes(t.reactions[c.id]));
        if(i===0){await page.reload();await enter();assert.equal(await count(),1)}
        if(i===cards.length-2)assert.match(await page.innerText('.trail footer'),/stamp.*Optional/s);
      }
      await fit();
      await shot(t.id+'-clear');
      await tap('footer button');
      assert.equal(await count(),0);
      await tap('#lead');
      await hit(cards.at(-1));
      assert.equal(await page.innerText('#lead'),'Show area');
      assert.ok((await page.innerText('.trail footer')).includes(cards[0].clue));
      await tap('[data-a=back]');
      assert.match(await page.locator('[data-id="'+t.id+'"]').innerText(),/Stamp earned.*★/);
      await enter();
      await page.evaluate(()=>whosHidingEntitlement(false));
      assert.equal(await page.locator('.trail').count(),0);
      assert.equal(await page.locator('[data-a=billing]').count(),0);
      const save=await page.evaluate(()=>JSON.parse(localStorage.test));
      assert.deepEqual(save.regions[t.town].best,{1:1,2:2});
      console.log('PASS',width,t.id,cards.length,'clues, zoom, taps, reload, stamp, replay and revocation');
    }
    if(large){
      await page.evaluate(()=>{const s=JSON.parse(localStorage.test);s.regions['honey-harbour'].best={1:1};localStorage.test=JSON.stringify(s)});
      failImage=true;
      await page.goto(base+'?world=honey-harbour');
      assert.ok(await page.locator('[data-id=market]').isDisabled());
      await tap('[data-id=beach]');
      await page.locator('.retry').waitFor();
      assert.ok(await page.locator('#lead').isDisabled());
      assert.ok(await page.locator('#magnify').isDisabled());
      failImage=false;
      await tap('.retry');
      await page.locator('.picture img').evaluate(img=>img.decode());
      await page.locator('.picture:not([inert])').waitFor();
      console.log('PASS district lock and unavailable image retry');
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
}finally{await browser.close();server.close()}
