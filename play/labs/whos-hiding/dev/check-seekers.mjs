import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
const server=createServer(async(req,res)=>{
  try{
    const file=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
    const data=await readFile(file);
    res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp'})[extname(file)]??'application/octet-stream');
    res.end(data);
  } catch {res.writeHead(404).end()}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const base='http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:640,height:360},hasTouch:true,isMobile:true});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  const action=name=>page.locator('[data-a="'+name+'"]').first().click();
  const snap=async name=>{if(process.env.WH_OUT)await page.screenshot({path:process.env.WH_OUT+'/'+name+'.png'})};
  await page.addInitScript(()=>{localStorage.whoshiding_save_v1??=JSON.stringify({rev:1,contentRev:3,settings:{kid:true},best:{1:3,2:1}})});
  await page.goto(base);
  await page.waitForSelector('.slot-button');
  await snap('home');
  await action('seekers');
  await snap('seekers');
  for(const [i,name] of [[1,'Sunny'],[2,'Clover'],[0,'Pip']]){
    await page.locator('[data-a=choose-slot][data-index="'+i+'"]').click();
    await page.locator('.slot-button',{hasText:name}).waitFor();
    assert.equal(await page.evaluate(i=>JSON.parse(localStorage.getItem((i?'seeker'+i+'_':'')+'whoshiding_save_v1')).settings.kid,i),true);
    await action('seekers');
    assert.match(await page.locator('.seekers article').nth(i).innerText(),i?/★ 0/:/★ 4/);
  }
  await action('confirm-reset');
  await action('back');
  await action('back');
  await action('stickers');
  await action('finds');
  await page.waitForTimeout(600);
  await snap('finds');
  assert.ok(await page.locator('[data-row]').count()>0);
  for(let i=0;i<10;i++)await page.selectOption('#Collection',String(i));
  await page.selectOption('#Type','2');
  for(const [town,id] of [['honey-harbour','beach'],['honey-harbour','market'],['chilli-ridge','cookoff']]){
    await page.goto(base+'g3a.html?place='+town);
    const open=async()=>{
      await page.locator('[data-id="'+id+'"]').click();
      await page.locator('.picture img').evaluate(el=>el.decode());
    };
    await open();
    await snap(id);
    const targets=page.locator('[data-piece]');
    const n=await targets.count();
    assert.equal(n,id==='market'?13:4);
    await targets.last().tap();
    await page.reload();
    await open();
    assert.equal(await page.locator('.found[data-piece]').count(),1);
    await page.locator('#magnify').click();
    await page.locator('#magnify').click();
    for(let i=n-2;i>=0;i--)await targets.nth(i).tap();
    assert.match(await page.locator('.trail footer').textContent(),/stamp.*Rare find/);
    await action('back');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS three seekers, Kid Mode, reset cancellation, ten collections and three side trips');
}finally{await browser.close();server.close()}
