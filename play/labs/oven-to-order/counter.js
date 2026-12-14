import { menuFor } from './finishes.js';
import { goods, shopFor } from './data/shops.js';
import { briefs, current, offers, pilotOpen, proofs, ready, requests, specials } from './service.js';

// Small original counter illustrations. Shared between the ticket, stamp and recipe rows.
const stroke='#643821';
const path=(d,fill)=>'<path d="'+d+'" fill="'+fill+'"/>';
const oval=(x,y,rx,ry,fill)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+fill+'"/>';
const cream='#fff3cb',gold='#ffba42',red='#ef6853',green='#4ea886',blue='#60b7ce';
const carton=path('M11 27H53L49 53H15Z',red)+path('M19 28L22 52H28L26 28M38 28L36 52H42L45 28',cream);
const chips=[0,1,2,3,4].map(i=>path('M'+(13+i*8)+' 33l-2 -'+(16+i%2*6)+'h7l2 16Z',gold)).join('');
const burger=path('M8 29Q9 10 32 10T56 29Z',gold)+path('M9 38H55L53 46Q51 52 43 52H21Q11 52 9 38Z',gold)+path('M9 30H55V40H9Z','#a65834')+path('M8 28H56L54 33L41 36L29 32L14 36Z','#8cc859')+path('M20 21l3 -2m8 -2l4 2m6 2l3 1','none');
const cup=path('M37 32L42 9L53 6','none')+path('M15 24H49L44 55H21Z',blue)+path('M21 35H46L45 43H22Z',cream)+oval(32,24,19,5,cream);
const berry=oval(32,12,6,6,red);
const crate=path('M9 19L32 9L55 19V45L32 56L9 45Z',gold)+path('M9 19L32 30L55 19M32 30V56','none')+path('M19 15L42 25V35L48 32V22L25 12Z',cream);
const cookie=(x,y)=>oval(x,y,15,14,gold)+[[0,-6],[-6,5],[6,3]].map(([a,b])=>oval(x+a,y+b,1.6,1.6,stroke)).join('');
const art={
  bread:path('M9 39Q4 26 18 20L41 12Q57 10 57 26Q57 37 46 41L23 51Q11 54 9 39Z',gold)+path('M17 21Q26 22 27 31M28 17Q37 18 38 27M39 13Q48 15 49 23','none'),
  croissant:path('M9 47Q1 12 32 12T55 47L41 35Q32 28 23 35Z',gold)+path('M21 15L26 33M43 15L38 33M12 24L22 36M52 24L42 36','none'),
  cake:path('M9 22H55V50H9Z',red)+path('M9 32H55V40H9Z',cream)+oval(32,22,23,8,cream)+berry,
  popcorn:[16,27,38,48].map((x,i)=>oval(x,22-6*(i%2),8,9,cream)).join('')+carton,
  burger,fries:chips+carton,shake:cup,wrapped_pallet:crate,
  meal:'<g transform="translate(26 2) scale(.66)">'+chips+carton+'</g><g transform="translate(0 17) scale(.78)">'+burger+'</g>',
  tea:crate+path('M32 14C6 18 21 -3 32 14C44 -2 57 19 32 14Z',red),
  berry:carton+path('M13 30Q4 22 21 19Q18 9 32 10Q46 10 43 19Q60 22 51 30Z',cream)+berry,
  cookie:cookie(24,23)+cookie(41,39),
  loaded:chips+carton+path('M12 23L23 19L34 23L47 19L52 24L35 30L23 25L13 29Z','#ff922f'),
  float:cup+oval(30,19,13,10,cream)+berry,
  shipment:crate+oval(44,42,12,12,green)+path('M38 42l5 5 8 -10','none'),
};
art.toast=path('M14 52V31Q3 24 10 15Q16 7 32 10Q52 6 56 20Q58 27 50 31V52Z','#be632c')+path('M20 46V27Q10 18 23 16H41Q54 18 44 27V46Z','#ffcb70')+path('M25 30L36 26L40 34L29 38Z',cream);
art.jam=art.toast+oval(32,30,14,11,'#dd4155')+berry;
art.coffee=cup+oval(32,24,15,4,'#955039');
art.salt=art.popcorn+oval(18,24,2,2,cream)+oval(33,19,2,2,cream)+oval(45,26,2,2,cream);
for(const [role,color,skin,hair] of [
  ['runner',blue,'#925739','#301f21'],['barista','#9e5252','#f2bd95','#743c21'],
  ['cashier','#9f70ab','#c5784c','#452324'],['dispatcher','#326491','#f7ce96','#704321'],
  ['junior',green,'#d79360','#5c3922'],['chef',cream,'#8b5132','#3b261c'],
  ['cook',red,'#ffcc99','#533424'],['critic',gold,'#ae724c','#e8dfce'],['cleaner',blue,'#ffc08f','#643b23']
]){
  for(const speaking of [false,true]){
    const hat=role==='chef'?oval(22,14,10,8,cream)+oval(42,14,10,8,cream)+oval(32,11,12,9,cream):
      role==='critic'?path('M12 20L21 8H43L52 20Z',hair):path('M10 21Q12 2 34 6Q51 7 52 21Z',color);
    art[role+(speaking?'Talk':'')]=oval(32,61,24,17,color)+oval(32,30,22,22,hair)+
      oval(32,33,19,18,skin)+hat+path('M12 21H54L49 25H14Z',color)+
      oval(24,32,1.5,2,stroke)+oval(40,32,1.5,2,stroke)+
      (role==='critic'?oval(24,32,7,6,'none')+oval(40,32,7,6,'none'):'')+
      (speaking?oval(32,42,4,3,cream):path('M28 41Q32 45 36 41','none'))+
      oval(46,54,5,5,gold);
  }
}
art.swirl=art.bread+path('M15 33Q19 22 25 31T36 28T48 21',cream);
art.ribbon=art.croissant+path('M12 28L21 22L30 26L41 19L51 25L50 32L40 27L31 34L22 29L14 35Z',red)+berry;
art.crown=art.cake+path('M12 22L13 9L24 16L32 5L40 16L51 9L52 22Q33 29 12 22Z','#905038');
art.crunch=art.popcorn+path('M10 19L21 13L30 19L40 12L54 20L51 26L40 20L30 27L20 21L14 26Z','#905038');
art.split=cup+path('M9 6Q17 22 43 13Q21 39 9 6Z','#ffe259');
art.glaze=art.croissant+path('M14 37L20 25L29 36L37 21L46 34L50 25','#6c3525');
art.banana=art.bread+path('M13 18Q34 36 49 12Q43 43 13 18','#ffdf50');
art.layer=art.cake+berry+oval(17,16,6,5,red)+oval(45,15,6,6,red);
art.latte=art.coffee+oval(32,24,8,3,cream);
art.tea='<g transform="translate(0 14) scale(.64)">'+art.croissant+'</g><g transform="translate(23 0) scale(.71)">'+art.latte+'</g>';
art.spice=art.popcorn+path('M14 19L47 12L48 18L16 25Z','#af5728');
art.berry=cup+oval(32,19,16,7,'#fc7491')+berry;
art.duo='<g transform="translate(0 7) scale(.68)">'+art.meal+'</g><g transform="translate(30 12) scale(.55)">'+cup+'</g>';
art.postcard=path('M4 12H60V52H4Z',cream)+path('M8 44L23 24L36 43L45 31L56 47H8Z',green)+oval(41,23,6,6,gold)+path('M48 16H56V25H48Z',red);
art.market=art.wrapped_pallet+path('M11 17H52V29H11Z',green);
art.express=art.wrapped_pallet+path('M15 19H35V12L52 26L35 40V33H15Z',gold);
export function illustration(key) {
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#ffe8b7"/><g stroke="'+stroke+'" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">'+art[key]+'</g></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}

export function proofText(state) {
  const {keys,label}=proofs[state.shopId];
  if (state.stars>=2) return 'Service challenge complete';
  const missing=keys.filter(k=>!state.service.proof.includes(k));
  return label+(keys.length>1 ? '. Still needed · '+missing.map(k=>goods[k]).join(', ') : '');
}

export function counterPanel(name,context,ui) {
  const {state,open,close,act,previewing}=context;
  const {heading,paragraph,button,row,price}=ui;
  const shop=shopFor(state);
  const service=state.service;
  const active=current(state);
  const choices=requests(state);
  const recipes=offers(state);
  const stampIcons={fold:'croissant',picnic:'tea',cafe:'cake',combo:'meal',critic:'burger',courier:'float',sort:'wrapped_pallet',lift:'shipment',convoy:'shipment'};
  const portrait=b=>b.portrait ? 'webp/owners/'+b.portrait+'.webp' : 'art/'+stampIcons[b.id];
  if (name==='visitors') {
    heading('Visitors');
    if (previewing) paragraph('Preview only · Your saved shift is paused.');
    if (recipes.length) button('Specials counter',()=>open('specials'));
    if (pilotOpen(state)) button('Mabel’s request',()=>open('request'),true);
    if (active) {
      row(active.title,active.guest,portrait(active)).classList.add('ticket');
      for (const [key,n,label] of active.goals) row(label,(service.counts[key] ?? 0)+' / '+n);
      paragraph('Reward · '+active.stamp+' and a note');
      button('Claim stamp',()=>act('claim')).disabled=!ready(state);
      if (!ready(state)) {
        button('Back to shift',close);
        button('Pause request · Keep progress',()=>act('park'),true);
      }
    } else if (!pilotOpen(state)) {
      const available=choices.filter(b=>!service.claimed.includes(b.id));
      if (available.length) paragraph('Choose one request. No time limit. Progress counts during active play.');
      available.sort((a,b)=>Number(!!service.parked[b.id])-Number(!!service.parked[a.id]));
      for (const b of available) {
        row(b.title,b.guest+' · '+b.goals.map(g=>g[1]===1 ? g[2] : g[2]+' ×'+g[1]).join(' · '),portrait(b));
        button((service.parked[b.id] ? 'Resume · ' : 'Accept · ')+b.title,()=>act('accept',b.id));
      }
    }
    const next=briefs[shop.id].find(b=>b.pad>state.paid);
    if (next) paragraph(next.guest+' visits at build '+next.pad+'.');
    paragraph('Stamp book · '+service.claimed.length+' / '+briefs[shop.id].length,'counter-label');
    for (const b of choices.filter(b=>service.claimed.includes(b.id))) row('✓ '+b.stamp,b.guest+' · “'+b.note+'”','art/'+stampIcons[b.id]).classList.add('stamp');
    if (service.claimed.length===briefs[shop.id].length) paragraph('Every visitor has signed your book!');
    button('Back to pause',()=>open('pause'),true);
  } else {
    heading('Specials');
    if (menuFor(state).length) button('Flavour bar',()=>open('flavours'),true);
    if (previewing) paragraph('Practice shift · Changes stay in this preview.');
    paragraph('Bring items on your tray. Set them aside here across trips, then finish the order for Cash.');
    const load=[state.player,state.player.pouch].filter(s=>s?.count).map(s=>goods[s.item]+' ×'+s.count);
    paragraph('Tray · '+(load.join(', ') || 'empty'),'counter-label');
    const match=r=>Object.entries(r.needs).some(([item,n])=>[state.player,state.player.pouch].some(s=>s?.item===item) && (service.bins[r.id]?.[item] ?? 0)<n);
    const priority=r=>Object.entries(r.needs).every(([item,n])=>service.bins[r.id]?.[item]===n) ? 3 : match(r) ? 2 : service.bins[r.id] ? 1 : 0;
    for (const r of recipes.sort((a,b)=>priority(b)-priority(a))) {
      const bin=service.bins[r.id] ?? {};
      const done=service.served[r.id] ?? 0;
      row(r.title+' · '+price(r.value),r.hint+(done ? ' Served ×'+done+'.' : ''),'art/'+r.id).classList.add('ticket');
      let full=true;
      for (const [item,n] of Object.entries(r.needs)) {
        const have=bin[item] ?? 0;
        if (have<n) full=false;
        const cell=row(goods[item],have+' / '+n);
        const carried=[state.player,state.player.pouch].some(s=>s?.item===item && s.count>0);
        if (have<n) {
          const add=button('Add',()=>act('add',r.id,item),false,cell);
          add.setAttribute('aria-label','Add '+goods[item]+' to '+r.title);
          add.disabled=!carried;
        }
      }
      if (full) button(r.finish+' · +'+price(r.value),()=>act('serve',r.id));
    }
    const next=specials[shop.id].find(r=>r.pad>state.paid);
    if (next) paragraph(next.title+' opens at build '+next.pad+'.');
    button('Back to visitors',()=>open('visitors'),true);
  }
}
