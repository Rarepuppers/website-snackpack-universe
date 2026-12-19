// Positions are percentages of the painting. Roads use its native pixel grid.
const towns = [
  {id:'bakery-hills',name:'Bakery Hills',x:19,y:56,flag:[15,21]},
  {id:'snackville',name:'Snackville',x:50,y:32,flag:[42,6]},
  {id:'chilli-ridge',name:'Chilli Ridge',x:82,y:32,flag:[65,16]},
  {id:'honey-harbour',name:'Honey Harbour',x:71,y:75,flag:[65,45]},
];
const west='M487 484 Q529 495 565 479 T727 491';
const bridge=west+' Q800 428 878 502';
const north=' Q817 435 811 413 Q788 380 829 337 L913 301';
const south=' Q1023 525 1131 566';
const ridge=' Q1091 509 1145 435 L1282 376 Q1357 352 1433 310';
const roads={
  '01':west+' L797 464'+north,
  '02':bridge+south+ridge,
  '03':bridge+south,
  '12':'M1002 307 L1099 281 Q1147 224 1206 216 L1304 252 L1396 286',
  '13':'M890 305 L829 337 Q783 375 811 413 L857 496'+south,
  '23':'M1433 310 Q1357 352 1282 376 L1145 435 Q1091 509 1131 566',
};
const preference='whos-hiding-world-labels';
export function mountWorld(root,{current,back,list,travel,action,calm,price}){
  const from=Math.max(0,towns.findIndex(t=>t.id===current));
  let selected=from, labels=true, travelling=false;
  try { labels=localStorage.getItem(preference)!=='off'; } catch {}
  const [x,y]=towns[from].flag;
  root.innerHTML=`<div class="wm-stage">
    <div class="wm-art">
      <svg class="wm-road" viewBox="0 0 1846 852" aria-hidden="true">
        <path fill="none" stroke="#924209" stroke-width="21" stroke-linecap="round" stroke-dasharray="0.1 34"/>
        <path fill="none" stroke="#ffe941" stroke-width="14" stroke-linecap="round" stroke-dasharray="0.1 34"/>
        <g class="wm-arrows" fill="#ffea39" stroke="#964800" stroke-width="4" stroke-linejoin="round"></g>
        <g class="wm-walker" visibility="hidden" stroke="#51280d" stroke-width="4">
          <path d="M-12 -8l-6 7 M12 -8l6 7" stroke-width="9"/>
          <rect x="-25" y="-54" width="50" height="45" rx="16" fill="#ffcf6d"/>
          <path d="M-32 -44Q-26 -75 12 -59L30 -43Z" fill="#ce3420"/>
          <circle cx="-10" cy="-30" r="2"/><circle cx="10" cy="-30" r="2"/>
          <path d="M-4 -24q4 5 8 0" fill="none"/>
        </g>
      </svg>
      <i class="wm-light"></i>
      <i class="wm-ripple"></i>
      <div class="wm-flag" style="left:${x}%;top:${y}%"><span>You are here</span></div>
      ${towns.map((t,i)=>`<button class="wm-town" data-town="${t.id}" style="left:${t.x}%;top:${t.y}%" aria-label="${t.name}${i===from?', you are here':''}"><span>${t.name}</span></button>`).join('')}
      <button class="wm-go"></button>
    </div>
    <div class="wm-choices">
      ${towns.map(t=>`<button>${t.name}</button>`).join('')}
    </div>
    <div class="wm-tools">
      <button class="wm-back" aria-label="Back">←</button><h1 id="title">World Map</h1>
      <button class="wm-list">List</button><button class="wm-book" data-a="notebook">Notebook</button><button class="wm-toggle">Labels <i></i></button>
    </div>
  </div>`;
  const get=s=>root.querySelector(s);
  const buttons=[...root.querySelectorAll('.wm-town')];
  const choices=[...root.querySelectorAll('.wm-choices button')];
  const paths=root.querySelectorAll('.wm-road path[stroke-dasharray]');
  const go=get('.wm-go');
  const reduced=calm||matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.toggle('wm-still',reduced);
  function select(i){
    if(travelling)return;
    selected=i;
    const dest=towns[i];
    const route=roads[[from,i].sort().join('')];
    for(const p of paths) p.setAttribute('d',route||'');
    const arrows=get('.wm-arrows');
    arrows.replaceChildren();
    if(route){
      const path=paths[0],length=path.getTotalLength();
      for(const t of length>500?[.27,.79]:[.5]){
        const point=path.getPointAtLength(length*t);
        const next=path.getPointAtLength(length*t+(from<i?6:-6));
        const angle=Math.atan2(next.y-point.y,next.x-point.x)*180/Math.PI;
        const arrow=document.createElementNS('http://www.w3.org/2000/svg','path');
        arrow.setAttribute('d','M-14 -19 L17 0 L-14 19 Z');
        arrow.setAttribute('transform',`translate(${point.x} ${point.y}) rotate(${angle})`);
        arrows.append(arrow);
      }
    }
    for(const group of [buttons,choices]){
      group.forEach((btn,j)=>btn.setAttribute('aria-pressed',String(j===i)));
    }
    const label=action(dest.id,i===from);
    go.textContent=label+' ➜';
    go.setAttribute('aria-label',label+' · '+dest.name);
    go.style.left=dest.x+'%';
    go.style.top=(dest.y+11)+'%';
    get('.wm-toggle').setAttribute('aria-pressed',String(labels));
    root.classList.toggle('wm-hide',!labels);
  }
  for(const group of [buttons,choices]) group.forEach((btn,i)=>{
    const town=towns[i];
    if(price && action(town.id,false)==='Full Game'){
      btn.setAttribute('aria-label',town.name+', see Full Game price');
      const label=btn.querySelector('span') ?? btn;
      label.insertAdjacentHTML('afterbegin','<svg width="1em" height="1em" viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M5 7V5a3 3 0 1 1 6 0v2"/><rect x="2" y="7" width="12" height="8" rx="2" fill="currentColor"/></svg>');
    }
    btn.onclick=()=>{if(!travelling && !price?.(town.id))select(i);};
  });
  get('.wm-toggle').onclick=()=>{
    if(travelling)return;
    labels=!labels;
    try { localStorage.setItem(preference,labels?'on':'off'); } catch {}
    select(selected);
  };
  get('.wm-back').onclick=back;
  get('.wm-list').onclick=list;
  go.onclick=()=>{
    if(travelling)return;
    const id=towns[selected].id;
    if(price?.(id))return;
    travelling=true;
    if(reduced||from===selected||action(id,false)!=='Travel')return travel(id);
    const path=paths[0],length=path.getTotalLength(),walker=get('.wm-walker');
    walker.setAttribute('visibility','visible');
    const start=performance.now();
    function step(now){
      if(!walker.isConnected||walker.closest('dialog:not([open])'))return;
      const t=Math.min(1,Math.max(0,(now-start)/750));
      const p=path.getPointAtLength(length*(from<selected?t:1-t));
      walker.setAttribute('transform',`translate(${p.x} ${p.y-7*Math.abs(Math.sin(t*18))})`);
      if(t<1)requestAnimationFrame(step);
      else travel(id);
    }
    requestAnimationFrame(step);
  };
  select(from);
}
