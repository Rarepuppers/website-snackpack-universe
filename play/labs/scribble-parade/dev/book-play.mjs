import {createRequire} from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(path.resolve(process.env.PLAYWRIGHT_HOME,'x.js'))('playwright');
const [url,out]=process.argv.slice(2), b=await chromium.launch({args:['--use-angle=metal','--enable-gpu']});
fs.mkdirSync(out,{recursive:true});
try{
 const p=await b.newPage({viewport:{width:360,height:640},deviceScaleFactor:1.5});
 p.setDefaultTimeout(16000);
 const errors=[];
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 const snap=async n=>{await p.waitForTimeout(380);await p.screenshot({path:path.join(out,n+'.png')})};
 const click=id=>p.locator('#'+id).click();
 const tab=id=>p.locator('[data-section='+id+']').click();
 const play=()=>p.locator('#play').click({force:true});
 const tap=async(x,y)=>{const r=await p.locator('#page').boundingBox();await p.mouse.click(r.x+x*r.width/512,r.y+y*r.height/512)};
 await p.goto(url+'?dev');await p.waitForFunction('window.game');
 await click('book');await tab('flat');await snap('2d');
 await p.locator('#drawings button').first().click();await p.locator('#shelf').waitFor({state:'hidden'});
 await p.locator('[data-tool=bucket]').click();
 await tap(170,149);await tap(118,102);await tap(396,103);
 await p.locator('#colours button').nth(5).click();await tap(251,329);
 await click('printsButton');await p.locator('#prints div button').nth(2).click();await tap(182,444);
 await p.locator('[data-tool=sticker]').click();await p.locator('#colours button').nth(1).click();await tap(161,361);
 await snap('corgi');
 assert.equal(await p.evaluate('game.page.stuck.length'),1);
 await play();await p.waitForSelector('#exportPage:enabled');await p.fill('#storyTitle','Pip');await snap('book');
 assert(await p.locator('#exportChoice').isHidden());
 await click('closeBook');await p.reload();await p.waitForFunction('window.game');
 assert.equal(await p.evaluate('game.page.kit.id'),"corgi");assert(await p.evaluate('game.page.kit.flat'));
 assert.equal(await p.evaluate('game.page.stuck.length'),1);
 await click('book');await click('library');await p.waitForSelector('#exportPage:enabled');assert.equal(await p.inputValue('#storyTitle'),'Pip');await click('closeBook');
 await tab('pairs');await snap('duos');
 const count=await p.locator('#duos button').count();assert.equal(count,url.startsWith('file:')?6:2);
 for(let i=0;i<count;i++){
   await tab('pairs');await p.locator('#duos button').nth(i).click();
   for(let j=0;j<2;j++){
     await p.locator('#desk').waitFor();await p.waitForTimeout(640);
     const gift=await p.evaluate('game.page.kit.id');
     assert.equal(gift,await p.evaluate(([i,j])=>game.list.combos[i].gifts[j],[i,j]));
     await p.locator('[data-tool=bucket]').click();await p.locator('#colours button').nth((i+j)%7).click();await tap(256,218);await tap(246,264);
     await play();await p.locator('#outside').waitFor();
     if(!j)await click('comboNext');
   }
   await p.waitForTimeout(1450);await snap('pair-'+i);
   console.log(i,await p.evaluate('game.world.pals[0].gifts.map(g=>g.use)'));
   assert.deepEqual(await p.evaluate('game.world.pals[0].gifts.map(g=>g.kit.id).sort()'),await p.evaluate(i=>[...game.list.combos[i].gifts].sort(),i));
   await click('fresh');await p.waitForSelector('#shelf');
 }
 assert.deepEqual(errors,[]);
 console.log('passed');
}finally{await b.close()}
