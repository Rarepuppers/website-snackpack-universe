import {PLACES} from './data/places.js';
import {makeHunt,cardFor} from './crowd.js';
import {chapters} from './storybook/chapters.js';
import {readLocal} from './playtime.js';
import {WIDTH,HEIGHT} from './storybook/targets.js';
import {pages} from './notebook.js';

export const sources=[...PLACES.map(p=>p.short),...chapters.map(c=>c.title)];
const groups=['All','Cast','People','Animals','Objects'];
// Unlike generated figure indices, these costume keys survive reordering.
const subject=f=>f.kind==='npc'?'person:'+ [f.head,f.shirt,f.held,f.pose].join(':'):f.kind+':'+f.look;
export function record(save,place,f){
  const found=save.finds??=[];
  const key=place.id+'/'+subject(f);
  if (!found.includes(key)) found.push(key);
}
const cache=new Map();
function catalog(place){
  if(cache.has(place.id)) return cache.get(place.id);
  const rows=new Map();
  for(const [i,d] of place.districts.entries()){
    const hunt=makeHunt(place,i+1,0,d.count);
    for(const id of hunt.targets){
      const f=hunt.figures[id], key=subject(f);
      if(!rows.has(key)) rows.set(key,{key,f,...cardFor(f),group:{cast:1,npc:2,animal:3,object:4}[f.kind],appearances:[]});
      rows.get(key).appearances.push({hunt:i+1,id});
    }
  }
  const list=[...rows.values()];
  cache.set(place.id,list);
  return list;
}
function category(name){
  if(/^(Granny|Corgi|Panda|Honey-Beats|Captain Comb|Foxy|Pork-)/.test(name))return 1;
  if(/goose|Tuppence|Nana Naan|gull|cat$|goat|rooster|pup|rabbit|sheepdog|piglet|horse|birds/i.test(name))return 3;
  if(/^Judge |^Major |carrier|seller|judge$|painter|angler|violinist|champion|drummer|picker|passengers|dancer|helper|shearer|child|watcher|tender|brass|twins|rider|guard|shepherd/i.test(name))return 2;
  return 4;
}
export function rowsFor(index,save,book,slot){
  const place=PLACES[index];
  if(!place){
    const c=chapters[index-PLACES.length];
    const data=book?JSON.parse(book[c.saveKey]??'null'):readLocal(slot,c.saveKey);
    return c.targets.map(t=>({...t,group:t.cast?1:category(t.name),source:c.title,
      found:data?.cleared||data?.seen?.includes(t.id)||data?.hunt?.found?.includes(t.id)}));
  }
  const region=place.free?save:save.regions[place.id];
  return catalog(place).map(row=>{
    const found=save.finds?.includes(place.id+'/'+row.key)||region?.collection?.includes(row.key)||
      (place.free && row.f.kind==='cast' && save.stickers.includes(row.f.look))||
      row.appearances.some(a=>{
        if(region?.best?.[a.hunt]>0 && save.legacyLayout!==true)return true;
        const run=save.now?.placeId===place.id && save.now.huntId===a.hunt?save.now:save.interrupted?.[place.id+'/'+a.hunt];
        return run?.seed===0 && run.count===place.districts[a.hunt-1].count && Array.isArray(run.hunt?.found) && run.hunt.found.includes(a.id);
      });
    return {...row,found,source:row.appearances.map(a=>place.districts[a.hunt-1].name).join(' · ')};
  });
}
export function findsPage(page,index,group,save,book,slot,owned){
  const available=i=>owned || !save.settings.kid || i<PLACES.length || chapters[i-PLACES.length].free;
  const rows=rowsFor(index,save,book,slot);
  const select=(id,items,current)=>`<select aria-label="${id}" class="button" id="${id}">${items.map((name,i)=>id==="Collection" && !available(i)?"":`<option value="${i}" ${i===current?'selected':''}>${name}</option>`).join('')}</select>`;
  const picnic=pages[0].rows.every(r=>save.secrets.includes(r.id));
  const shown=rows.filter(r=>!group||r.group===group);
  return page('My finds',`<div class="actions">${select('Collection',sources,index)}${select('Type',groups,group)}
    <strong>${shown.filter(r=>r.found).length} / ${shown.length} · ${!(PLACES[index]??chapters[index-PLACES.length]).free?'Full Game':'Free'}</strong>
    ${!index&&picnic?'<span class="badge">✓ Picnic packed</span>':''}</div>
    <div class="find-grid">${shown.map(r=>`<article class="panel"><span class="find-thumb" ${r.found?'data-row="'+rows.indexOf(r)+'"':''}>${r.found?'✓':'?'}</span>
    <div><strong>${r.found?r.name:groups[r.group]}</strong><small>${r.source}</small>${r.found?'<small>'+r.clue+'</small>':''}</div></article>`).join('')||'<p>No cards of this type here.</p>'}</div>`);
}
export async function fillThumbs(container,index,rows,native,portrait){
  const c=chapters[index-PLACES.length];
  const nodes=container.querySelectorAll('[data-row]');
  if(!nodes.length)return;
  let url;
  if(c && !c.panels){
    url=native?(await import('./storybook/'+c.image+'.js')).default:'./storybook/'+c.image;
  }
  for(const node of nodes){
    if(!node.isConnected)break;
    const r=rows[+node.dataset.row];
    if(!c){
      await new Promise(requestAnimationFrame);
      if(!node.isConnected)break;
      node.style.backgroundImage='url('+portrait(r.f,'find:'+r.key)+')';
    }else if(c.panels){
      const src=native?(await import('./storybook/'+r.card+'.js')).default:'./storybook/'+r.card;
      node.style.backgroundImage='url('+src+')';
      node.style.backgroundSize='contain';
      node.style.backgroundPosition='center';
      node.style.backgroundRepeat='no-repeat';
    }else{
      const {left,right,top,bottom}=r.bounds,w=c.width??WIDTH,h=c.height??HEIGHT;
      const size=Math.max(right-left,bottom-top)+14;
      node.style.backgroundImage='url('+url+')';
      node.style.backgroundSize=w/size*100+'% '+h/size*100+'%';
      node.style.backgroundPosition=(left+right-size)/2/(w-size)*100+'% '+(top+bottom-size)/2/(h-size)*100+'%';
    }
    node.textContent='';
  }
}
