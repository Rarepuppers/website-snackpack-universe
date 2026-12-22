// Run in the game folder with PLAYWRIGHT_HOME set to the website checkout.
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const {chromium}=createRequire(path.resolve(process.env.PLAYWRIGHT_HOME||'.','x.js'))('playwright');
const out=process.argv[2];
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({args:['--use-angle=metal','--enable-gpu']});
try {
  const page=await browser.newPage({viewport:{width:768,height:768}});
  const list=JSON.parse(fs.readFileSync('catalogue.json'));
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))});
  await page.route('http://localhost/**',route=>{
    const name=new URL(route.request().url()).pathname.slice(1)||'index.html';
    return route.fulfill({path:path.resolve(name)});
  });
  await page.goto('http://localhost/?dev');
  await page.waitForFunction('window.game');
  async function snap(name,data){
    fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(data.split(',')[1],'base64'));
  }
  for(const {id} of list.gifts){
    const data=await page.evaluate(async id=>{
      const k=await (await import('./gifts.js')).giftKit(id);
      for(const [r,v] of Object.entries(k.meta.regions))if(+r && v.area<1500)throw Error(id+' region '+r+' too small');
      return k.ink.toDataURL();
    },id);
    await snap('gift-'+id,data);
  }
  for(const {id} of list.places){
    const data=await page.evaluate(async id=>{
      const w=game.world;
      await game.setPlace(id);
      w.pitchTo=w.pitch=.32; w.camera.fov=42; w.camera.updateProjectionMatrix(); w.update(.03);
      const card=w.photo(w.data.sky,768).toDataURL(); for(const prop of w.props){w.prop(prop); w.moveProp(prop,.01,0)} w.kernels.forEach(k=>k.life=0);
      return card;
    },id);
    await snap('card-'+id,data);
  }
  for(const [i,{id}] of list.pals.entries()){
    const pictures=await page.evaluate(async ({id,place})=>{
      const w=game.world;
      await game.setPlace(place);
      w.pitchTo=w.pitch=.18; w.camera.fov=30; w.camera.updateProjectionMatrix();
      const k=await (await import('./kits.js')).kit(id);
      const {wearable}=await import('./paint.js'),{dress}=await import('./toy.js');
      const paint=document.createElement('canvas');paint.width=paint.height=1024;
      const ctx=paint.getContext('2d'), px=ctx.createImageData(1024,1024);
      const colours={...k.meta.accents};
      if(id==='corgi')Object.assign(colours,{1:'#f68b39',11:'#f68b39',14:'#f68b39',16:'#f68b39',3:'#f68b39',5:'#f68b39'});
      const lut=Object.fromEntries(Object.entries(colours).map(([n,c])=>[n,[...c.slice(1).match(/../g).map(v=>parseInt(v,16)),255]]));
      const counts=new Uint32Array(32);
      k.ids.forEach((r,i)=>{counts[r]++;if(lut[r])px.data.set(lut[r],4*i)});
      for(const [r,v] of Object.entries(k.meta.regions))if(counts[r]!==v.area)throw Error(id+' area mismatch '+r);
      ctx.putImageData(px,0,0);
      const result={};
      for(const tier of ['lite','toy']){
        const pal=dress(k[tier],wearable({paint},k),w);
        pal.stuck=[];pal.special=game.list.pals.find(p=>p.id===id)?.special;
        w.setPals([pal]);w.held=true;
        for(const [view,yaw] of Object.entries(tier==='toy'?{front:0,side:1.22,rear:3.14159}:{guest:0})){
          w.yawTo=w.yaw=yaw;w.update(.02);result[view]=w.photo(w.data.sky,768).toDataURL();
        }
        for(const a of ['wave','munch','dance','spin']){pal.do(a);w.update(.03)}
      }
      ctx.drawImage(k.ink,0,0);result.paint=paint.toDataURL();
      return result;
    },{id,place:list.places[i%4].id});
    for(const [view,url] of Object.entries(pictures))await snap(id+'-'+view,url);
    console.log(id);
  }
  if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close()}
