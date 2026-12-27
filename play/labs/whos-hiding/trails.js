// Pixel bounds refer to the final artwork. Save only subject IDs and a normalized camera.
export const trails=[
  {id:'beach',town:'honey-harbour',title:'The missing ribbon',requires:1,width:2048,height:1152,
    intro:'Who took the pup’s ribbon?',reward:'Beach stamp · The pup has its ribbon!',
    reactions:{paw:'The tracks lead away from the pup!',ball:'A ball! The pup digs for another clue.',crab:'The crab is wearing the missing bow!',key:'A shell key in the sand!'},
    targets:[
      ['paw','Pawprints','Follow the brown tracks beside the puppy.',470,717,129,72],
      ['ball','Buried ball','Look below the castle with the red flag.',1185,864,96,98],
      ['crab','Ribbon crab','Find the blue bow by the boat on the right.',1706,446,144,100]],
    rare:['key','Shell key','Search beside the lower left tide pool.',503,958,134,68]},
  {id:'market',town:'honey-harbour',title:'Fish Market at dawn',requires:2,width:2048,height:1152,
    intro:'Help Captain Comb check the morning delivery.',reward:'Harbour stamp · The delivery is on its way!',
    reactions:{
      porter:'The porter points to a matching tag.',crate:'Ice cold and ready to ship!',
      gull:'The gull volunteers to taste the fish.',locker:'Ding! The pier is open.',
      captain:'Captain Comb calls for all paws on deck!',corgi:'Those corn earmuffs keep out the gulls.',
      cook:'The chef has a pot of chowder on the go.',seller:'The first catch is on the counter.',
      cat:'Someone is hoping for a fish breakfast.',seal:'A whiskery nose sniffs the sea air.',
      anchor:'The boat can stay for breakfast.',fish:'One slippery escapee back on ice!',
      key:'A shell key on the boardwalk!',
    },
    targets:[
      ['porter','Hook-tag porter','Check the orange shirt below the red awning.',431,649,99,127],
      ['crate','Hook-marked crate','Match the porter’s tag at the big ice counter.',914,672,115,154],
      ['gull','Gull','Look just right of the big ice counter.',1321,572,112,90],
      ['locker','Bell locker','Check the end of the pier below the boat.',1787,959,125,164],
      ['captain','Captain Comb','Find a navy cap and a gold beard by the flower boxes.',810,260,108,126],
      ['corgi','Corgi-on-the-Cob','Find corn earmuffs near the bottom of the market.',494,1018,105,121],
      ['cook','Chef','Look for a tall white hat on the left.',173,753,104,130],
      ['seller','Fish seller','Look below the small ice counter for a seller in blue.',1608,482,108,129],
      ['cat','Ginger cat','Find the long tail on the lower boardwalk.',676,776,129,96],
      ['seal','Seal','Look for a pale snout near the water.',1751,719,152,127],
      ['anchor','Anchor','Look between the two striped stalls on the left.',209,405,115,113],
      ['fish','Loose silver fish','Find the fish on the ground below the big ice counter.',1127,705,112,72]],
    rare:['key','Shell key','Look left of the orange striped stall.',1339,1037,134,68]},
  {id:'cookoff',town:'chilli-ridge',title:'Backstage at the cook-off',requires:1,width:1672,height:941,
    intro:'Help the stage manager put a kitchen band together.',reward:'Stage stamp · Spoon, lid, applause!',
    reactions:{spoon:'Tap, tap! The spoon sets the beat.',lid:'Crash! A cymbal for the band.',star:'The drummer is ready for a solo!',ladle:'A gold star for the kitchen band!'},
    targets:[
      ['spoon','Wooden spoon','Find the tall spoon in a green jug.',149,386,69,125],
      ['lid','Pot lid','A silver dome beside the steaming pot.',905,568,150,76],
      ['star','Star apron','Check the drummer below the stage.',1343,488,174,263]],
    rare:['ladle','Star ladle','A golden star in a silver bowl with a red handle.',282,816,196,102]},
];
export const pieces=t=>[...t.targets,t.rare].map(([id,name,clue,x,y,w,h])=>({id,name,clue,x,y,w,h}));
const art=t=>'./assets/trails/'+t.id+'.webp';
const percentage=(x,total)=>100*x/total+'%';
export function progress(t,state){
  const seen=new Set(Array.isArray(state?.found)?state.found:[]);
  const count=t.targets.filter(([id])=>seen.has(id)).length;
  return {seen,count,complete:count===t.targets.length,rare:seen.has(t.rare[0])};
}
export function trailMenu(town,best,save,review){
  const options=trails.filter(t=>t.town===town.id);
  if(!options.length)return '';
  return '<nav class="side-trips" aria-label="Side trips">'+options.map(t=>{
    const locked=!review&&!best[t.requires],state=save.trails?.[t.id];
    const {count,complete,rare}=progress(t,state);
    const label=locked?'Clear Hunt '+t.requires:complete||state?.stamp?'✓ Stamp earned':count+' / '+t.targets.length+' finds';
    return `<button class="button" data-a="trail" data-id="${t.id}" ${locked?'disabled':''}>
      <img src="${art(t)}" alt=""><span>${t.title}<small>${label}${rare||state?.rare?' · ★':''}</small></span></button>`;
  }).join('')+'</nav>';
}
export function trailPage(t){
  const buttons=pieces(t).map(({id,name,x,y,w,h})=>
    `<button type="button" data-piece="${id}" aria-label="${name}" style="left:${percentage(x,t.width)};top:${percentage(y,t.height)};width:${percentage(w,t.width)};height:${percentage(h,t.height)}"></button>`).join('');
  return `<section class="trail">
    <header><button class="button" data-a="back">Back</button><strong id="title">${t.title}</strong>
      <span id="tally"></span><button class="button" id="magnify"></button><button class="button" id="lead">Hint</button></header>
    <div class="scene"><div class="picture" inert><img draggable="false" src="${art(t)}" alt="${t.title}">${buttons}</div>
      <button class="button retry" hidden>Picture unavailable · Retry</button></div>
    <footer aria-live="polite"><span class="sample"></span><div><strong></strong><small></small></div>
      <button class="button" hidden>Play again</button></footer></section>`;
}
export function mountTrail(t,save,store,feedback){
  const state=(save.trails??={})[t.id]??={};
  const root=document.querySelector('.trail'),get=s=>root.querySelector(s);
  const area=get('.scene'),picture=get('.picture'),image=get('img'),sample=get('.sample');
  const cards=pieces(t),buttons=[...picture.querySelectorAll('button')];
  const {seen}=progress(t,state);
  let next,hint=false;
  function draw(message){
    const count=t.targets.filter(([id])=>seen.has(id)).length;
    const done=count===t.targets.length,rare=seen.has(t.rare[0]);
    state.found=cards.filter(c=>seen.has(c.id)).map(c=>c.id);
    if(done)state.stamp=true;
    if(rare)state.rare=true;
    const previous=next;
    next=cards.find(c=>!seen.has(c.id));
    // A bonus or out-of-order find shouldn't dismiss the current clue.
    if(previous!==next)hint=false;
    get('#lead').disabled=!next;
    get('#lead').textContent=hint?'Show area':'Hint';
    get('#tally').textContent=count+'/'+t.targets.length+(rare?' ★':'');
    for(const el of buttons){
      const found=seen.has(el.dataset.piece);
      el.classList.toggle('found',found);
      el.setAttribute('aria-pressed',String(found));
    }
    get('footer button').hidden=!done;
    get('footer strong').textContent=done?t.reward:next.name;
    get('footer small').textContent=hint?next.clue:done?(rare?'★ Rare find · '+t.rare[1]:'Optional · '+next.name):
      message??(seen.size?'Find the next card.':t.intro);
    sample.hidden=!next;
    if(!next||next===previous)return;
    const side=Math.max(next.w,next.h)*1.1;
    sample.style.backgroundImage='url('+art(t)+')';
    sample.style.backgroundSize=percentage(t.width,side)+' '+percentage(t.height,side);
    sample.style.backgroundPosition=percentage(next.x-side/2,t.width-side)+' '+percentage(next.y-side/2,t.height-side);
  }

  // Use the fitted image, never the letterbox, as the hit-test plane.
  let scale=1,x=.5,y=.5;
  const zoom=get('#magnify'),clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  let width,height,fit;
  function resize(){
    width=area.clientWidth;height=area.clientHeight;
    if(!width||!height)return;
    fit=Math.min(width/t.width,height/t.height);
    layout();
  }
  function layout(){
    const w=t.width*fit*scale,h=t.height*fit*scale;
    const axis=(center,size,viewport)=>size<=viewport?.5:clamp(center,viewport/2/size,1-viewport/2/size);
    x=axis(x,w,width);y=axis(y,h,height);
    picture.style.width=w+'px';picture.style.height=h+'px';
    picture.style.transform='translate('+(width/2-w*x)+'px,'+(height/2-h*y)+'px)';
    const label=scale>1?'Fit picture':'Zoom in';
    if(zoom.getAttribute('aria-label')!==label){
      zoom.textContent=scale>1?'−':'＋';
      zoom.setAttribute('aria-label',label);
    }
    state.camera={x,y,scale};
  }
  const prior=state.camera;
  if(prior && [prior.x,prior.y,prior.scale].every(Number.isFinite)){
    x=prior.x;y=prior.y;scale=clamp(prior.scale,1,4);
  }else if(save.settings.large||state.zoom)scale=2;
  root.classList.toggle('large',!!save.settings.large);
  resize();
  const observer=new ResizeObserver(resize);
  observer.observe(area);
  zoom.onclick=()=>{scale=scale>1?1:2.4;layout();store()};
  const pointers=new Map();
  let moved=false,bounds;
  function metrics(){
    const [a,b=a]=pointers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,gap:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  picture.onfocusin=e=>{
    if(!e.target.matches(':focus-visible'))return;
    const c=cards.find(c=>c.id===e.target.dataset.piece);
    if(c && scale>1){x=c.x/t.width;y=c.y/t.height;layout()}
  };
  area.onpointerdown=e=>{
    if(e.target.closest('.retry')||picture.inert)return;
    if(pointers.size>=2)return;
    if(!pointers.size){moved=false;bounds=area.getBoundingClientRect()}
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY});
    if(pointers.size>1)moved=true;
    e.target.setPointerCapture(e.pointerId);
  };
  area.onpointermove=e=>{
    const pt=pointers.get(e.pointerId);
    if(!pt)return;
    if(!moved && Math.hypot(e.clientX-pt.startX,e.clientY-pt.startY)<6)return;
    moved=true;
    const before=metrics();
    pt.x=e.clientX;pt.y=e.clientY;
    const after=metrics(),current=scale;
    if(before.gap>0)scale=clamp(scale*after.gap/before.gap,1,4);
    const ratio=current/scale;
    x+=(before.x-after.x+(after.x-bounds.left-bounds.width/2)*(1-ratio))/(t.width*fit*current);
    y+=(before.y-after.y+(after.y-bounds.top-bounds.height/2)*(1-ratio))/(t.height*fit*current);
    layout();
  };
  area.onlostpointercapture=area.onpointercancel=area.onpointerup=e=>{
    if(!pointers.delete(e.pointerId))return;
    if(!pointers.size && moved)store();
  };
  area.onclick=e=>{
    if((e.detail && moved)||picture.inert||e.target.closest('.retry'))return;
    const id=e.target.closest('[data-piece]')?.dataset.piece;
    if(!id || seen.has(id))return;
    seen.add(id);
    draw('✓ '+t.reactions[id]);
    store();feedback();
  };
  get('#lead').onclick=()=>{
    if(!next)return;
    get('footer small').textContent=next.clue;
    if(hint){
      x=next.x/t.width;y=next.y/t.height;scale=2.6;layout();store();
    }
    hint=true;get('#lead').textContent='Show area';
  };
  get('footer button').onclick=()=>{
    seen.clear();scale=1;layout();draw();store();
  };
  const retry=get('.retry');
  function loaded(){
    picture.inert=false;picture.hidden=false;retry.hidden=true;sample.hidden=!next;
    get('#lead').disabled=!next;zoom.disabled=false;
  }
  image.onload=loaded;
  image.onerror=()=>{
    picture.inert=true;picture.hidden=true;retry.hidden=false;sample.hidden=true;
    get('#lead').disabled=zoom.disabled=true;
  };
  retry.onclick=()=>{image.src=art(t)};
  draw();
  if(image.complete)image.naturalWidth?loaded():image.onerror();
  return ()=>observer.disconnect();
}
