import {webKey,selectedSlot,readLocal} from './playtime.js';
import {PLACES,placeById} from './data/places.js';
import {chapters} from './storybook/chapters.js';

const pointer='whoshiding_active_seeker';
const campaign='whoshiding_save_v1';
export const names=['Pip','Sunny','Clover'];
export function switchLocal(from,to,settings,reset){
  if(selectedSlot()!==from || !names[to] || (reset && from!==to)) return location.reload();
  const keys=[campaign,...chapters.map(c=>c.saveKey)];
  // Slot zero keeps its original keys. Take one verified snapshot before the first switch.
  if(localStorage.getItem(pointer)===null){
    const backup=JSON.stringify(keys.map(k=>[k,localStorage.getItem(k)]));
    localStorage.setItem('whoshiding_before_seekers',backup);
    if(localStorage.getItem('whoshiding_before_seekers')!==backup) throw Error('Backup failed');
  }
  const next=reset?null:JSON.parse(localStorage.getItem(webKey(to,campaign)));
  if(reset) for(const k of keys.slice(1)) localStorage.removeItem(webKey(to,k));
  localStorage.setItem(webKey(to,campaign),JSON.stringify({...next,rev:1,contentRev:next?.contentRev??3,settings,savedAt:next?.savedAt??0}));
  localStorage.setItem(pointer,String(to));
  location.replace(location.pathname);
}
export function seekerPage(page,active,save,initial,portrait){
  const rows=names.map((name,i)=>{
    const state=i===active?save:initial?.seekers?.[i]??readLocal(i,campaign)??{};
    const books=i!==active && initial?.seekers ? state.chapters :
      chapters.map(c=>initial?JSON.parse(initial.book?.[c.saveKey]??'null'):readLocal(i,c.saveKey));
    const regions=Array.isArray(state.regions)?state.regions:PLACES.slice(1).map(p=>state.regions?.[p.id]?.best);
    const stars=[state.best,...regions].reduce((n,b)=>n+Object.values(b??{}).reduce((a,v)=>a+Number(v),0),0);
    const ms=(Number(state.activeMs)||0)+books.reduce((n,b)=>n+(Number(b?.activeMs)||0),0);
    const latest=books.reduce((a,b)=>b?.updated>(a?.updated??0)?b:a,null);
    const town=state.now?.placeId??state.town;
    const where=latest?.updated>(state.savedAt??0)?'Storybook':town?placeById(town).short:stars?'Bakery Hills':'Fresh start';
    return `<article class="panel"><img alt="" src="${portrait(i)}"><h2>${name}</h2>
      <small>${where}</small><p>★ ${stars} · ${books.filter(b=>b?.cleared||b?.hunt?.doneAt!=null).length}/${chapters.length} pictures</p>
      <p>${Math.floor(ms/3600000)}h ${Math.floor(ms/60000)%60}m played</p>
      <button class="button ${i===active?'primary':''}" data-a="choose-slot" data-index="${i}">${i===active?'Playing now':'Play as '+name}</button></article>`;
  });
  return page('Seekers',`<div class="seekers">${rows.join('')}</div>
    <div class="actions"><small>Time since update · Saved on this device</small>
    <button class="button" data-a="confirm-reset">Reset ${names[active]}…</button></div>`);
}
