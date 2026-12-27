// Browser checks with real pixels, at phone size (844 x 390).
//   PLAYWRIGHT_HOME=<website checkout with node_modules> node dev/check-hunts.mjs [clues|visible|authored|world|tour|tour-play|errands|cuckoos|stage|density|art|journey|play|secrets|pond|jetty|shots|daily|perf|perf-count|all] [seeds]
// Results are meaningful for size, cover and draw counts. Frame times here are
// software-rendered: use ?perf=20 on a phone for speed.
import { isDeepStrictEqual } from 'node:util';
import { bakery, placeById } from '../data/places.js';
import { localSecrets } from '../data/secret-clues.js';
import { makeHunt } from '../crowd.js';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '..');
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT_HOME || path.resolve(root, '../../..'), 'package.json'))('@playwright/test');
const mode = process.argv[2] || 'all', seeds = +process.argv[3] || 10, out = process.env.WH_OUT || path.join(here, 'out');
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2', '.webp': 'image/webp', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4' };
const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}/`;
const selected=placeById(process.env.WH_PLACE);
const home=base+(selected.free?'':'g3a.html');
function href(query='') {
  if (selected.free) return base+query;
  return home+'?place='+selected.id+(query?'&'+query.slice(1):'');
}
const gpuArgs = process.env.WH_METAL==='1' ? ['--enable-gpu','--use-angle=metal']
  : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({args:gpuArgs});
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const errors = [];
async function open(query = '', ctx = context) { const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push(m.text()+ ' '+m.location().url); }); await p.goto(href(query)); await p.waitForFunction(() => window.WhosHiding); await p.waitForTimeout(500); return p; }
let fails = 0; const say = (ok, name, note = '') => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', name, note); };
if(mode==='clues'){
  const p=await open('?world=bakery-hills');
  await p.evaluate(()=>{
    const s=JSON.parse(localStorage.whoshiding_save_v1);
    s.practice={camera:{x:0,z:0,scale:76},clock:100,hunt:{found:[0,2],doneAt:null}};
    s.best[1]=3;
    localStorage.whoshiding_save_v1=JSON.stringify(s);
  });
  await p.reload();
  await p.locator('[data-a=practice]').tap();
  await p.waitForSelector('#tray button');
  say(await p.locator('#tray button:disabled').count()===2,'completed practice cards cannot repeat clues');
  await p.locator('#compass').tap();
  say(/parcel/.test(await p.innerText('#clue')),'practice compass skips both found targets');
  await p.goto(base+'?hunt=2');
  await p.waitForFunction(()=>window.WhosHiding?.state().playing);
  await p.locator('#menu').tap();
  await p.evaluate(()=>{
    const {made}=WhosHiding.state();
    const id=made.targets.find(id=>made.figures[id].look==='foxy');
    const s=JSON.parse(localStorage.whoshiding_save_v1);
    s.picnicV1={active:true,invited:true,found:['biscuit','bunny']};
    s.now.hunt.found=[id];
    localStorage.whoshiding_save_v1=JSON.stringify(s);
  });
  await p.goto(base);
  await p.locator('[data-a=resume]').first().tap({timeout:5000});
  await p.locator('.paw').tap();
  say(/sunflower hat/.test(await p.innerText('.picnic h2')),'orchard skips Foxy when found before the picnic');
  await p.close();
}
if(mode==='world'){
  fs.mkdirSync(out,{recursive:true});
  const p=await open();
  p.setDefaultTimeout(12000);
  const tap=s=>p.locator(s).first().tap();
  const capture=async name=>{
    await p.waitForTimeout(250);
    await p.screenshot({path:path.join(out,name+'.png')});
  };
  await tap('[data-a=places]');
  await tap('[data-town=chilli-ridge]');
  await tap('.wm-go');
  say(await p.locator('#title').textContent()==='Full Game required','protected town');
  await tap('[data-a=back]');
  await tap('.wm-toggle');
  await p.goto(base+'g3a.html?world');
  await p.waitForSelector('.wm-hide');
  await tap('.wm-toggle');
  await tap('[data-town=honey-harbour]');
  await capture('travel');
  for(const [width,height] of [[568,320],[390,844],[844,390]]){
    await p.setViewportSize({width,height});
    await capture(width);
    say(await p.locator('.wm-go').evaluate(b=>{
      const r=b.getBoundingClientRect();
      return r.bottom<=innerHeight && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b;
    }),'travel button reachable at '+width);
  }
  // Traverse each undirected road at least once, including the return trip.
  for(const id of ['honey-harbour','snackville','chilli-ridge','bakery-hills','snackville','honey-harbour','chilli-ridge']){
    await tap('[data-town='+id+']');
    await capture(id);
    await tap('.wm-go');
    await p.waitForSelector('.district-card');
    await tap('[data-a=back]');
    say(await p.locator('[data-town='+id+']').getAttribute('aria-pressed')==='true','arrived in '+id);
  }
  await tap('.wm-list');
  await tap('[data-place=bakery-hills]');
  await p.waitForSelector('.district-card');
  await p.goto(base+'storybook/index.html');
  await tap('#places');
  await tap('[data-town=honey-harbour]');
  await tap('.wm-go');
  await p.waitForSelector('#chapters[open]');
  say(await p.locator('#chapter-list a:visible').count()===2,'only harbour chapters');
  await tap('#chapters button[type=button]');
  await tap('.wm-list');
  say(await p.locator('#chapter-list a:visible').count()===6,'all chapters');
  await p.close();
}
if(mode==='tour-play' && selected.free){
  fs.mkdirSync(out,{recursive:true});
  const p=await open('?hunt=tour');
  const ready=()=>p.waitForFunction(()=>window.WhosHiding?.state().playing);
  await ready();
  const ids=await p.evaluate(()=>{const {made}=WhosHiding.state();return [made.golden,...made.targets]});
  for(const [index,id] of ids.entries()){
    const pt=await p.evaluate(id=>{
      const {view,state}=WhosHiding,f=state().made.figures[id];
      Object.assign(view.view,{x:f.x,z:f.z-.35,scale:110});view.clampView();
      return view.toScreen(f.x,f.y+(f.kind==='golden'?.13:.27),f.z);
    },id);
    await p.touchscreen.tap(pt.x,pt.y);
    const found=await p.evaluate(id=>{
      const {hunt}=WhosHiding.state();
      return id===hunt.golden?hunt.goldenFound:hunt.found.includes(id);
    },id);
    say(found,'tap '+id);
    if(index===2){
      await p.goto(base);
      await p.locator('[data-a=resume]').first().tap();
      await ready();
      say(await p.evaluate(()=>{const {hunt,made}=WhosHiding.state();return made.count===1500 && hunt.found.length===2 && hunt.goldenFound}),'resume 2/30 plus golden');
    }
  }
  await p.getByText('Hunt complete',{exact:true}).waitFor({timeout:4000});
  await p.screenshot({path:out+'/result.png'});
  await p.getByText('Back to districts').tap();
  await p.screenshot({path:out+'/districts.png'});
  say(await p.locator('[data-a=tour]').isVisible(),'tour on district screen');
  await p.locator('[data-a=hunt]').first().tap();
  await ready();
  say(await p.evaluate(()=>WhosHiding.state().made.count===300 && !WhosHiding.place.tour),'returns to original hunt');
  await p.close();
}
if(mode==='tour'){
  fs.mkdirSync(out,{recursive:true});
  const p=await open('?hunt=tour');
  await p.waitForFunction(()=>window.WhosHiding.state().playing);
  const snap=label=>p.screenshot({path:out+'/'+selected.id+'-'+label+'.png'});
  const stats=await p.evaluate(()=>{
    const {view,state}=window.WhosHiding,{made}=state();
    const rows=[];
    for(const x of [-22,-12,0,12,22]){
      Object.assign(view.view,{x,z:0,scale:view.minScale()});
      view.clampView();view.render();
      rows.push(view.stats());
    }
    const zones=[0,0,0];
    for(const id of made.targets){
      const {x}=made.figures[id];
      zones[x< -10?0:x<10?1:2]++;
    }
    return {count:made.count,zones,peak:Math.max(...rows.map(r=>r.triangles)),calls:Math.max(...rows.map(r=>r.calls))};
  });
  say(stats.count===1500 && stats.zones.every(n=>n===10) && stats.peak<=250000 && stats.calls<120,'tour budgets',JSON.stringify(stats));
  await p.locator('#atlas-button').tap();
  await snap('map');
  const signs=p.locator('#atlas .sign');
  say(await signs.count()===3 && await signs.first().isVisible(),'district signs');
  say(await p.locator('#atlas').evaluate(d=>{
    const c=d.querySelector('canvas');
    return getComputedStyle(d,'::backdrop').backdropFilter==='none' && c.width>=2*c.clientWidth;
  }),'sharp map and backdrop');
  await p.locator('#signs').tap();
  await p.locator('#close-atlas').tap();
  await p.locator('#atlas-button').tap();
  say(await signs.first().isHidden() && await p.locator('#atlas nav button').first().isVisible(),'labels off keeps travel');
  await p.locator('#signs').tap();
  await signs.first().tap();
  say(await p.evaluate(()=>WhosHiding.view.view.x===-20),'west travel');
  const checks=await p.evaluate(()=>{
    const {view,state}=WhosHiding,{made}=state();
    const bad=[];
    for(const id of [...made.targets,made.golden]){
      const f=made.figures[id];
      const m=view.measure(f,110);
      Object.assign(view.view,{x:f.x,z:f.z-.35,scale:110});
      view.clampView();
      const pt=view.toScreen(f.x,f.y+.27,f.z);
      const hit=view.around(pt.x,pt.y,28).some(c=>c.key===id);
      if(!hit||m.share<.4||Math.min(m.w,m.h)<24||document.elementFromPoint(pt.x,pt.y)?.id!=='view')
        bad.push({id,...m,hit,x:f.x,z:f.z,pt});
    }
    return bad;
  });
  say(!checks.length,'all 31 targets visible and reachable',JSON.stringify(checks));
  await p.close();
}
if(mode==='errands'){
  const {errandFor}=await import('../errands.js');
  const route=errandFor(selected);
  fs.mkdirSync(out,{recursive:true});
  const p=await open('?hunt=3');
  const ready=()=>p.waitForFunction(()=>window.WhosHiding?.state().playing);
  await ready();
  const counter=p.locator('#task');
  await counter.click();
  say((await p.locator('#clue').textContent()).includes(route.steps[0].clue),'route clue');
  for(const [n,i] of [2,0,0,1,2].entries()){
    const step=route.steps[i];
    const pt=await p.evaluate(({x,y,z,name})=>{
      const {view}=window.WhosHiding;
      Object.assign(view.view,{x,z:name==='signal'?-13:z-.7,scale:96});
      view.clampView();
      if(name==='letter') return view.toScreen(x,2.15,z+1.39);
      if(name==='signal') return view.toScreen(x,3.56,z);
      return view.toScreen(x,y,z);
    },step);
    await p.touchscreen.tap(pt.x,pt.y);
    await p.waitForTimeout(400);
    const expected=[0,1,1,2,3][n];
    say((await counter.textContent()).includes(expected+'/3'),step.name+' step '+expected,JSON.stringify(pt));
    if(n===1 || n>=3) await p.screenshot({path:out+'/'+step.name+'-done.png'});
    if(n===1){
      await p.reload();
      await ready();
      say((await counter.textContent()).includes('1/3'),'saved first step');
    }
  }
  say((await p.locator('#clue').textContent()).includes(route.finish),'finale');
  say(await p.evaluate(()=>{
    const {hunt}=window.WhosHiding.state();
    return !hunt.found.length && !hunt.gags.length && !hunt.wrong && !hunt.hints && !hunt.goldenFound;
  }),'scoring unchanged');
  await p.evaluate(()=>{
    const key=document.body.dataset.edition==='g3a'?'whoshiding_g3a_v1':'whoshiding_save_v1';
    const save=JSON.parse(localStorage.getItem(key));
    save.settings.calm=true;
    localStorage.setItem(key,JSON.stringify(save));
  });
  await p.reload();
  await ready();
  say((await counter.textContent()).includes('3/3'),'saved finale');
  await p.close();
}
if(mode==='cuckoos'){
  const {windowsFor}=await import('../cuckoos.js');
  fs.mkdirSync(out,{recursive:true});
  const homes=windowsFor(selected);
  const p=await open('?hunt=4');
  const count=()=>p.locator('#flock').textContent();
  const ready=()=>p.waitForFunction(()=>window.WhosHiding?.state().playing);
  await ready();
  await p.locator('#flock').click();
  say((await p.locator('#clue').textContent()).includes(homes[0].clue),'first clue');
  for(const [step,i] of [1,1,0,2].entries()){
    if(step===1){
      await p.evaluate(()=>{const key=document.body.dataset.edition==="g3a"?"whoshiding_g3a_v1":"whoshiding_save_v1";const s=JSON.parse(localStorage.getItem(key));s.settings.calm=true;localStorage.setItem(key,JSON.stringify(s));});
      await p.reload();
      await ready();
      say((await count()).includes('1/3'),'progress after reload');
    }
    const pt=await p.evaluate(w=>{
      const {view}=window.WhosHiding;
      Object.assign(view.view,{x:w.x,z:-12,scale:56});
      view.clampView();
      return view.toScreen(w.x,w.y,w.z+.2*w.scale);
    },homes[i]);
    await p.touchscreen.tap(pt.x,pt.y);
    await p.waitForTimeout(650);
    const label=await count();
    say(label.includes([1,1,2,3][step]+'/3'),selected.id+' window '+i,JSON.stringify({label,pt}));
    if(step===0) await p.screenshot({path:out+'/'+selected.id+'-bird.png'});
  }
  await p.locator('#flock').click();
  say((await p.locator('#clue').textContent()).includes('choir complete'),'choir replay');
  say(await p.evaluate(()=>{
    const {hunt}=window.WhosHiding.state();
    return !hunt.found.length && !hunt.gags.length && !hunt.wrong && !hunt.hints && !hunt.goldenFound;
  }),'windows preserve score');
  await p.close();
}
if (mode === 'all' || mode === 'visible') {
  const p = await open('?hunt=1'), table = {};
  for (const count of [150, 300, 600]) for (const id of [1, 2, 3, 4, 'daily']) {
    const r = await p.evaluate(({ count, id, seeds }) => {
      const { view, place, makeHunt } = window.WhosHiding, res = [];
      for (let s = 0; s < seeds; s++) { const m = makeHunt(place, id, s, count); view.setCrowd(m.figures); for (const t of [...m.targets, m.golden]) { const f = m.figures[t]; res.push({ seed: s, what: f.kind === 'npc' ? `npc/${f.head}/${f.held}` : `${f.kind}/${f.look}`, est: m.seen[t], ...view.measure(f, 125), defaultShare:view.measure(f,56).share, minScale: view.minScale() }); } }
      return res;
    }, { count, id, seeds });
    const bad = r.filter(x => Math.min(x.share,x.defaultShare)<.4), small = r.filter(x => Math.min(x.w,x.h)<24), shares = r.map(x => x.share).sort((a, b) => a - b);
    table[`${count} / ${id}`] = { targets: r.length, 'worst share': +Math.min(shares[0],...r.map(x=>x.defaultShare)).toFixed(2), 'median share': +shares[shares.length >> 1].toFixed(2), 'under 40%': bad.length, 'too small': small.length, 'median px tall, whole map': Math.round(r.map(x => x.h * x.minScale / 125).sort((a, b) => a - b)[r.length >> 1]) };
    for (const x of [...bad, ...small].slice(0, 4)) console.log('  problem', count, id, JSON.stringify(x));
    if (bad.length || small.length) fails++;
  }
  console.table(table); await p.close();
}
if (mode==='journey' || mode==='all') {
  fs.mkdirSync(out,{recursive:true});
  const ctx=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const p=await open('?hunt=4',ctx);
  const key=selected.free?'whoshiding_save_v1':'whoshiding_g3a_v1';
  const snapshot=()=>p.evaluate(key=>JSON.parse(localStorage[key]),key);
  const progress=s=>selected.free?s:s.regions[selected.id];
  await p.tap('#menu');
  const before=await snapshot();
  progress(before).best={1:1,2:1,3:1};
  before.settings.calm=true;
  await p.evaluate(({key,before})=>localStorage.setItem(key,JSON.stringify(before)),{key,before});
  await p.reload();
  await p.waitForFunction(()=>window.WhosHiding?.state().playing);
  const capture=async name=>{
    for(const [width,height] of [[568,320],[1024,768],[844,390]]){
      await p.setViewportSize({width,height});
      await p.waitForTimeout(150);
      await p.screenshot({path:path.join(out,selected.id+'-'+name+'-'+width+'.png')});
      say(await p.evaluate(()=>[...document.querySelectorAll('#sheet button')].every(b=>b.getBoundingClientRect().right<=innerWidth+1 && b.getBoundingClientRect().left>=-1 && b.getBoundingClientRect().bottom<=innerHeight+1)),name+' fits '+width);
    }
  };
  const tapFigure=async bonus=>{
    const pt=await p.evaluate(bonus=>{
      const {view,state}=window.WhosHiding,{hunt,made}=state();
      // Seed a near-clear, then use the normal touch path for the last find.
      if (!bonus) hunt.found=made.targets.slice(0,-1);
      const f=made.figures[bonus?made.golden:made.targets.at(-1)];
      Object.assign(view.view,{x:f.x,z:f.z,scale:115});view.clampView();
      return view.toScreen(f.x,f.y+(bonus ? .14 : .25),f.z);
    },bonus);
    await p.waitForTimeout(250);
    await p.touchscreen.tap(pt.x,pt.y);
    await p.waitForTimeout(350);
  };
  await tapFigure(false);
  await p.waitForSelector('[data-a=explore]',{timeout:4000});
  say(progress(await snapshot()).best[4]===2,'two stars before bonus');
  await capture('clear');
  const camera=()=>p.evaluate(()=>{const {view,state}=window.WhosHiding;return [view.view.x,view.view.z,view.view.scale,state().hunt.doneAt]});
  const atClear=await camera();
  await p.tap('[data-a=explore]');
  say(isDeepStrictEqual(atClear,await camera()) && await p.isHidden('#compass') && await p.isHidden('#tray'),'exploration retains camera and clear');
  await tapFigure(true);
  const after=await snapshot();
  say(after.now===null && progress(after).best[4]===3,'bonus raises best without new resume');
  await p.tap('#menu');await p.tap('[data-a=on]');await p.tap('#results');
  say(await p.isVisible('[aria-label="3 of 3 stars"]'),'return to same updated result');
  await p.tap('[data-a=postcard]');
  await capture('postcard');
  await p.tap('[data-a=visit]');
  say(await p.locator('#title').textContent()===selected.short,'visit host district list');
  await p.goto(home);
  await p.tap('[data-a=stickers]');
  await p.tap('[data-a=sticker-place][data-place="'+selected.id+'"]');
  await p.tap('[data-a=postcard]');
  say(await p.locator('.party img').evaluateAll(images=>images.length===3&&images.every(img=>img.naturalWidth>0)),'postcard survives reload');
  await ctx.close();
}
if (mode==='art') {
  fs.mkdirSync(out,{recursive:true});
  const ctx=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const p=await ctx.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  const shot=name=>p.screenshot({path:path.join(out,name+'.png')});
  for (const [place,id,labels] of [
    ['bakery-hills',1,[]],['snackville',3,['Mail bundle','Major Merriweather']],['snackville',4,['Tall gift']]
  ]) {
    await p.goto(base+'g3a.html?art=1&place='+place+'&hunt='+id);
    await p.waitForFunction(()=>window.WhosHiding?.state().playing);
    await p.waitForTimeout(550);
    const name=place+'-art-'+id;
    await shot(name);
    for (const [width,height] of [[568,320],[1024,768],[844,390]]) {
      await p.setViewportSize({width,height});
      await p.waitForTimeout(300);
      if (width!==844) await shot(name+'-'+width);
    }
    const check=await p.evaluate(()=>{
      const {view,state,place}=window.WhosHiding,{made}=state();
      const {calls,triangles}=view.stats();
      const bad=[...made.targets,made.golden].filter(id=>{
        const f=made.figures[id], max=view.measure(f,125);
        return max.w<24||max.h<24||max.share<.4||view.measure(f,56).share<.4;
      });
      return {calls,triangles,bad,budget:place.districts[made.huntId-1].budget};
    });
    say(!check.bad.length && check.calls<120 && check.triangles<=check.budget,name,JSON.stringify(check));
    for(const label of labels) {
      const card=p.getByRole('button',{name:new RegExp('^'+label)});
      await card.tap();
      say((await p.locator('#clue').textContent()).startsWith(label),label+' clue');
      const pt=await p.evaluate(()=>{
        const {view,state}=window.WhosHiding,{hunt,made}=state();
        const f=made.figures[made.targets.find(id=>!hunt.found.includes(id))];
        Object.assign(view.view,{x:f.x,z:f.z,scale:125});
        view.clampView();
        return {...view.toScreen(f.x,f.y+.21,f.z),id:f.id};
      });
      await p.waitForTimeout(400);
      await shot(label.replace(' ','-'));
      await p.touchscreen.tap(pt.x,pt.y);
      say(await p.evaluate(id=>window.WhosHiding.state().hunt.found.includes(id),pt.id),label+' tap');
    }
    if (id===1) {
      await p.evaluate(()=>{
        const {view}=window.WhosHiding;
        Object.assign(view.view,{x:-2.8,z:-2.4,scale:113});view.clampView();
      });
      await p.waitForTimeout(450);
      await shot('stage');
      await p.evaluate(()=>{
        const {view}=window.WhosHiding;
        const box=document.createElement('div');
        box.style='position:fixed;inset:0;z-index:99;background:#fff;display:flex;align-items:center;justify-content:center;gap:10px';
        for (const look of ['cat','puppy','goose','hen']) {
          const img=new Image();img.src=view.portrait({kind:'animal',look,colour:0});box.append(img);
        }
        document.body.append(box);
      });
      await p.waitForTimeout(200);
      await shot('animals');
    }
    say(await p.evaluate(()=>!localStorage.whoshiding_save_v1 && !localStorage.whoshiding_g3a_v1),'review saves isolated');
  }
  for(const suffix of ['?art=1','']) {
    await p.goto(base+'storybook/honey-harbour-grand.html'+suffix);
    await p.waitForFunction(()=>document.querySelector('#art').naturalWidth===3272);
    const cards=await p.locator('#tray button').evaluateAll(items=>items.map(b=>b.ariaLabel.split('.')[0]));
    say(cards.join('|')===(suffix?'Captain Comb|Pink spiral shell|Corgi-on-the-Cob|Boat painter|Life ring':
      'Captain Comb|Pink spiral shell|Corgi-on-the-Cob|Model sailboat|Foxy-Lox'),'Harbour opening '+suffix,cards.join(', '));
    await shot(suffix?'harbour-art':'harbour-original');
  }
  await ctx.close();
}
if (mode==='density') {
  fs.mkdirSync(out,{recursive:true});
  const ctx=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  for (const id of [1,2,3,4]) {
    const p=await open('?hunt='+id,ctx);
    const numbers=await p.evaluate(()=>{
      const {view,state}=window.WhosHiding, {made}=state();
      const centres=made.figures.map(f=>view.toScreen(f.x,f.y+.28,f.z));
      const framed=centres.filter(({x,y})=>x>=0 && x<844 && y>=0 && y<390);
      const spacing=centres.map(a=>Math.min(...centres.filter(b=>b!==a).map(b=>Math.hypot(a.x-b.x,a.y-b.y)))).sort((a,b)=>a-b);
      const {calls,triangles}=view.stats();
      const checks=[...made.targets,made.golden].map(id=>{
        const f=made.figures[id], full=view.measure(f,125);
        return {side:Math.min(full.w,full.h),share:Math.min(full.share,view.measure(f,56).share)};
      });
      return {count:centres.length,opening:framed.length,medianPx:+spacing[Math.floor(spacing.length/2)].toFixed(1),
        tightPct:Math.round(100*spacing.filter(n=>n<24).length/spacing.length),
        worst:Math.min(...checks.map(c=>c.share)),smallest:Math.min(...checks.map(c=>c.side)),calls,triangles};
    });
    say(numbers.worst>=.4 && numbers.smallest>=24 && numbers.calls<120 && numbers.triangles<=selected.districts[id-1].budget,
      selected.id+' '+id,JSON.stringify(numbers));
    await p.screenshot({path:path.join(out,selected.id+'-'+id+'.png')});
    await p.close();
  }
  await ctx.close();
}
if(mode==='authored'||mode==='all') {
  const p=await open('?hunt=1');
  for(const [index,district] of selected.districts.entries()) {
    const result=await p.evaluate(({id,count})=>{
      const {view,place,makeHunt}=window.WhosHiding;
      const m=makeHunt(place,id,0,count);
      view.setCrowd(m.figures);
      const checks=[...m.targets,m.golden].map(id=>{
        const f=m.figures[id];
        const max=view.measure(f,125);
        return {id,kind:f.kind,w:max.w,h:max.h,visible:Math.min(max.share,view.measure(f,56).share)};
      });
      return {count:m.count,minimum:Math.min(...checks.map(c=>c.visible)),
        bad:checks.filter(c=>c.visible<.4||Math.min(c.w,c.h)<24)};
    },{id:index+1,count:district.count});
    say(result.count===district.count&&result.bad.length===0,'authored '+district.name,JSON.stringify(result));
  }
  await p.close();
}
// The next 365 Daily hunts from 10 December 2026. Slow, so it is not in `all`.
if (mode === 'daily') {
  const p = await open('?hunt=1');
  for (const [id,total] of [['daily',365],['shuffle',50]]) {
  let n = 0, worst = 1, peak=0, calls=0;
  for (let d = 0; d < total; d++) {
    const date = new Date(Date.UTC(2026, 11, 10 + d)).toISOString().slice(0, 10);
    const r = await p.evaluate(({date,id,d}) => {
      const {view,place,makeHunt,dailySeed}=window.WhosHiding;
      const m=makeHunt(place,id,id==='daily'?dailySeed(date):d,600);
      view.setCrowd(m.figures);
      view.render();
      const budget=view.stats();
      return {budget,targets:[...m.targets,m.golden].map(t=>({what:`${m.figures[t].kind}/${m.figures[t].look??''}`,...view.measure(m.figures[t],125)}))};
    },{date,id,d});
    if ((d+1)%50===0) console.log(selected.id,id,d+1,'of',total);
    peak=Math.max(peak,r.budget.triangles); calls=Math.max(calls,r.budget.calls);
    for (const x of r.targets) { n++; worst = Math.min(worst, x.share); if (x.share < .4 || Math.min(x.w,x.h)<24) { fails++; console.log('FAIL', id, id==='daily'?date:d, JSON.stringify(x)); } }
  }
  say(fails === 0 && peak<=250000 && calls<120, id+' hunts', `${n} targets, least visible ${(worst*100).toFixed(0)}%, peak ${peak} triangles and ${calls} calls`);
  }
  await p.close();
}
for (const pilot of ['jetty','pond']) {
  if (mode!==pilot && !(mode==='all' && selected.free)) continue;
  const jetty=pilot==='jetty';
  const key='whoshiding_'+pilot+'_review_v1';
  const eventId=jetty?'honey-harbour:dropped-chip':'bakery-hills:lost-spoon';
  const completed=jetty?'shared':'returned';
  const actor=jetty?[-4.8,.32,-3.45]:[-6.8,.74,1.3];
  const detail=jetty?[-4.14,.55,-2.98]:[-6.22,.84,1.49];
  fs.mkdirSync(out,{recursive:true});
  for (const calm of [false,true]) {
    const ctx = await browser.newContext({viewport:calm?{width:568,height:320}:{width:844,height:390},hasTouch:true,isMobile:true});
    const p = await ctx.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(({calm,key})=>{
      if (!localStorage[key]) localStorage[key]=JSON.stringify({
        rev:1,contentRev:3,secrets:calm?['duckpond']:[],
        regions:{'honey-harbour':{secrets:calm?['gull']:[],best:{},collection:[],shuffle:0}},settings:{calm,muted:calm,left:calm,kid:calm}
      });
    },{calm,key});
    const load = async url=>{
      await p.goto(base+url);
      await p.waitForFunction(()=>window.WhosHiding?.state().playing);
    };
    const saved = ()=>p.evaluate(k=>JSON.parse(localStorage[k]),key);
    const stage = async()=> (await saved()).now.events?.[eventId];
    const focus = async (x,z,scale)=>{
      await p.evaluate(pose=>{
        const {view}=window.WhosHiding;
        Object.assign(view.view,pose);
        view.clampView();
      },{x,z,scale});
      await p.waitForTimeout(250);
    };
    const point = (x,y,z)=>p.evaluate(([x,y,z])=>{
      const pt=window.WhosHiding.view.toScreen(x,y,z);
      return [pt.x,pt.y];
    },[x,y,z]);
    const shot = name=>p.screenshot({path:path.join(out,pilot+'-'+name+(calm?'-calm':'')+'.png')});
    const url='g3a.html?'+pilot+'=1&hunt=1'+(jetty?'&place=honey-harbour':'');
    await load(url);
    say(await stage()==='ready','old save starts ready');
    await focus(actor[0],actor[2],calm?56:125);
    await shot('ready');
    const trigger=await point(...actor);
    if (jetty) {
      await p.touchscreen.tap(...await point(-4.14,.26,-2.98));
      say(await stage()==='ready','bucket alone cannot earn a secret');
    }
    await p.touchscreen.tap(...(jetty && !calm ? await point(-4.418,.45,-3.33) : trigger));
    await p.waitForFunction(()=>window.WhosHiding.state().hunt.gags.length===1,null,{timeout:5000});
    await p.waitForTimeout(800);
    await shot('reveal');
    if (!calm) {
      const visible=await p.evaluate(()=>{
        const {view,state}=window.WhosHiding, {made}=state();
        return [...made.targets,made.golden].every(id=>{
          const f=made.figures[id], full=view.measure(f,125);
          return full.w>=24 && full.h>=24 && full.share>=.4 && view.measure(f,56).share>=.4;
        });
      });
      say(visible,'required targets and gold still readable');
    }
    say(await stage()==='revealed',pilot+' reveals item');
    await p.touchscreen.tap(...trigger);
    say(await stage()==='revealed','repeat tap keeps item');
    await load(url);
    say(await stage()==='revealed','reload restores discovery');
    const item=await point(...detail);
    const cdp=await ctx.newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:item[0],y:item[1]}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    say(await stage()==='revealed','cancel does not collect');
    await p.mouse.move(...item);
    await p.mouse.down();
    await p.mouse.move(item[0]+40,item[1]+20,{steps:4});
    await p.mouse.up();
    say(await stage()==='revealed','drag does not collect');
    await load(url);
    await p.touchscreen.tap(...await point(...detail));
    say(await stage()===completed,'second tap finishes discovery');
    const s=await saved();
    say((jetty?s.regions['honey-harbour']:s).secrets.length===1 && s.now.hunt.gags.length===1 && !s.now.hunt.wrong &&
      !s.now.hunt.hints && !s.now.hunt.found.length && !s.now.hunt.goldenFound,'exactly one secret and unchanged scoring');
    await load(url);
    await focus(...(jetty?[-4.42,-3.25,125]:[-2,-3.4,125]));
    await shot(jetty?'shared':'pie');
    say(await stage()===completed,'reload keeps final pose');
    const stats=await p.evaluate(()=>window.WhosHiding.view.stats());
    say(stats.calls<120 && stats.triangles<160000,pilot+' render budget',JSON.stringify(stats));
    await load(url.replace('hunt=1','hunt=2'));
    say(!await stage(),'other districts excluded');
    await load('g3a.html?hunt=1');
    say(await p.evaluate(()=>JSON.parse(localStorage.whoshiding_g3a_v1).now.events?.['bakery-hills:lost-spoon']==='ready' &&
      !localStorage.whoshiding_save_v1),'standard hunt includes the pond and keeps review progress isolated');
    await ctx.close();
  }
}
if (['all','play','secrets'].includes(mode)) {
  fs.mkdirSync(out,{recursive:true});
  for (const district of selected.districts) {
    const options = localSecrets(selected,district.bounds,[]);
    const expected = selected.gags.filter(({prop:[,x,z]}) => {
      const b = district.bounds;
      return x>=b.x0 && x<=b.x1 && z>=b.z0 && z<=b.z1;
    }).map(g=>g.id);
    say(isDeepStrictEqual(options.map(o=>o.id).sort(),expected.sort()) &&
      localSecrets(selected,district.bounds,expected).length===0, district.name+' local clues',expected.length);
  }
  const page = await open('?hunt=4');
  const options = localSecrets(selected,selected.bounds,[]);
  const messages = new Set();
  for (const option of options) {
    await page.tap('#secrets');
    messages.add(await page.locator('#clue').textContent());
    await page.locator('#clue img').evaluate(img=>img.decode());
  }
  say(messages.size===selected.gags.length && options.every(o=>messages.has(o.area+' · '+o.clue)),
    'every secret has a picture and distinct clue');
  await page.tap('#secrets');
  await page.waitForTimeout(300);
  await page.screenshot({path:path.join(out,selected.id+'-clue.png')});
  say(await page.evaluate(()=>window.WhosHiding.state().hunt.hints===0),'scenery clues cost no hints');
  await page.goto(home);
  await page.click('[data-a=stickers]');
  await page.click('[data-id="all-secrets"]');
  say(await page.getByText(/They count across hunts/).isVisible(),'locked secret sticker explains progress');
  await page.close();
}
if (['all','play','stage'].includes(mode) && selected.free) {
  const p=await open('?hunt=1');
  const point=await p.evaluate(()=>{
    const {view}=window.WhosHiding;
    Object.assign(view.view,{x:.2,z:-1.6,scale:120});
    view.clampView();
    return view.toScreen(.2,.35,-1.6);
  });
  await p.touchscreen.tap(point.x,point.y);
  await p.locator('#bubbles').getByText(/Fairground jig/).waitFor({timeout:4000});
  say(await p.evaluate(()=>{
    const {hunt}=window.WhosHiding.state();
    return !hunt.found.length && !hunt.gags.length && !hunt.wrong && !hunt.hints;
  }),'bandstand song preserves hunt score');
  await p.close();
}
if ((mode === 'all' || mode === 'play') && selected.free) {
  const p = await open('?hunt=1'+(selected.free?'&count=600':''));
  const aim = id => p.evaluate(id => { const { view, state } = window.WhosHiding, f = state().made.figures[id]; Object.assign(view.view, { x: f.x, z: f.z, scale: 110 }); view.clampView(); const s = view.toScreen(f.x, f.y + .25, f.z); return [s.x, s.y]; }, id);
  const state = () => p.evaluate(() => { const s = window.WhosHiding.state(); return { targets: s.made.targets, golden: s.made.golden, found: s.hunt.found, wrong: s.hunt.wrong, gold: s.hunt.goldenFound, gags: s.hunt.gags, playing: s.playing }; });
  const s0 = await state(); let missed = 0;
  // Nudge a target out from under the HUD before tapping it, as a player would.
  const tapAt = async id => { let [x, y] = await aim(id); const covered = await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id !== 'view', [x, y]); if (covered) { await p.evaluate(() => { window.WhosHiding.view.view.scale = 70; window.WhosHiding.view.clampView(); }); [x, y] = await p.evaluate(id => { const { view, state } = window.WhosHiding, f = state().made.figures[id]; const s = view.toScreen(f.x, f.y + .25, f.z); return [s.x, s.y]; }, id); } await p.touchscreen.tap(x, y); await p.waitForTimeout(120); };
  const npc = await p.evaluate(() => { const m = window.WhosHiding.state().made; return m.figures.find(f => f.kind === 'npc' && !m.targets.includes(f.id) && Math.abs(f.x) < 6 && Math.abs(f.z) < 5 && f.y === 0).id; });
  await tapAt(npc); say((await state()).wrong === 1, 'wrong tap counts');
  await p.getByRole('button',{name:'Mute game audio'}).tap();
  say(await p.locator('#mute').getAttribute('aria-pressed')==='true','quick mute updates its accessible state');
  await p.getByRole('button',{name:'Pause'}).tap();
  await p.getByRole('button',{name:'Settings',exact:true}).tap();
  say(await p.getByRole('checkbox',{name:'Mute game audio',exact:true}).isChecked(),'pause shares sound settings');
  await p.getByLabel('Find effects',{exact:true}).uncheck();
  await p.getByRole('button',{name:'Back',exact:true}).tap();
  await p.getByRole('button',{name:'Resume',exact:true}).tap();
  await p.getByRole('button',{name:'Mute game audio'}).tap();
  const settings=await p.evaluate(()=>JSON.parse(localStorage.whoshiding_save_v1).settings);
  say(!settings.muted&&settings.music===55&&settings.sound===85&&settings.haptic,'unmute keeps the mix and haptics');
  await p.getByRole('button',{name:'Compass hint'}).tap();
  await p.waitForTimeout(200);
  say(await p.evaluate(()=>window.WhosHiding.state().hunt.hints===1
    && document.querySelector('#clue').textContent.includes('of the district')),'compass gives a feature and broad map area');
  await tapAt(s0.golden); say((await state()).gold, 'golden snack');
  const g = await p.evaluate(() => { const { view, place } = window.WhosHiding, [, x, z] = place.gags[2].prop; Object.assign(view.view, { x, z, scale: 100 }); view.clampView(); const s = view.toScreen(x, .35, z); return [s.x, s.y]; }); await p.touchscreen.tap(...g); await p.waitForTimeout(150); say((await state()).gags.length === 1, 'gag');
  await p.tap('#secrets');
  say((await p.locator('#secrets').textContent()).includes('1/8') &&
    !(await p.locator('#clue').textContent()).includes('pond'),'skip collected scenery');
  for (const [index,id] of s0.targets.slice(0,-1).entries()) { await tapAt(id);
    if (!index) say(await p.locator('#find-feedback').textContent()===`✓ 1 of ${s0.targets.length} found`
      && await p.locator('#find-ring').isHidden(),'find gives a count when visual effects are off'); if (!(await state()).found.includes(id)) { missed++; console.log('  missed', id, await p.evaluate(id => JSON.stringify(window.WhosHiding.state().made.figures[id]), id)); } }
  say(missed === 0, 'every target can be tapped', `${s0.targets.length - 1} tried`);
  const saved = await p.evaluate(() => JSON.parse(localStorage.whoshiding_save_v1)); say(saved.now?.hunt.found.length === s0.targets.length - 1, 'a hunt in progress is saved');
  await p.goto(home); await p.waitForSelector('[data-a=resume]'); await p.tap('[data-a=resume]'); await p.waitForTimeout(300); say((await state()).found.length === s0.targets.length - 1, 'resume');
  say((await p.locator('#secrets').textContent()).includes('1/8'),'place secret survives resume');
  // Drag pans and never taps.
  const before = await p.evaluate(() => {
    const {view,state}=window.WhosHiding;
    const bounds=state().made.bounds;
    Object.assign(view.view,{x:(bounds.x0+bounds.x1)/2,z:(bounds.z0+bounds.z1)/2,scale:110});
    view.clampView();
    return {...view.view,wrong:state().hunt.wrong};
  });
  await p.mouse.move(400, 200); await p.mouse.down(); await p.mouse.move(250, 150, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(200);
  const after = await p.evaluate(() => ({ ...window.WhosHiding.view.view, wrong: window.WhosHiding.state().hunt.wrong })); say(after.x > before.x && after.wrong === before.wrong, 'drag pans and does not tap');
  await p.mouse.move(400, 250); await p.mouse.down(); await p.waitForTimeout(450); fs.mkdirSync(out, { recursive: true }); await p.screenshot({ path: path.join(out, 'loupe.png') }); await p.mouse.up();
  // Two-finger pinch.
  await p.evaluate(() => { const r=window.WhosHiding.view; r.view.scale=56;r.clampView(); });
  const cdp = await p.context().newCDPSession(p), pts = (a, b) => [{ x: a, y: 200, id: 1 }, { x: b, y: 200, id: 2 }], z0 = await p.evaluate(() => window.WhosHiding.view.view.scale);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(350, 450) }); for (let i = 1; i < 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(350 - i * 8, 450 + i * 8) }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  say(await p.evaluate(() => window.WhosHiding.view.view.scale) > z0 * 1.3, 'pinch zooms'); await p.waitForTimeout(1600);
  await tapAt(s0.targets.at(-1)); await p.waitForTimeout(1100); say(await p.isVisible('.stars'), 'finish screen'); await p.screenshot({ path: path.join(out, 'finish.png') });
  await p.tap('[data-a=explore]');
  const apple=await p.evaluate(()=>{
    const {view,place}=window.WhosHiding;
    const [,x,z]=place.gags.find(g=>g.id==='apples').prop;
    Object.assign(view.view,{x,z,scale:115});view.clampView();
    return view.toScreen(x,.28,z);
  });
  await p.waitForTimeout(250);
  await p.touchscreen.tap(apple.x,apple.y);
  await p.tap('#results');
  say(await p.evaluate(()=>{const s=JSON.parse(localStorage.whoshiding_save_v1);
    return !s.now && s.secrets.includes('apples') && s.best[1]===3 && document.querySelector('.feature-copy p').textContent.includes('2 secrets');}),
    'post-clear secret updates collection and same result');
  await p.getByRole('button',{name:'Next hunt'}).click();
  say((await state()).targets.length === 12,'next starts hunt 2');
  await p.getByRole('button',{name:'Pause'}).click();
  await p.getByRole('button',{name:'Leave hunt'}).click();
  say(await p.getByRole('heading',{name:selected.short,exact:true}).isVisible(),'leaving keeps district context');
  const nextHunt=p.getByRole('button',{name:new RegExp('Hunt 2.*'+selected.districts[1].name)});
  say(await nextHunt.getAttribute('data-unavailable')==='false','clearing hunt 1 unlocks the orchard');
  await p.getByRole('button',{name:new RegExp('Hunt 3.*'+selected.districts[2].name)}).click();
  say(await p.getByText(`Clear Hunt 2 (${selected.districts[1].name}) next. Hunts open in order.`).isVisible(),
    'locked hunt names the next prerequisite');
  await p.getByRole('button',{name:'Back to hunts'}).click();
  say(await nextHunt.isVisible(),'lock explanation returns to the same district map');
  await p.getByRole('button',{name:'Back',exact:true}).click();
  await p.getByRole('button',{name:/Full Game.*Honey Harbour/}).click();
  say(await p.getByText(/Honey Harbour Boardwalk is part of the Full Game/).isVisible(),'paid place explains Full Game access separately');
  await p.close();

  const midnight = await browser.newContext({
    viewport:{width:844,height:390}, hasTouch:true, timezoneId:'Australia/Sydney',
    storageState:{cookies:[],origins:[{origin:new URL(base).origin,localStorage:[{
      name:'whoshiding_save_v1',
      value:JSON.stringify({rev:1,contentRev:3,daily:{
        '2026-12-13':{placeId:bakery.id,id:'daily',clear:true,sharp:true,golden:false,secrets:0,elapsed:1000}
      }})
    }]}]}
  });
  const daily = await open('',midnight);
  await daily.clock.setFixedTime(new Date('2026-12-13T23:59:55+11:00'));
  await daily.getByRole('button',{name:'Daily Hunt',exact:true}).click();
  await daily.clock.setFixedTime(new Date('2026-12-14T00:00:05+11:00'));
  await daily.getByRole('button',{name:'See today’s result',exact:true}).click();
  say(await daily.getByRole('button',{name:'Play Daily Hunt',exact:true}).isVisible(),'open Daily Hunt survives midnight');
  await midnight.close();
}
if (mode === 'all' || mode === 'perf-count') {
  const p = await open('?hunt=1');
  const specs = await p.evaluate(() => window.WhosHiding.place.districts);
  for (const [index, district] of specs.entries()) {
    await p.goto(href('?hunt=' + (index + 1)));
    await p.waitForFunction(() => window.WhosHiding?.state().made);
    const result = await p.evaluate(() => {
      const { view,state } = window.WhosHiding;
      view.view.scale = view.minScale();
      view.clampView();
      view.render();
      const normal=view.stats();
      view.render({x:view.view.w/2,y:view.view.h/2});
      return {...normal,loupe:view.stats(),count:state().made.figures.length};
    });
    say(result.count === district.count && result.calls < 120 && result.triangles <= district.budget && result.loupe.triangles <= 250000 && result.loupe.calls < 120,
      'district render budget ' + district.name, JSON.stringify(result));
  }
  const node=makeHunt(selected,4,0,600);
  const chromiumScene=await p.evaluate(()=>{const {makeHunt,place}=window.WhosHiding;return makeHunt(place,4,0,600);});
  const same = node.figures.every((figure,index)=>isDeepStrictEqual(figure,chromiumScene.figures[index]))
    && isDeepStrictEqual(node.targets,chromiumScene.targets) && node.golden===chromiumScene.golden
    && isDeepStrictEqual(node.bounds,chromiumScene.bounds);
  const difference=node.figures.findIndex((figure,index)=>!isDeepStrictEqual(figure,chromiumScene.figures[index]));
  say(same,'authored crowd matches in Node and Chromium',
    same?'':JSON.stringify({id:chromiumScene.huntId, count:chromiumScene.count,difference,node:node.figures[difference],browser:chromiumScene.figures[difference]}));
  await p.close();
}
if (mode === 'perf') {
  const p = await open('?perf=20&hunt=4&count=600');
  const scene = await p.evaluate(() => {
    const { made } = window.WhosHiding.state();
    return { hunt: made.huntId, figures: made.figures.length, targets: made.targets.length };
  });
  say(scene.hunt === 4 && scene.figures === 600 && scene.targets === 15, 'benchmark loads hunt 4', JSON.stringify(scene));
  await p.waitForFunction(() => document.querySelector('#perf').textContent.includes('p95Ms'), null, { timeout: 45000 });
  const result = JSON.parse(await p.locator('#perf').textContent());
  say(result.hunt === 4 && result.figures === 600 &&
    Number.isFinite(result.medianMs) && Number.isFinite(result.p95Ms), 'benchmark reports hunt and frame times');
  await p.close();

  for (const query of ['?perf=20', '?perf=20&hunt=invalid']) {
    const fallback = await open(query);
    say(await fallback.evaluate(() => window.WhosHiding.state().made.huntId) === 2, `hunt 2 fallback for ${query}`);
    await fallback.close();
  }
}
if (mode === 'all' || mode === 'shots') {
  fs.mkdirSync(out, { recursive: true });
  for (const count of [150, 300, 600]) { const p = await open(`?hunt=2&count=${count}`); for (const [n, s] of [['whole', 1], ['default', 56], ['max', 125]]) { await p.evaluate(s => { const { view } = window.WhosHiding; Object.assign(view.view, { x: s === 125 ? -5 : 0, z: s === 125 ? 2.5 : 0, scale: s }); view.clampView(); }, s); await p.waitForTimeout(400); await p.screenshot({ path: path.join(out, `${count}-${n}.png`) }); if (n === 'whole') console.log(`${count} figures, whole map:`, JSON.stringify(await p.evaluate(() => window.WhosHiding.view.stats()))); } await p.close(); }
  const h = await open(''); await h.screenshot({ path: path.join(out, 'home.png') }); await h.close();
  const pc = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), pp = await open('?hunt=2', pc); await pp.screenshot({ path: path.join(out, 'portrait.png') }); await pc.close();
}
say(errors.length === 0, 'no page errors', errors.slice(0, 3).join(' | '));
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
