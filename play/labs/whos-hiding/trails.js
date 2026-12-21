// Optional side trips use permanent subject keys and never advance district stars.
export const trails=[
  {id:'beach',town:'honey-harbour',title:'Sandcastle beach',requires:1,
    intro:'Follow the pawprints. Who took the pup’s ribbon?',reward:'Beach stamp · The pup has its ribbon!',
    targets:[['paw','Pawprints','Look by the striped parasol.'],['ball','Buried ball','Check the sand near the middle tower.'],['crab','Ribbon crab','Look for claws by the little boat.']],
    rare:['key','Shell key','Search beside the left tide pool.']},
  {id:'market',town:'honey-harbour',title:'Fish Market at dawn',requires:2,
    intro:'Help Captain Comb recover the manifest before the boats leave.',reward:'Harbour stamp · The boats have their delivery!',
    targets:[['porter','Hook-tag porter','Under the striped auction tent.'],['crate','Hook-marked crate','Look near the ice counter.'],['gull','Gull','Look to the right of the ice counter.'],['locker','Bell locker','At the end of the mooring steps.'],
      ['captain','Captain Comb','Look for his navy cap and gold beard.'],['corgi','Corgi-on-the-Cob','Follow the corn ears.'],['cook','Chef','A tall white hat on the left.'],['seller','Fish seller','A fish on a blue apron.'],['cat','Cat','Look for whiskers near a basket.'],['seal','Seal','Near the water, with a silver nose.'],['anchor','Anchor','Check the auction side.'],['fish','Silver fish','Between the middle stalls.']],
    rare:['key','Shell key','Below the counter on the right.']},
  {id:'cookoff',town:'chilli-ridge',title:'Backstage at the cook-off',requires:1,
    intro:'The stage manager needs a kitchen band. Find the instruments and the star.',reward:'Stage stamp · Spoon, lid, applause!',
    targets:[['spoon','Wooden spoon','Near the first line of lanterns.'],['lid','Pot lid','A silver dome by the centre stove.'],['star','Star apron','The performer is on the right.']],
    rare:['ladle','Star ladle','A star cut into the bowl, close to the front.']},
];
const positions=[[1,0],[4,2],[7,1],[9,3],[4,0],[0,3],[2,2],[8,0],[3,1],[6,3],[0,1],[5,1],[8,3]];
const beach=[[1,1],[5,2],[8,1],[0,3]];
const kitchen=[[2,0],[5,1],[8,2],[3,3]];
export function pieces(t){
  return [...t.targets,t.rare].map(([id,name,clue],i)=>{
    const [col,row]=(t.id==='beach'?beach:t.id==='cookoff'?kitchen:positions)[i];
    return {id,name,clue,col,row};
  });
}
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const at=(x,y,art)=>`<g transform="translate(${x} ${y})">${art}</g>`;
const oval=(x,y,w,h,c)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}"/>`;
const box=(x,y,w,h,c,r=6)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const line=(d,c='none')=>`<path d="${d}" fill="${c}"/>`;
const gold='#ffca4d',cream='#fff2ce',red='#d45040',blue='#245778',mint='#82cdbb',pink='#f3a38d',ink='#483343';
const dot=(x,y,r,c)=>oval(x,y,r,r,c);
const star=line('M0 -15L5 -5L16 -4L8 4L10 15L0 10L-10 15L-8 4L-16 -4L-5 -5Z',gold);
const eyes=dot(-8,0,2,ink)+dot(8,0,2,ink);
const hook=line('M0 -9V7Q-10 19 -12 5L-8 9')+dot(0,-11,3,cream);
const fish=line('M-17 0Q0 -21 13 0Q0 21 -17 0L-26 9V-9Z','#bbe3ed')+dot(6,-2,2,ink);
const shell=line('M-8 11Q-29 -4 -14 -11Q-10 -19 -3 -14Q5 -22 11 -12Q28 -8 9 11Z',pink)+line('M-4 8L-10 -6M0 8V-9M4 8L10 -5');
const crate=box(-29,-18,58,40,'#be7c49')+box(-33,-23,66,10,'#f5b872')+line('M-25 19L22 -12M-24 -12L25 20');
const art={
  paw:repeat(2,i=>at(i*26-14,12-i*23,oval(0,4,10,8,'#b37347')+repeat(3,n=>dot(-10+n*10,n===1?-10:-6,4,'#b37347')))),
  ball:dot(0,0,23,red)+line('M-22 0Q5 -20 22 0Q5 -5 -22 12',cream)+oval(1,19,30,6,'#edbb6d'),
  crab:line('M-18 11L-31 19M-21 3L-34 7M18 11L31 19M21 3L34 7M-20 0L-28 -12M20 0L28 -12')+oval(0,5,22,15,red)+eyes+line('M-32 -28Q-42 7 -16 -17L-27 -16Z M32 -28Q42 7 16 -17L27 -16Z',red)+line('M20 -10L5 -23V-6L34 -21V-5Z',mint),
  key:box(-4,-2,8,33,gold)+box(0,19,14,8,gold,1)+at(0,-10,shell),
  shell,crate:crate+box(-13,-14,27,32,cream)+hook,box:crate,
  locker:box(-25,-33,50,69,blue)+box(-18,-26,36,54,mint)+dot(0,11,4,gold)+line('M-13 6Q-8 3 -9 -9Q0 -24 9 -9L13 6Z',gold),
  gull:oval(-4,9,26,13,cream)+dot(9,-9,13,cream)+line('M18 -11L35 -5L18 -3Z',gold)+dot(11,-12,2,ink)+line('M2 6L-31 -4Q-15 20 2 6','#9aaabe'),
  fish,anchor:dot(0,-20,7,gold)+line('M0 -13V24M-13 -7H13M-25 6Q0 44 25 6M-25 6L-14 10M25 6L14 10'),
  spoon:box(-4,-7,8,43,'#ba7040')+oval(0,-16,12,18,'#e8ad67'),
  lid:box(-9,-19,18,13,ink)+line('M-30 10Q0 -32 30 10Z','#b5cede')+box(-34,9,68,6,cream),
  ladle:box(-3,-35,6,45,blue)+dot(0,14,19,cream)+at(0,14,star),
  basket:line('M-27 -4L-19 21H19L27 -4Z','#e39351')+line('M-18 -4Q0 -39 18 -4M-20 5H20M-18 13H18'),
  pot:box(-26,-12,52,35,blue)+box(-32,-16,64,9,mint)+line('M-9 -22Q-18 -26 -8 -34M8 -21Q1 -28 9 -32'),
  castle:box(-27,-16,54,41,'#edb563')+repeat(3,i=>box(-30+i*23,-26,15,17,'#ffda85',2))+box(-8,5,16,20,'#bd7141'),
};
function subject(id,n){
  if(art[id])return art[id];
  if(['cat','seal','corgi','pup'].includes(id)){
    const fur=id==='seal'?'#a7bdc4':id==='cat'?'#926450':'#eca346';
    return oval(0,12,22,21,fur)+(id==='seal'?'':line('M-23 -6L-22 -34L0 -15L22 -34L23 -6Z',fur))+
      oval(0,-5,24,20,fur)+at(0,-5,eyes)+oval(0,4,10,7,cream)+dot(0,0,3,ink)+
      (id==='corgi'?[-1,1].map(x=>oval(x*24,-4,7,15,gold)+line('M'+(x*19)+' -8h10m-10 7h10')).join(''):id==='cat'?line('M12 2L33 -3M12 6L32 11M-12 2L-33 -3M-12 6L-32 11'):'');
  }
  const coat=['#d75c45','#5ca78b','#735886','#e1a94a'][n%4];
  const hat=id==='captain'?blue:coat;
  return box(-14,21,11,17,ink)+box(3,21,11,17,ink)+box(-20,-1,40,32,id==='seller'?blue:coat,11)+
    dot(0,-14,19,[pink,'#b66d4d','#f3c39b'][n%3])+at(0,-13,eyes)+line('M-4 -6Q0 -3 4 -6')+
    (id==='captain'?line('M-18 -8Q0 0 18 -8Q12 23 0 12Q-12 23 -18 -8',gold):'')+
    (id==='cook'?line('M-17 -22Q-30 -40 -12 -38Q0 -54 12 -38Q30 -40 17 -22Z',cream):
    line('M-20 -23Q0 -51 19 -23Z',hat)+box(-21,-25,46,6,hat))+
    at(0,14,id==='porter'?box(-14,-13,28,28,cream)+hook:id==='seller'?fish:id==='star'?star:line('M-11 0H11',cream));
}
function scenery(t){
  const kitchen=t.id==='cookoff',beach=t.id==='beach';
  const sky=box(0,0,1200,590,kitchen?'#66517c':'#ffcd91',0)+dot(885,80,61,'#ffe5a1')+
    repeat(6,i=>at(i*213,55+i%2*20,oval(0,0,110,14,kitchen?'#b27985':cream)));
  const water=box(0,97,1200,480,kitchen?'#a54947':'#4ba5af',0)+repeat(40,i=>at(i*173%1200,110+i*39%436,line('M0 0q15 9 30 0t30 0')));
  const floor=box(24,142,1152,410,beach?'#ffe1a2':kitchen?'#c37c54':'#d6aa77',21)+
    repeat(16,i=>at(34,165+i*24,beach?repeat(11,j=>dot(j*101+i%4*9,0,2,'#e1ac62')):line('M0 0H1132')));
  const tents=repeat(3,i=>at(210+i*382,115,
    box(-143,-20,12,154,'#994c38')+box(131,-20,12,154,'#994c38')+
    repeat(10,j=>at(-155+j*31,0,line('M0 0L'+(j<5?30:-30)+' -58h31L31 0v8q-15 20 -31 0Z',j%2?cream:[red,blue,mint][i])))+
    (kitchen?repeat(4,j=>at(j*74-110,-10,oval(0,0,15,20,red)+line('M0 20V32'))):'')));
  const boats=repeat(3,i=>at(245+i*390,108,line('M-90 -11H90L62 14H-62Z',i%2?red:blue)+line('M0 -12V-86L60 -12Z',cream)));
  const extras=beach?oval(92,492,57,44,'#92dad3')+at(586,350,art.castle)+at(1070,288,line('M-44 -9H44L29 12H-28Z',blue)):
    kitchen?repeat(4,i=>at(189+i*262,345,box(-49,-24,98,42,ink)+box(-35,-16,70,26,red)+repeat(3,j=>dot(-21+j*21,-2,8,gold)))):
    box(437,287,310,70,'#a6d4da')+repeat(8,i=>at(460+i*37,300,box(-14,-10,27,21,'#d5f0ed')))+repeat(3,i=>box(1017,421+i*40,155,35,'#bc8357'));
  return sky+water+floor+(beach?boats+at(185,97,line('M0 0V103')+line('M-90 8Q0 -115 90 8Z',red)+line('M-31 8Q0 -95 31 8Z',cream)):tents)+extras;
}
export function trailPage(t){
  const cards=pieces(t);
  const fill=t.id==='beach'?['pup','castle','visitor','shell','basket','visitor']:t.id==='market'?['visitor','box','basket','visitor','pot']:['visitor','pot','basket','visitor'];
  const crowd=repeat(40,n=>{
    const col=n%10,row=Math.floor(n/10),target=cards.find(c=>c.col===col&&c.row===row);
    const id=target?.id??fill[(n*7+row)%fill.length];
    const x=83+col*114+Math.round(Math.sin(n*18)*13),y=191+row*103+Math.round(Math.cos(n*12)*11);
    return `<g transform="translate(${x} ${y})" ${target?'data-piece="'+id+'" tabindex="0" role="button" aria-label="'+target.name+'"':''}>
      ${oval(0,30,36,9,'#653a4026')}${subject(id,n)}<rect x="-42" y="-45" width="84" height="90" fill="transparent" stroke="none"/>
      <g class="tick">${at(23,-23,dot(0,0,16,'#24704f')+'<path stroke="white" stroke-width="5" fill="none" d="M-9 0L-2 7L10 -7"/>')}</g></g>`;
  });
  return `<section class="trail"><header><button class="button" data-a="back">Back</button><strong id="title">${t.title}</strong><span id="tally"></span><button class="button" id="magnify">＋</button><button class="button" id="lead">Hint</button></header>
    <div class="scene"><svg viewBox="0 0 1200 590" stroke="#553541" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><g stroke="#6b36433d">${scenery(t)}</g>${crowd}</svg></div>
    <footer aria-live="polite"></footer></section>`;
}
export function mountTrail(t,save,store,feedback){
  const state=(save.trails??={})[t.id]??={found:[]};
  const root=document.querySelector('.trail'),area=root.querySelector('.scene'),cards=pieces(t);
  const label=root.querySelector('footer'),button=root.querySelector('#magnify');
  const has=id=>state.found.includes(id);
  const next=()=>cards.find(c=>!has(c.id));
  function draw(){
    const n=t.targets.filter(([id])=>has(id)).length,rare=has(t.rare[0]);
    root.querySelector('#tally').textContent=n+'/'+t.targets.length+(rare?' ★':'');
    for(const el of area.querySelectorAll('[data-piece]')){
      el.classList.toggle('found',has(el.dataset.piece));
      el.setAttribute('aria-pressed',String(has(el.dataset.piece)));
    }
    const wanted=next();
    label.innerHTML=wanted?'<svg width="44" height="42" viewBox="-48 -48 96 96" stroke="#553541" stroke-width="3" stroke-linejoin="round">'+subject(wanted.id,wanted.row*10+wanted.col)+'</svg>':'';
    label.append((n===t.targets.length?t.reward:n?t.title:t.intro)+(next()?' · '+(n===t.targets.length?'Optional · ':'')+next().name:' · ★ Rare find'));
  }
  root.querySelector('#lead').onclick=()=>{const c=next();label.textContent=c?c.name+' · '+c.clue:t.reward};
  function zoom(on){
    area.classList.toggle('zoom',on);
    button.textContent=on?'−':'＋';
    button.setAttribute('aria-label',on?'Zoom out':'Zoom in');
  }
  zoom(state.zoom??save.settings.large);
  area.scrollTo(state.x||0,state.y||0);
  area.onscroll=()=>{state.x=area.scrollLeft;state.y=area.scrollTop};
  button.onclick=()=>{zoom(state.zoom=!area.classList.contains('zoom'));store()};
  area.onclick=e=>{
    const el=e.target.closest('[data-piece]');
    if(!el){label.textContent='Look again · '+(next()?.name??t.reward);return}
    if(!has(el.dataset.piece)){
      state.found.push(el.dataset.piece);
      store();feedback();
    }
    draw();
    if(has(t.rare[0]))root.querySelector('#tally').title=t.rare[1];
  };
  area.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))}};
  draw();
}
