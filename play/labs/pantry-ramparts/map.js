import { atlasEdges, atlasPanels, atlasRegions } from './atlas-layout.js';
import { chapterPins } from './chapter-pins.js';
import { BATTLE_IDS, CHALLENGE_BOARD, ENDLESS_MEDALS, MODE_LABELS, MODES, modeUnlocked } from './data/content.js';

const names=['Flourmill','Oven Lane','Bakery Bridge','Cider Turn','Granary','Rat King'];

export function status(save,index) {
  if (index>=BATTLE_IDS.length) return 'In development';
  if (save.stars[BATTLE_IDS[index]]) return 'Restored';
  if (index===0 || save.stars[BATTLE_IDS[index-1]]) return 'Under siege';
  return 'Locked';
}

export function nextBattle(save) {
  const next=BATTLE_IDS.findIndex(id=>!save.stars[id]);
  return next===-1?BATTLE_IDS.length-1:next;
}

export function chapter({save,selected,battles,button,selectedMode,heroChoice}) {
  const townStatus=status(save,selected);
  const tags={Restored:['saved','✓'],'Under siege':['siege','×'],Locked:['locked','–'],'In development':['locked','–']};
  const pins=names.map((name,index)=>{
    const state=status(save,index);
    const [classes,mark]=tags[state];
    const [x,y]=chapterPins[index];
    return button(`town-${index}`,`<span class="pin-symbol" aria-hidden="true">${mark}</span><span class="pin-name">${name}</span>`,
      `chapter-pin ${classes}`,`style="--px:${x}%;--py:${y}%" aria-label="${name}, ${state}" aria-pressed="${selected===index}"`);
  }).join('');
  const unlocked=['Under siege','Restored'].includes(townStatus);
  const stars=save.stars[BATTLE_IDS[selected]];
  const count=Object.keys(save.stars).length;
  const id=BATTLE_IDS[selected];
  const chapterDone=!!save.stars['rat-king'];
  const hasModes=id===CHALLENGE_BOARD && chapterDone;
  const modes=hasModes?`<div class="map-modes" aria-label="Battle modes">
    ${MODES.map(mode=>button(`mode-${mode}`,MODE_LABELS[mode],'',
      `aria-pressed="${mode===selectedMode}" ${modeUnlocked(save,id,mode)?'':'disabled'}`)).join('')}
    </div>`:'';
  const canChooseHero=unlocked && (save.stars.granary||id==='granary');
  const heroes=canChooseHero?`<div class="map-modes" aria-label="Choose hero">
    ${button('hero-corgi','Corgi','',`aria-pressed="${heroChoice==='corgi'}"`)}
    ${button('hero-waffle','Waffle','',`aria-pressed="${heroChoice==='waffle'}"`)}
    </div>`:'';
  const modeHint=selectedMode==='endless'?
    `Best wave ${save.endless} · ${ENDLESS_MEDALS.filter(wave=>save.endless>=wave).length}/3 medals` :
    selectedMode==='heroic'?`One heart · ${save.heroic?'Cleared':'Six harder waves'}` :
    selectedMode==='iron'?`One elite wave · ${save.iron?'Cleared':'Barracks unavailable'}` : '';
  const lockHint=hasModes && selectedMode==='campaign' && !modeUnlocked(save,id,'iron') ?
    (stars===3?'Clear Heroic to unlock Iron.':'Earn three stars here to unlock Heroic.') : '';
  const startLabel=selectedMode!=='campaign'?`Start ${MODE_LABELS[selectedMode]}`:stars?'Replay':'Start battle';
  const note=townStatus==='In development'?'This town is outside the current chapter preview.':
    townStatus==='Locked'?`Save ${names[selected-1]} to open this road.`:battles[selected].brief;
  return `<header class="topbar map-top">${button('home','‹ Home','flat')}<h2>Bakery Hills Shire</h2>${button('atlas','Kingdoms','flat')}</header>
    <div class="map-layout">
      <nav class="chapter-board" data-bridge="${chapterDone?'cleared':save.stars['bakery-bridge']?'restored':'siege'}" aria-label="Bakery Hills landmarks">${pins}</nav>
      <section class="panel map-brief" aria-labelledby="brief-town">
        <small class="map-count">${count}/${BATTLE_IDS.length} preview battles cleared</small><h3 id="brief-town">${names[selected]}</h3>
        <p class="town-state">${stars?`${stars}/3 stars · ` : ''}${townStatus}</p>
        <p class="map-note">${modeHint||lockHint||note}</p>
        ${modes}${heroes}
        ${button('start',startLabel,'accent',unlocked?'':'disabled')}
      </section>
    </div>`;
}

export function atlas({save,selectedRegion,button}) {
  const names=atlasRegions.map(region=>region.name);
  const status=selectedRegion?save.stars['rat-king']?'Full Game · Preview':'Defeat the Rat King first':`${Object.keys(save.stars).length}/${BATTLE_IDS.length} preview battles cleared`;
  return `<header class="topbar atlas-top">${button('map','‹ Chapter Map','flat')}<h2>Campaign Atlas</h2>${button('home','Home','flat')}</header>
    <div class="atlas-layout">
      <nav class="atlas-scroll" aria-label="Campaign regions"><div class="atlas-board">
        <img src="${atlasPanels[0].art}" alt="" width="1440" height="720">
        <canvas id="atlas-lines" width="1000" height="500" aria-hidden="true"></canvas>
        ${atlasRegions.map(({symbol,x,y},index)=>button(`region-${index}`,`<span class="atlas-symbol" aria-hidden="true">${symbol}</span>
          <span class="atlas-name">${names[index]}</span>`,'atlas-pin',
          `style="--px:${x}%;--py:${y}%" aria-label="${names[index]}" aria-pressed="${selectedRegion===index}"`)).join('')}
      </div></nav>
      <section class="panel atlas-brief" aria-label="Region details">
        <div class="atlas-controls">${button('previous-region','‹','',`aria-label="Previous region" ${selectedRegion===0?'disabled':''}`)}
          <select id="region-list" aria-label="Region list">${atlasRegions.map(({shortName:name},i)=>`<option value="${i}" ${i===selectedRegion?'selected':''}>${name}</option>`).join('')}</select>
          ${button('next-region','›','',`aria-label="Next region" ${selectedRegion===2?'disabled':''}`)}</div>
        <div aria-live="polite"><h3>${names[selectedRegion]}</h3><p class="town-state">${status}</p></div>
        ${selectedRegion===0?button('map','Open chapter','accent'):save.stars['rat-king']?button('offer','See Full Game','accent'):button('region-0','Current region')}
      </section>
    </div>`;
}

export function drawAtlas() {
  const p=document.querySelector('#atlas-lines').getContext('2d');
  p.lineCap='round';
  const anchors=new Map(atlasRegions.map(region=>[region.id,[region.x,region.y]]));
  for (const {from,to,bends,type} of atlasEdges) {
    const points=[anchors.get(from),...bends,anchors.get(to)].map(([x,y])=>[x*10,y*5]);
    const dash=type==='ferry'?[3,13]:[8,9];
    p.beginPath();
    points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));
    p.setLineDash(dash);
    p.strokeStyle='#392b20';
    p.lineWidth=7;
    p.stroke();
    p.strokeStyle='#f2dca2';
    p.lineWidth=3.5;
    p.stroke();
  }
}
