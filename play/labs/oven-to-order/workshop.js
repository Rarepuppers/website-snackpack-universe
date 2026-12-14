import {shopFor} from './data/shops.js';

const observers=new WeakMap();
export function observeSpend(s,fn){observers.set(s,fn);}
export function spend(s,cost,category,label=category){
  const c=s.club;
  c.opening??=s.wallet;
  c.spending??={};
  c.spending[category]=(c.spending[category]||0)+cost;
  s.wallet-=cost;
  if(cost>0)observers.get(s)?.(cost,category,label);
}

const catalog={
  bakery:[
    ['basil','Basil planter','window',35,7],['stripe','Striped shelf liner','counter',50,7],['recipe','Framed recipe','wall',75,7],
    ['menu','Copper menu','wall',200,9],['herbs','Hanging herb trio','window',325,9],['gingham','Gingham awning','entrance',450,9],
    ['tile','Tiled window','window',900,16],['books','Reading nook','wall',1400,16],['flowers','Flower boxes','entrance',1800,16],
    ['paint','Painted sign','sign',3000,19],['brass','Brass lettering','sign',4500,19],['lights','Warm bulb marquee','sign',6000,19],
    ['mural','Recipe mural','wall',500,12,'Three flavours'],['arch','Picnic arch','entrance',800,12,'Picnic served']
  ],
  diner:[['check','Checkerboard booth','counter',65,6],['jukebox','Cherry jukebox','wall',700,11],['lights','Popcorn marquee','sign',7200,24]],
  depot:[['barrier','Planter barriers','entrance',75,6],['truck','Sunset truck livery','counter',1500,12],['clock','Departure clock','sign',18000,24]]
};
for(const [shop,rows] of Object.entries({
  bakery:['Herb boxes','Stained-glass menu','Striped patio shade','Copper lettering'],
  diner:['Neon cup','Booth upholstery','Scooter sign','Star marquee'],
  depot:['Loading flags','Painted shutters','Route mural','Illuminated dispatch board']
}))rows.forEach((name,i)=>catalog[shop].push([shop+i,name,['window','wall','entrance','sign'][i],
  [1,3,6,10][i]*shopFor({shopId:shop}).bonusTarget,[7,10,14,16][i]]));
for(const [shop,[a,b,c,d]] of Object.entries({
  bakery:['Honey mosaic','Rose terrazzo','Orchard morning','Lavender sunset'],
  diner:['Cherry checker','Mint diamonds','Sunset strip','Midnight skyline'],
  depot:['Harbour slate','Amber loading bays','Coastal freight','Blue hour docks']
})){
  const unit=shopFor({shopId:shop}).bonusTarget;
  catalog[shop].unshift(['tileA',a,'floor',3*unit,8],['tileB',b,'floor',10*unit,12],
    ['sceneA',c,'background',10*unit,12],['sceneB',d,'background',25*unit,16]);
}
export const campaignCost=s=>Math.ceil(shopFor(s).bonusTarget*.12);
export function campaign(s){
  const c=s.club,fee=campaignCost(s);
  if(s.paid<12||s.wallet<fee||c.promotion||s.boost||s.rushUntil>s.elapsed||s.firstShift==='active')return false;
  spend(s,fee,'Marketing','Local flyers');
  c.promotion=2700;
  return true;
}
export const carrier=s=>Math.min(...shopFor(s).helpers.map(h=>h.pad));
export const projectName={bakery:'Community bake sale',diner:'Cinema night',depot:'Festival convoy'};
export const projectCost=s=>[15000,30000,45000][s.club.stage]*(s.shopId==='depot'?2:1);
export function styles(s) {
  return catalog[s.shopId].map(([id,name,slot,cost,pad,goal])=>{
    const lock=s.paid<pad?'Build '+pad : slot==='sign' && !s.stars?'First star':
      id==='lights' && s.stars<2?'Service star':id==='arch' && !s.club.parties?goal:
      id==='mural' && s.cards.length<3?goal:'';
    return {id,name,slot,cost,lock};
  });
}
export function equip(s,id,slot) {
  const c=s.club;
  if (!id && styles(s).some(v=>v.slot===slot)) {delete c.look[slot];return true;}
  const style=styles(s).find(v=>v.id===id);
  if (!style || style.lock) return false;
  if (!c.owned.includes(id)) {
    if (s.wallet<style.cost) return false;
    spend(s,style.cost,'Decor');
    c.owned.push(id);
  }
  c.look[style.slot]=id;
  if (c.pin===id) c.pin=null;
  return true;
}
export function buildStage(s,expected) {
  const price=projectCost(s);
  if (s.stars!==3 || expected!==s.club.stage || !price || s.wallet<price) return false;
  spend(s,price,'Projects');
  s.club.stage++;
  return true;
}
export const festivalItem={bakery:'bread',diner:'popcorn',depot:'wrapped_pallet'};
export const sponsorship=s=>s.shopId==='depot'?3000:1000;
export function sponsor(s,expected) {
  const c=s.club,price=sponsorship(s);
  const stores=Object.values(s.stations).filter(st=>(st.sells===festivalItem[s.shopId] || st.dispatch) && (!st.pad||s.paid>=st.pad));
  if (c.stage!==3 || c.plaques!==expected || s.wallet<price || stores.reduce((n,t)=>n+t.stock,0)<3) return false;
  let left=3;
  for (const t of stores) {
    const n=Math.min(t.stock,left);
    t.stock-=n;
    if (t.dispatch && !t.stock) t.cycleAt=0;
    left-=n;
  }
  spend(s,price,'Festival');
  c.plaques++;
  return true;
}
export function clubState() {
  return {tracked:null,vip:null,visitLeft:0,nextGuest:0,stamps:[],promotion:0,fastest:0,delivery:0,nextDrop:3600,lastDrop:null,pending:false,owned:[],look:{},pin:null,stage:0,plaques:0,parties:0,wave:0,clock:0,spill:0,
    mishaps:true,staff:null,oven:null,party:null,offer:null,contract:null,medals:[],tips:[],
    card:null,lastCard:-2700,nextOffer:9000,nextSpill:6600,nextShow:0,minute:null,
    report:null,previous:null,best:0,focus:null,bonus:0};
}
export function restoreClub(s,raw) {
  const c=s.club=clubState();
  if (!raw || typeof raw!=='object') return;
  for (const [key,value] of Object.entries(c)) {
    const v=raw[key];
    if (Array.isArray(value)) {if(Array.isArray(v)) c[key]=v.filter(x=>typeof x==='string');}
    else if (typeof value==='number') {if(Number.isSafeInteger(v)&&v>=0)c[key]=v;}
    else if (value===null && (typeof v==='string'||v && typeof v==='object')) c[key]=v;
  }
  if(Number.isFinite(raw.opening)&&raw.opening>=0)c.opening=raw.opening;
  c.spending={};
  for(const key of ['Equipment','Training','Construction','Decor','Festival','Projects','Marketing']){
    const n=raw.spending?.[key];
    if(Number.isFinite(n)&&n>0)c.spending[key]=n;
  }
  c.promotion=Math.min(2700,c.promotion);
  c.visitLeft=Math.min(2700,c.visitLeft);
  if(!c.visitLeft||c.vip!==({bakery:'ribbon',diner:'crunch'})[s.shopId])c.vip=null;
  if(!Object.hasOwn(shopFor(s).prices,c.tracked))c.tracked=null;
  c.pending=raw.pending===true;
  c.mishaps=raw.mishaps!==false;
  c.stage=Math.min(3,c.stage);
  c.spill=Math.min(180,c.spill);
  for (const v of styles(s)) if (raw.look?.[v.slot]===v.id && c.owned.includes(v.id)) c.look[v.slot]=v.id;
  if (!['runner','baker'].includes(c.staff)) c.staff=null;
  if (!['fast','buffer'].includes(c.oven)) c.oven=null;
}

// Unlimited pickup stays free. The crate saves trips, never creates spendable raw stock.
const drops={
  bakery:[['flour','mixer',6],['bread','shelf',6],['croissant','pastryShelf',3]],
  diner:[['corn','popper',6],['popcorn','popcornShelf',6],['burger','burgerShelf',3]],
  depot:[['box_bakery','sort',6],['wrapped_pallet','dock',2]]
};
export function deliveryOptions(s) {
  if(!s.club.delivery || s.paid<carrier(s))return [];
  return drops[s.shopId].flatMap(([item,id,max])=>{
    const t=s.stations[id];
    if(!t||t.pad>s.paid)return [];
    const raw=!!t.recipe;
    const used=raw?t.inputs[item]??0:t.stock;
    const limit=raw?8:t.capacity;
    const count=Math.max(0,Math.min(max,limit-used));
    return [{item,id,count,max,used,limit,value:raw?0:count*shopFor(s).prices[item]}];
  });
}
export function deliver(s,id,ticket) {
  if(ticket!==s.club.delivery)return false;
  const option=deliveryOptions(s).find(v=>v.id===id);
  if(!option?.count)return false;
  const t=s.stations[id];
  if(t.recipe)t.inputs[option.item]=(t.inputs[option.item]??0)+option.count;
  else t.stock+=option.count;
  s.club.delivery=0;
  s.club.nextDrop=s.club.clock+9000;
  s.club.lastDrop={item:option.item,count:option.count};
  if(s.club.card?.delivery)s.club.card=null;
  return true;
}
