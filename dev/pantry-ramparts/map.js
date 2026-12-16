import { atlasEdges, atlasPanels, atlasRegions } from './atlas-layout.js';
import { chapterPins } from './chapter-pins.js';
import { vistaDressing } from './vista-dressing.js';
import { BAKERY_IDS, BATTLE_IDS, CHALLENGE_BOARD, ENDLESS_MEDALS, HEROES, HONEY_CHALLENGE, MODE_LABELS, MODES, RIDGE_CHALLENGE, TWO_SPANS_GOAL, campaignAccess, challengeRecord, heroUnlocked, kingdomFor, modeUnlocked } from './data/content.js';

const ridgePins=[[12,65],[24,58],[39,50],[54,65],[70,56],[86,35]];
const honeyPins=[[12,62],[26,65],[43,69],[57,55],[73,63],[84,40]];

export function status(save,index) {
  return campaignAccess(save,BATTLE_IDS[index]);
}

export function nextBattle(save,ids=BATTLE_IDS) {
  const accessible=ids.filter(id=>['Under siege','Restored'].includes(campaignAccess(save,id)));
  const next=accessible.find(id=>!save.stars[id])??accessible.at(-1);
  return BATTLE_IDS.indexOf(next);
}

export function chapter({save,selected,battles,button,selectedMode,heroChoice}) {
  const id=BATTLE_IDS[selected];
  const region=kingdomFor(id);
  const local=region.battles.indexOf(id);
  const honey=region.id==='honey';
  const ridge=region.id==='ridge';
  const positions=ridge?ridgePins:honey?honeyPins:chapterPins;
  const townStatus=status(save,selected);
  const tags={Restored:['saved','✓'],'Under siege':['siege','×'],Locked:['locked','–'],'In development':['locked','–'],'Full Game':['locked','–']};
  const townStates=region.battles.map(battle=>campaignAccess(save,battle));
  const nextTown=townStates.indexOf('Under siege');
  const pins=region.names.map((name,position)=>{
    const index=BATTLE_IDS.indexOf(region.battles[position]);
    const state=townStates[position];
    const isNext=position===nextTown;
    const [classes,mark]=tags[state];
    const [x,y]=positions[position];
    return button(`town-${index}`,`<span class="pin-symbol" aria-hidden="true">${mark}</span><span class="pin-name">${name}</span>${isNext?'<span class="pin-next" aria-hidden="true">›</span>':''}`,
      `chapter-pin ${classes}${isNext?' next-town':''}`,`style="--px:${x}%;--py:${y}%" aria-label="${name}, ${state}${isNext?', Next town':''}" aria-pressed="${selected===index}"`);
  }).join('');
  const unlocked=['Under siege','Restored'].includes(townStatus);
  const stars=save.stars[BATTLE_IDS[selected]];
  const count=region.battles.filter(key=>save.stars[key]).length;
  const chapterDone=!!save.stars[region.battles.at(-1)];
  const hasModes=chapterDone && [CHALLENGE_BOARD,HONEY_CHALLENGE,RIDGE_CHALLENGE].includes(id);
  const choices=MODES.filter(mode=>(mode!=='endless'||!region.paid) &&
    (mode!=='two-spans'||id===RIDGE_CHALLENGE));
  const modes=hasModes?`<div class="map-modes" aria-label="Battle modes">
    ${choices.map(mode=>button(`mode-${mode}`,MODE_LABELS[mode],'',
      `aria-pressed="${mode===selectedMode}" ${modeUnlocked(save,id,mode)?'':'disabled'}`)).join('')}
    </div>`:'';
  const availableHeroes=Object.entries(HEROES).filter(([key])=>heroUnlocked(save,key,id));
  const heroes=unlocked&&selectedMode!=='two-spans'&&availableHeroes.length>1?`<div class="map-modes" aria-label="Choose hero">
    ${availableHeroes.map(([key,hero])=>button(`hero-${key}`,hero.short,'',`aria-pressed="${heroChoice===key}"`)).join('')}
    </div>`:'';
  const modeHint=selectedMode==='endless'?
    `Best wave ${save.endless} · ${ENDLESS_MEDALS.filter(wave=>save.endless>=wave).length}/3 medals` :
    selectedMode==='heroic'?`One heart · ${challengeRecord(save,id,'heroic')?'Cleared':'Six harder waves'}` :
    selectedMode==='two-spans'?`Mabel Crumb · Four waves · Medal at ${TWO_SPANS_GOAL} hearts${save.twoSpansBest?` · Best ${save.twoSpansBest}`:''}` :
    selectedMode==='iron'?`One elite wave · ${challengeRecord(save,id,'iron')?'Cleared':'Barracks unavailable'}` : '';
  const challengeHint=selectedMode==='two-spans'?'Choose the ground lane each wave. Tier 3 Archers, Mages and Bombards can specialise.':'';
  const lockHint=hasModes && selectedMode==='campaign' && !modeUnlocked(save,id,'iron') ?
    (stars===3?'Clear Heroic to unlock Iron.':'Earn three stars here to unlock Heroic.') : '';
  const startLabel=selectedMode!=='campaign'?`Start ${MODE_LABELS[selectedMode]}`:stars?'Replay':'Start battle';
  const note=townStatus==='In development'?'This town is outside the current chapter preview.':
    townStatus==='Full Game'?'Unlock the Full Game preview to enter this harbour.':
    townStatus==='Locked'?`Save ${region.names[local-1]} to open this road.`:battles[selected].brief;
  return `<header class="topbar map-top">${button('home','‹ Home','flat')}<h2>${region.name}</h2>${button('atlas','Kingdoms','flat')}</header>
    <div class="map-layout">
      <nav class="chapter-board" data-kingdom="${region.id}" data-bridge="${chapterDone?'cleared':region.id==='bakery'&&save.stars['bakery-bridge']?'restored':'siege'}" aria-label="${region.name} landmarks">${chapterDone?vistaDressing(region.id,save.settings['High graphics']):''}${pins}</nav>
      <section class="panel map-brief" aria-labelledby="brief-town">
        <div class="map-brief-details">
          <small class="map-count">${count}/${region.battles.length} towns cleared</small><h3 id="brief-town">${region.names[local]}</h3>
          <p class="town-state">${stars?`${stars}/3 stars · ` : ''}${townStatus}</p>
          <p class="map-note">${modeHint||lockHint||note}</p>
          ${challengeHint?`<p class="map-note">${challengeHint}</p>`:''}
          ${modes}${heroes}
        </div>
        ${townStatus==='Full Game'?button('offer','See Full Game','accent'):button('start',startLabel,'accent',unlocked?'':'disabled')}
      </section>
    </div>`;
}

export function atlas({save,selectedRegion,button}) {
  const names=atlasRegions.map(region=>region.name);
  const status=selectedRegion===0?`${BAKERY_IDS.filter(id=>save.stars[id]).length}/6 towns cleared`:
    !save.stars['rat-king']?'Defeat the Rat King first':!save.previewFullGame?'Full Game · Preview':
    selectedRegion===1?'Harbour passage open':save.stars['gullbeak-road']?'Ridge pass open':'Defeat Captain Gullbeak first';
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
        ${selectedRegion===0?button('chapter-bakery','Open chapter','accent'):
          selectedRegion===1&&save.previewFullGame&&save.stars['rat-king']?button('chapter-honey','Open harbour','accent'):
          selectedRegion===2&&save.previewFullGame&&save.stars['gullbeak-road']?button('chapter-ridge','Open ridge','accent'):
          save.stars['rat-king']&&!save.previewFullGame?button('offer','See Full Game','accent'):button('region-0','Bakery Hills')}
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
