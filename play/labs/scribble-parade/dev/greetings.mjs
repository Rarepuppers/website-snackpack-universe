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
  for(const {id} of list.pals){
    const shot=await page.evaluate(async id=>{
      const {kit}=await import('./kits.js'),{wearable}=await import('./paint.js'),{dress}=await import('./toy.js');
      const w=game.world,k=await kit(id),paint=document.createElement('canvas');
      paint.width=paint.height=1024;
      let picture;
      for(const tier of ['lite','toy']){
        const pal=dress(k[tier],wearable({paint},k),w);
        pal.character=id;pal.stuck=[];w.setPals([pal]);w.held=true;
        w.pitchTo=w.pitch=.18;w.camera.fov=30;w.camera.updateProjectionMatrix();w.update(.02);pal.do("hello");
        for(let i=0;i<52;i++){
          pal.update(.03,()=>{});
          pal.group.updateMatrixWorld(true);
          for(const bone of Object.values(pal.bones))if(!bone.matrixWorld.elements.every(Number.isFinite))throw Error(id);
          if(i===18 && tier==='toy')picture=w.photo(w.data.sky,480).toDataURL();
        }
        if(pal.act)throw Error(id+' greeting did not settle');
      }
      return picture;
    },id);
    fs.writeFileSync(path.join(out,id+'.png'),Buffer.from(shot.split(',')[1],'base64'));
  }
  if(errors.length)throw Error(errors.join('\n'));
  console.log(list.pals.length+' greetings on both rigs passed');
} finally{await browser.close()}
