import { PLACES, bakery } from './data/places.js';
import { localSecrets } from './data/secret-clues.js';
import { districtOpen } from './ui.js';
import { artworkUrl } from './artwork.js';

const spreads = [
  [bakery,'Pack a picnic','🧺',[
    ['banner','Raise the bunting','🚩'],['pie','Check the pie','🥧'],
    ['apples','Pick an apple','🍎'],['tractor','Start the tractor','🚜']]],
  [bakery,'Invite the guests','🔔',[
    ['bell','Ring the pie bell','🔔'],['duckpond','Visit the ducks','🦆'],['sheep','Wake the sheep','🐑']]],
  [PLACES[1],'Find the way','⚓',[
    ['tide','Spot the buoy','🌊'],['shell','Listen to a shell','🐚'],['beacon','Light the beacon','💡']]],
  [PLACES[2],'Prepare supper','🏮',[
    ['pepper','Pick a pepper','🌶️'],['pot','Stir the pot','🍲'],['lantern','Light a lantern','🏮']]],
  [PLACES[3],'Start the party','🐾',[
    ['letters','Post an invitation','✉️'],['pup','Find the puppy on wheels','🐶'],['band','Tap the parade drum','🥁']]],
];

export const pages = spreads.map(([place,title,stamp,items],index)=>({
  place,title,stamp,id:index ? place.id : 'picnic',
  rows:items.map(([id,label,icon])=>{
    const district=place.districts.findIndex(d=>localSecrets(place,d.bounds,[]).some(s=>s.id===id));
    if(district<0) throw Error('Missing notebook scenery '+id);
    const {clue,area,look}=localSecrets(place,place.districts[district].bounds,[]).find(s=>s.id===id);
    return {id,label,icon,place,key:place.id+'/'+id,district,clue,area,look};
  }),
}));
const entries=pages.flatMap(p=>p.rows);
const state=save=>save.notebookV1??={};
const progress=(save,place)=>place.free?save:save.regions?.[place.id];
export function readBook(save,canPlay){
  const book=state(save);
  // Paid towns can appear in free Daily Hunts. Only import their secrets
  // while entitled. Retain previously earned stamps through a revocation.
  const paid=new Set(book.earned??[]);
  for(const r of entries) if(!r.place.free && canPlay(r.place) &&
    progress(save,r.place)?.secrets?.includes(r.id)) paid.add(r.key);
  book.earned=[...paid];
  const found=r=>r.place.free ? !!save.secrets?.includes(r.id) : paid.has(r.key);
  const count=p=>p.rows.filter(found).length;
  const total=pages.slice(1).reduce((n,p)=>n+count(p),0);
  const pin=entries.find(r=>r.key===book.pin && !found(r) && canPlay(r.place));
  if(!pin) delete book.pin;
  return {book,found,count,total,pin};
}
export function routeFor(save,row){
  const best=progress(save,row.place)?.best??{};
  const open=districtOpen(best,row.district);
  const index=open?row.district:row.place.districts.findIndex((_,i)=>!best[i+1]);
  return {open,index,name:row.place.districts[index].name};
}
const cover=p=>artworkUrl('./mockups/assets/'+p.cover+'.webp');
export function notebook({save,canPlay,store,shop,visit,portrait}){
  const dialog=document.createElement('dialog');
  dialog.className='journal';
  dialog.setAttribute('aria-label','Seeker’s Notebook');
  document.body.append(dialog);
  let row,area=false,filter=false,ending=false;
  function render(){
    const {book,found,count,total,pin}=readBook(save,canPlay);
    const page=pages.find(p=>p.id===book.page)??pages[0];
    const allowed=canPlay(page.place);
    const done=count(page)===page.rows.length;
    const finale=total===12 && canPlay(PLACES[1]);
    const r=allowed?page.rows.find(e=>e.key===row&&!found(e)):null;
    const route=r&&routeFor(save,r);
    const tabs=pages.map((p,i)=>`<button data-page="${p.id}" aria-pressed="${p===page}">
      <span>${pin?.place===p.place&&p.rows.includes(pin)?'⚑ ':''}${i?p.place.short:'My picnic'}</span>
      <small>${canPlay(p.place)?count(p)===p.rows.length?'✓ Complete':count(p)+'/'+p.rows.length:'Full Game'}</small></button>`).join('');
    const list=!allowed?"":page.rows.filter(e=>!filter||!found(e)||done).map(e=>`<button class="entry" data-row="${e.key}" ${found(e)?'disabled':''} aria-pressed="${e===r}">
      <span class="tick">${found(e)?'✓':''}</span><img class="sketch" alt="" src="${portrait({kind:'prop',look:e.look},'notebook:'+e.key)}">
      ${e.label}<small>${found(e)?'Found':pin===e?'⚑ Pinned':'Clue ›'}</small></button>`).join('');
    const clue=r?`<aside>${r.clue} <b>${area?r.area+' · ':''}${route.open?route.name:'Clear Hunt '+(route.index+1)+' first'}</b>
      <div><button data-act="area">Area hint</button><button data-act="pin">${pin===r?'Unpin':'Pin clue'}</button>
      <button class="go" data-act="visit">${route.open?'Go to hunt':'Play Hunt '+(route.index+1)}</button></div></aside>`:'';
    const preview=`<aside><b>Three discoveries in ${page.place.short}</b><p>This page is part of Full Game.</p>
      <button data-page="bakery-hills">Back to Bakery Hills</button>
      ${shop&&!save.settings.kid?'<button data-act="shop">See Full Game price</button>':''}</aside>`;
    const reward=done&&allowed?`<aside class="reward">${page.stamp} ${page===pages[0]?'Picnic packed!':page.place.short+' complete! Stamp earned.'}
      <button data-act="ending">${finale?'See the surprise':'See picture'}</button></aside>`:'';
    dialog.innerHTML=`<header><strong>Seeker’s Notebook</strong><span>${total}/12 across four towns</span><button data-act="close" aria-label="Close notebook">✕</button></header>
    <div class="spread"><nav>${tabs}</nav><section>
      ${ending&&allowed&&done?`<div class="panorama">${(finale?PLACES:[page.place]).map(p=>`<img src="${cover(p)}" alt="${p.short}">`).join('')}</div>
      <h2>${finale?'A surprise for Corgi!':page.title+' ✓'}</h2>
      <p>${finale?'Four stamps, four towns. Everyone made it to the picnic!':'A keepsake from '+page.place.short}</p><button data-act="return">Back to list</button>`:
      `<div class="book-title"><h2>${page.title}</h2>${allowed?`<b>${count(page)}/${page.rows.length}</b>`:''}
      ${allowed&&!done?'<button data-act="filter">'+(filter?'Show all':'Still looking')+'</button>':''}</div>
      ${allowed?list+clue+reward:'<img class="teaser" alt="" src="'+cover(page.place)+'">'+preview}
      ${!canPlay(PLACES[1])&&allowed?'<p>Bakery Hills included · 3 more towns in Full Game</p>':''}`}
    </section></div>`;
    if(r&&dialog.open) dialog.querySelector('aside').scrollIntoView({block:'nearest'});
  }
  function open(){
    row=state(save).pin;
    ending=area=filter=false;
    render();store();
    dialog.showModal();
    dialog.querySelector('aside')?.scrollIntoView({block:'nearest'});
  }
  dialog.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const book=state(save);
    if(b.dataset.page){
      dialog.scrollTop=0;
      const destination=pages.find(p=>p.id===b.dataset.page);
      if(destination && shop && !save.settings.kid && !canPlay(destination.place))return shop();
      book.page=b.dataset.page;
      row=null;area=filter=ending=false;
    }
    if(b.dataset.row){row=b.dataset.row;area=false;}
    const choice=entries.find(r=>r.key===row);
    switch(b.dataset.act){
      case 'close':return dialog.close();
      case 'shop':if(!save.settings.kid && !canPlay(pages.find(p=>p.id===book.page).place))shop?.();return;
      case 'filter':filter=!filter;break;
      case 'area':area=true;break;
      case 'ending':ending=true;break;
      case 'return':ending=false;break;
      case 'pin':book.pin=book.pin===row?null:row;break;
      case 'visit':
        if(!choice||!canPlay(choice.place))return;
        book.pin=row;store();dialog.close();
        return visit(choice.place,routeFor(save,choice).index+1);
    }
    render();store();
    if(b.dataset.page)dialog.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  };
  return {open,dialog,refresh(){if(dialog.open)render();}};
}
