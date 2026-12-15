import { shopFor } from './data/shops.js';

export const finishes=[
  {id:'swirl',shop:'bakery',pad:6,base:'bread',name:'Vanilla swirl',flavour:'Vanilla',seconds:2,bonus:1.5},
  {id:'ribbon',shop:'bakery',pad:9,base:'croissant',name:'Strawberry ribbon',flavour:'Strawberry',seconds:3,bonus:1.6},
  {id:'crown',shop:'bakery',pad:12,base:'cake',name:'Chocolate crown',flavour:'Chocolate',seconds:4,bonus:1.7},
  {id:'jam',shop:'bakery',pad:6,base:'bread',name:'Jam toast',flavour:'Raspberry jam',seconds:4,bonus:2.2},
  {id:'coffee',shop:'bakery',pad:16,base:'bread',name:'Breakfast for two',flavour:'Coffee',seconds:5,bonus:2.8},
  {id:'salt',shop:'diner',pad:2,base:'popcorn',name:'Sea salt tub',flavour:'Sea salt',seconds:2,bonus:1.25},
  {id:'crunch',shop:'diner',pad:6,base:'popcorn',name:'Cocoa crunch',flavour:'Chocolate',seconds:2,bonus:1.5},
  {id:'split',shop:'diner',pad:15,base:'shake',name:'Banana split shake',flavour:'Banana',seconds:3,bonus:1.6},
];
export const menuFor=s=>finishes.filter(r=>r.shop===s.shopId && s.paid>=r.pad && s.firstShift!=='active');
export const basePrice=(s,r)=>{
  const shop=shopFor(s);
  return shop.prices[r.base]*(s.paid>=shop.displayPad ? 1.2 : 1)*(s.paid>=shop.pads.length ? 1.25 : 1);
};
export const premium=(s,r)=>Math.round(basePrice(s,r)*r.bonus);
export const carried=(p,item)=>[p,p.pouch].find(slot=>slot?.item===item && slot.count>0);

export function restoreFinish(s,raw) {
  const menu=menuFor(s);
  s.cards=menu.filter(r=>raw.cards?.includes?.(r.id)).map(r=>r.id);
  const job=raw.finish;
  const recipe=menu.find(r=>r.id===job?.id);
  s.finish=recipe && Number.isInteger(job.left) && job.left>=0 && job.left<=recipe.seconds*30
    ? {id:recipe.id,left:job.left,returning:job.returning===true} : null;
}

// The reserved unit lives here, outside ordinary stock, until collected or sold.
export function finishAction(s,action,id,limit) {
  const r=menuFor(s).find(recipe=>recipe.id===id);
  if (!r) return false;
  const p=s.player, job=s.finish;
  if (action==='start') {
    const slot=carried(p,r.base);
    if (job || s.kitchen.job || !slot) return false;
    if (!--slot.count) {
      if (slot===p) Object.assign(p,p.pouch ?? {item:null,count:0});
      p.pouch=null;
    }
    s.finish={id,left:r.seconds*30,returning:false};
    return true;
  }
  if (job?.id!==id) return false;
  if (action==='cancel' && job.left) {
    const slot=carried(p,r.base);
    const spare=s.shopId==='diner' && !p.pouch;
    if (p.count+(p.pouch?.count ?? 0)>=limit || (!slot && p.count && !spare)) {
      job.returning=true;
      return true;
    }
    if (slot) slot.count++;
    else if (p.count) p.pouch={item:r.base,count:1};
    else Object.assign(p,{item:r.base,count:1});
  } else if (action==='sell' && !job.left && !job.returning) {
    const value=saleValue(s,r);
    if(s.club.vip===id){
      if(!s.club.stamps.includes(id))s.club.stamps.push(id);
      s.club.vip=null;s.club.visitLeft=0;
    }
    s.wallet+=value;
    s.revenue+=value;
    s.sold++;
    if (!s.cards.includes(id)) s.cards.push(id);
  } else return false;
  s.finish=null;
  return true;
}

export const visitors={
  bakery:{id:'ribbon',name:'Rosie Pop',role:'Circus baker',line:'A berry ribbon for the big top!'},
  diner:{id:'crunch',name:'Hugo Vale',role:'Theatre owner',line:'Cocoa crunch for opening night, please!'}
};
export function featured(s){
  const guest=visitors[s.shopId],c=s.club;
  if(!guest||s.club.pending||!s.cards.length||c.clock<c.nextGuest||c.vip||c.party||c.contract||c.offer||c.spill||s.kitchen.challenge||
    s.service.active||s.finish||s.kitchen.job||s.rushUntil>s.elapsed||s.nextRush-s.elapsed<91)return;
  return menuFor(s).find(r=>r.id===guest.id);
}
export function inviteGuest(s){
  const r=featured(s);
  if(!r)return false;
  s.club.vip=r.id;
  s.club.visitLeft=2700;
  s.club.nextGuest=s.club.clock+9000;
  return true;
}
export const saleValue=(s,r)=>Math.round(premium(s,r)*(s.club.vip===r.id?1.5:1));
