// Counters advance from successful simulation events, never from menu visits.
import { shopFor } from './data/shops.js';

export const briefs={
  bakery:[
    {id:'fold',pad:6,guest:'Belgian-Waffle',portrait:'belgian-waffle',title:'The first fold',stamp:'Pastry lesson',note:'Fold cold butter into dough to keep the layers light.',
      goals:[['butter',1,'Deliver butter to the pastry bench'],['dough',1,'Deliver dough to the pastry bench'],['croissant',1,'Then stock a croissant yourself']]},
    {id:'picnic',pad:13,guest:'Mabel Crumb',portrait:'mabel',title:'Picnic for four',stamp:'Picnic basket',note:'I keep a little dough for the bread shelf before starting pastries.',
      goals:[['bread',2,'Sell loaves'],['croissant',2,'Sell croissants']]},
    {id:'cafe',pad:16,guest:'Old Crust',title:'A slice for later',stamp:'Table flowers',note:'A full shelf means there’s enough for the next neighbour, too.',
      goals:[['cake',1,'Stock a decorated cake yourself'],['reserve',1,'Then sell bread with bread left on its shelf at pickup']]},
  ],
  diner:[
    {id:'combo',pad:11,guest:'Pepper Pete',portrait:'pete',title:'Two ways to serve',stamp:'Ticket stub',note:'Set aside a burger for the window before filling the counter.',
      goals:[['burger',1,'Sell a burger on its own'],['meal',1,'Sell an assembled meal']]},
    {id:'critic',pad:13,guest:'Crispin Zest',portrait:'crispin-zest',title:'The crunch test',stamp:'Signed menu',note:'A warm burger and crisp fries. Worth the trip!',
      goals:[['critic',1,'Serve the critic a meal from the drive-thru trays']]},
    {id:'courier',pad:15,guest:'Tilly Malt',portrait:'tilly-malt',title:'Cold drinks, hot lunch',stamp:'Striped sleeve',note:'I grab the cold drinks last. That keeps the ice from melting.',
      goals:[['shake',2,'Stock shakes yourself'],['window',1,'Sell a meal to a drive-thru driver']]},
  ],
  depot:[
    {id:'sort',pad:5,guest:'Corgi driver',portrait:'drivers',title:'Two stops',stamp:'Freight stamps',note:'Three matching boxes make one pallet. Keep each route together.',
      goals:[['sorted_bakery',1,'Start a pallet of Bakery boxes'],['sorted_popcorn',1,'Start a pallet of Diner boxes']]},
    {id:'lift',pad:14,guest:'Duncan Rusk',portrait:'duncan-rusk',title:'Room for two',stamp:'Dock pennant',note:'Two pallets on one truck add $28. My first run was forty eggs. One arrived.',
      goals:[['double',1,'Send at least two pallets on one truck']]},
    {id:'convoy',pad:22,guest:'Rhoda Rye',portrait:'rhoda-rye',title:'Both lanes rolling',stamp:'Route postcard',note:'One crew, two docks and a road full of snacks.',
      goals:[['dock',1,'Dispatch from the first dock'],['dock2',1,'Dispatch from the second dock']]},
  ],
};

export const specials={
  bakery:[
    {id:'tea',pad:9,title:'Tea box',needs:{bread:1,croissant:1},hint:'Bake bread and a croissant in separate batches.',finish:'Tie the ribbon',value:28},
    {id:'berry',pad:13,title:'Berry cupcake',needs:{batter:1},hint:'Bring batter from the cake mixer. The counter has a mini oven and berries.',finish:'Bake and add berries',value:32},
    {id:'cookie',pad:16,title:'Butter cookie bag',needs:{dough:2,butter:1},hint:'Bring two dough and butter to the cookie press.',finish:'Press and bake six cookies',value:36},
  ],
  diner:[
    {id:'loaded',pad:12,title:'Loaded fries',needs:{fries:1},hint:'Bring hot fries from the fryer to the sauce pump.',finish:'Pump the cheese sauce',value:25},
    {id:'float',pad:18,title:'Popcorn float',needs:{shake:1,popcorn:1},hint:'Bring a shake and popcorn for the crunchy topping.',finish:'Add a scoop and sprinkle',value:52},
  ],
  depot:[
    {id:'shipment',pad:12,title:'Picnic shipment',needs:{sorted_bakery:3,sorted_popcorn:3},hint:'Sort three boxes from each route. The board books a dedicated courier.',finish:'Seal both lots and send',value:205},
  ],
};

export function newService() {
  return {active:null,counts:{},parked:{},claimed:[],bins:{},served:{},proof:[],income:false,focus:null};
}
export const requests=state=>briefs[state.shopId].filter(b=>state.paid>=b.pad && state.firstShift!=='active');
export const offers=state=>specials[state.shopId].filter(b=>state.paid>=b.pad && state.firstShift!=='active');
export const current=state=>requests(state).find(b=>b.id===state.service.active);
export const ready=(state,brief=current(state))=>!!brief && brief.goals.every(([key,n])=>state.service.counts[key]>=n);
export const pilotOpen=state=>state.shopId==='bakery' && state.mabelOrder && !state.mabelOrder.claimed;

export function chooseBrief(state,id) {
  const service=state.service;
  if (pilotOpen(state) || service.active || service.claimed.includes(id) || !requests(state).some(b=>b.id===id)) return false;
  service.active=id;
  service.counts=service.parked[id] ?? {};
  delete service.parked[id];
  return true;
}

export function pauseBrief(state) {
  const service=state.service;
  if (!service.active || ready(state)) return false;
  service.parked[service.active]=service.counts;
  service.active=null;
  service.counts={};
  return true;
}

export function collectBrief(state) {
  if (!ready(state)) return false;
  const service=state.service;
  service.claimed.push(service.active);
  service.active=null;
  service.counts={};
  return true;
}

export function addIngredient(state,id,item) {
  const recipe=offers(state).find(r=>r.id===id);
  const player=state.player;
  const slot=[player,player.pouch].find(s=>s?.item===item && s.count>0);
  if (!slot || !recipe || !Object.hasOwn(recipe.needs,item)) return false;
  const bin=state.service.bins[id] ??= {};
  const amount=Math.min(slot.count,recipe.needs[item]-(bin[item] ?? 0));
  if (amount<=0) return false;
  bin[item]=(bin[item] ?? 0)+amount;
  slot.count-=amount;
  if (!slot.count) {
    slot.item=null;
    if (slot===player && player.pouch) Object.assign(player,player.pouch);
    player.pouch=null;
  }
  return true;
}

export function serveSpecial(state,id) {
  const recipe=offers(state).find(r=>r.id===id);
  const {bins,served}=state.service;
  if (!recipe || !Object.entries(recipe.needs).every(([item,n])=>bins[id]?.[item]===n)) return false;
  delete bins[id];
  served[id]=(served[id] ?? 0)+1;
  state.wallet+=recipe.value;
  state.revenue+=recipe.value;
  state.sold++;
  state.sales.push({at:state.elapsed,price:recipe.value});
  return true;
}

export const proofs={
  bakery:{keys:['bread','croissant','cake'],label:'Sell bread, a croissant and a cake'},
  diner:{keys:['critic'],label:'Serve a meal to the critic'},
  depot:{keys:['double'],label:'Dispatch two or more pallets together'},
};

export function serviceEvents(state) {
  const service=state.service;
  const brief=service.active && current(state);
  const finished=state.paid===shopFor(state).pads.length;
  const keys=proofs[state.shopId].keys;
  if (!brief && (!finished || state.stars>=2)) return;
  const count=(key,n=1,forVisitor=true)=>{
    if (finished && keys.includes(key) && !service.proof.includes(key)) service.proof.push(key);
    const goal=forVisitor && brief && brief.goals.find(g=>g[0]===key);
    if (goal) service.counts[key]=Math.min(goal[1],(service.counts[key] ?? 0)+n);
  };
  for (const e of state.events) {
    if (e.kind==='drop' && e.station) {
      const station=state.stations[e.station];
      if (brief?.id==='fold' && (station.recipe==='pastry' ||
        (station.sells==='croissant' && service.counts.butter && service.counts.dough))) count(e.item);
      if ((brief?.id==='cafe' || brief?.id==='courier') && station.sells===e.item) count(e.item);
    } else if (e.kind==='pallet_start') count(e.source);
    else if (e.kind==='truck_dispatch') {
      count(e.station);
      if (e.load>=2) count('double');
    } else if (['register_bell','critic_happy','drive_thru_chime'].includes(e.kind)) {
      const eligible=brief?.id==='picnic' || brief?.id==='combo';
      count(e.item,e.units,eligible);
      if (e.extra) count(e.extra.item,1,eligible);
      if (e.kind==='critic_happy') count('critic');
      if (e.kind==='drive_thru_chime' && e.item==='meal') count('window');
      if (((e.item==='bread' && e.reserve) || (e.extra?.item==='bread' && e.extra.reserve)) && service.counts.cake) count('reserve');
    }
  }
}

export function rating(state) {
  const service=state.service;
  const proved=state.stars>=2 || proofs[state.shopId].keys.every(k=>service.proof.includes(k));
  if (state.incomeTargetSince!==null && state.elapsed-state.incomeTargetSince>=60) service.income=true;
  return Math.max(state.stars,proved ? (service.income ? 3 : 2) : 1);
}

export const priorities={
  bakery:{bread:['flour','dough','bread'],croissant:['flour','dough','butter','pastry','croissant'],cake:['eggs','batter','cake_plain','cake']},
  diner:{popcorn:['corn','popcorn'],meal:['patty_raw','patty','bun','burger','potato','fries','meal'],shake:['milk','shake']},
  depot:{inbound:['box_bakery','box_popcorn','box_mixed'],dispatch:['pallet_load','wrapped_pallet']},
};

export function focusOptions(state) {
  const shop=shopFor(state);
  if (!shop.helpers.some(h=>h.pad<=state.paid)) return [];
  return Object.keys(priorities[state.shopId]).filter(key=>shop.dispatch ||
    shop.stations.some(s=>s.sells===key && (s.pad ?? 0)<=state.paid));
}

export function setFocus(state,key) {
  if (key && !focusOptions(state).includes(key)) return false;
  state.club.focus=null;
  state.service.focus=key ? {key,left:3} : null;
  return true;
}

export function favoured(state,task,key=state.service.focus?.key) {
  if (!priorities[state.shopId][key]?.includes(task.item)) return false;
  if (task.item==='dough') return (task.target.recipe==='pastry')===(key==='croissant');
  if (key==='meal' && ['burger','fries'].includes(task.item)) return task.target.id==='mealAssembly';
  return true;
}

export function restoreService(state,raw) {
  const service=state.service=newService();
  if (!raw) return;
  service.claimed=requests(state).filter(b=>raw.claimed?.includes?.(b.id)).map(b=>b.id);
  const clamp=(value,max)=>Number.isSafeInteger(value) ? Math.max(0,Math.min(max,value)) : 0;
  for (const b of requests(state)) {
    if (raw.parked?.[b.id] && !service.claimed.includes(b.id)) {
      service.parked[b.id]=Object.fromEntries(b.goals.map(([key,max])=>[key,clamp(raw.parked[b.id][key],max)]));
    }
  }
  if (chooseBrief(state,raw.active)) {
    for (const [key,max] of current(state).goals) service.counts[key]=clamp(raw.counts?.[key],max);
  }
  for (const {id,needs} of offers(state)) {
    if (raw.bins?.[id]) service.bins[id]=Object.fromEntries(Object.entries(needs).map(([key,max])=>[key,clamp(raw.bins[id][key],max)]));
    if (raw.served?.[id]) service.served[id]=clamp(raw.served[id],Number.MAX_SAFE_INTEGER);
  }
  service.proof=proofs[state.shopId].keys.filter(key=>raw.proof?.includes?.(key));
  service.income=raw.income===true;
  const left=clamp(raw.focus?.left,3);
  if (left && focusOptions(state).includes(raw.focus.key)) service.focus={key:raw.focus.key,left};
}

// Kept away from the walk-up transfer points. The same counter opens from Pause.
export const counters={
  bakery:{x:-5.6,z:.1,host:'shopper_gran',trim:'#b94d58'},
  diner:{x:-5.65,z:5.45,host:'shopper_biker',trim:'#299589'},
  depot:{x:-5.65,z:3.55,host:'driver_barkbq',trim:'#376fa2'},
};
