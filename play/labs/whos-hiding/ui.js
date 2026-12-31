import { celebrations, earnedPostcard } from './data/celebrations.js';
import { PLACES, bakery, placeById } from './data/places.js';
import { stickersFor } from './data/stickers.js';
import { artworkUrl } from './artwork.js';

const imageFor = place => artworkUrl('./mockups/assets/'+place.cover+'.webp');
const iconPaths = {
  play:'M9 5l11 7-11 7z', back:'M14 6l-6 6 6 6M8 12h13', lock:'M7 10h10v10H7zM9 10V7a3 3 0 0 1 6 0v3',
  unlock:'M7 10h10v10H7zM9 10V7a3 3 0 0 1 6 0',
  day:'M4 6h16v14H4zM8 4v4m8-4v4M4 11h16m-10 5h4', book:'M12 6c-2-2-5-2-9-1v14c4-1 7-1 9 1 2-2 5-2 9-1V5c-4-1-7-1-9 1zm0 0v14',
  person:'M9 7a3 3 0 1 0 6 0 3 3 0 0 0-6 0zM5 20v-2a7 7 0 0 1 14 0v2z',
  settings:'M4 6h16M4 12h16M4 18h16', forward:'M10 6l6 6-6 6M3 12h13',
};
const icon = id => id ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${iconPaths[id]}"/></svg>` : '';
const button = (name, action, style = '', symbol = '', attrs = '') => `<button class="button ${style}" type="button" data-a="${action}" ${attrs}>${icon(symbol)}${name}</button>`;
export const page = (title, body, extra = '', back = 'back') => `<section class="page"><header class="topbar"><div class="left"><button class="icon-button" type="button" data-a="${back}" aria-label="Back">${icon('back')}</button><h1 id="title">${title}</h1></div>${extra}</header>${body}</section>`;
const rating = (value = 0) => `<span class="stars" aria-label="${value} of 3 stars">${'★'.repeat(value)}${'☆'.repeat(3-value)}</span>`;
export const totalStars = best => bakery.districts.reduce((n, _, i) => n+(best[i+1] || 0),0);
export const districtOpen = (best, index) => bakery.districts.slice(0, index).every((_, i) => best[i+1] > 0);
export const outfits = [
  {name:'Harvest Explorer', stars:0, head:'straw', held:'basket', shirt:2},
  {name:'Boardwalk Scout', stars:3, head:'cap', held:'flag', shirt:8},
  {name:'Lantern Finder', stars:6, head:'beanie', held:'apple', shirt:5},
  {name:'Parade Helper', stars:9, head:'party', held:'balloon', shirt:4},
];
const unlockFullGame = (style = '') => button('Unlock Full Game','billing',style,'lock');
const gameplayLock = label => icon('lock')+' '+label;
export function homeScreen(canResume,native=false,owned=false,buildLabel='',storyLabel='Play the picture',showPrice=native,avatar="") {
  const daily=button('Daily Hunt','daily','', 'day');
  const actions=native ? [
    button(storyLabel,'storybook','primary','book'),
    button('Crowd Hunt','places','honey','play'),
    canResume?button('Carry on','resume','','play'):daily,
  ] : [
    button(canResume?'Carry on':'Choose a place',canResume?'resume':'places','primary','play'),
    button(canResume?'Choose a place':'Daily Hunt',canResume?'places':'daily','honey',canResume?'':'day'),
    button('Sticker Book','stickers','','book'),
  ];
  return `<section class="home home-peek">
  <picture class="peek-art" aria-hidden="true"><img src="${artworkUrl('./assets/hiding-hero.webp')}" alt="" fetchpriority="high"></picture>
  ${avatar}<div class="home-menu">
    <h1 id="title" class="home-title">Who’s <span>Hiding?</span><small>Seek &amp; Find</small></h1>
    <div class="home-actions">${actions.join('')}</div>
    <nav class="home-links" aria-label="More game modes and settings">
      ${canResume?button('Daily Hunt','daily','','day'):''}${native?button('Stickers','stickers','','book'):''}${button('Outfits','seeker','','person')}${button('Settings','settings','','settings')}
      ${native?(owned?button('Full Game unlocked','places','home-full-game','unlock'):showPrice?unlockFullGame('home-full-game'):''):''}
    </nav>
  </div>
  ${buildLabel?'<small class="home-build">'+buildLabel+'</small>':''}
  </section>`;
}

export function placeScreen(progress, canPlay, review=false) {
  return page('Choose a place', `<div class="place-grid">${PLACES.map(place => {
    const unlocked=canPlay(place);
    return `<button class="place-card" type="button" data-a="place" data-place="${place.id}">
      <img src="${imageFor(place)}" alt=""><span class="badge ${unlocked?'':'locked'}">${place.free?'Free place':unlocked?(review?'Playtest':icon('unlock')+' Full Game unlocked'):icon('lock')+' Full Game required'}</span>
      <span><span class="card-title">${place.name}</span><small>${unlocked?totalStars(progress(place).best)+' / '+place.districts.length*3+' stars':'Hosted by '+place.host}</small></span>
    </button>`;
  }).join('')}</div>`);
}
export function districtScreen(place,best,practice,owned,kid) {
  const modes=owned?`${button('Grand Tour · '+(best.tour?'★'.repeat(best.tour):'30 finds'),'tour','primary','play')}${button('Shuffle Hunt','shuffle','honey',best[4]?'':'lock')}${best[4]?'':'<small>Clear Hunt 4 to unlock Shuffle.</small>'}`
    :kid?'':button('Grand Tour · Full Game','tour','','lock')+button('Shuffle Hunt · Full Game','shuffle','','lock');
  return page(place.short,`<div class="section-heading"><p>Hosted by ${place.host}</p><span class="badge">${totalStars(best)} / ${place.districts.length*3} stars</span></div>
    <div class="district-grid">${place.districts.map(({name}, i)=>{
      const locked=!districtOpen(best,i);
      return `<button class="district-card" type="button" data-a="hunt" data-index="${i+1}" data-unavailable="${locked}">
      <img class="district-img" style="--crop:${30+i*14}%" src="${imageFor(place)}" alt="">
      <span class="badge ${locked?'locked':''}">${locked?icon('lock'):''} Hunt ${i+1}</span>
      <span><span class="card-title">${name}</span><small>${locked?'Play to unlock':best[i+1]?rating(best[i+1]):celebrations[place.id].jobs[i]}</small></span></button>`;
    }).join('')}</div>
    <div class="actions">${place.free?button(practice?.hunt.doneAt===null?'Resume Lost &amp; Found':practice?'Practise again':'Practise with Lost &amp; Found','practice','','book'):''}${place.free?'<small>Optional · 3 finds</small>':''}${modes}</div>`);
}
export function dailyScreen(date,place,result) {
  const label = Intl.DateTimeFormat('en-AU',{dateStyle:'long'}).format(date);
  return page('Daily Hunt',`<article class="feature panel"><div class="feature-copy"><span class="label">${label}</span><h2>${place.name}</h2>
  <p>${result?'A new crowd arrives tomorrow.':place.free?'Find today’s hidden figures in a new crowd.':'Today’s hunt is free, even in a locked place.'}</p>
  ${result?button('See today’s result','daily-result','primary'):button('Play Daily Hunt','start-daily','primary','play')}
  </div><img src="${imageFor(place)}" alt=""></article>`);
}
export function resultScreen(result,elapsed,canPlay,remaining,owned,postcard,showPrice=false) {
  const { id, clear, sharp, golden, secrets, found } = result;
  const place=placeById(result.placeId);
  const authored=Number.isInteger(id);
  const detail=authored?place.districts[id-1].name:place.name;
  const mode=id==='tour'?'Grand Tour':authored?place.short:id==='daily'?'Daily Hunt':'Shuffle Hunt';
  const next=authored && canPlay(place) ? place.districts[id] : null;
  const primary=id==='tour'?button('Back to districts','back','primary'):next ? button('Next hunt: '+next.name,'next','primary','forward')
    : authored && !owned ? button('Daily Hunt','daily','primary','day')
    : authored && canPlay(place) ? button('Play Shuffle Hunt','shuffle','primary','play')
    : button(id==='daily'?'Daily Hunt':'Back to districts','back','primary');
  const secondary=authored && place.free && id===place.districts.length
    ? showPrice ? unlockFullGame('honey') : button('Choose a place','result-places','','forward')
    : !canPlay(place) && id==='daily'
      ? showPrice ? unlockFullGame('honey') : button('Choose a place','result-places')
      : button('Sticker Book','stickers','','book');
  const paid=PLACES.filter(p=>!p.free);
  const preview=showPrice && id===4 && place.free
    ? `<small class="preview"><img alt="" src="${imageFor(paid[0])}">${paid.length} more towns · ${paid.reduce((n,p)=>n+p.districts.length,0)} hunts</small>` : '';
  return page('Hunt complete',`<article class="feature panel"><div class="feature-copy"><span class="label">${mode}</span><h2>${detail}</h2>
    <div class="result-stars">${rating(Number(clear)+Number(sharp)+Number(golden))}</div><div class="result-summary">
    <span>${clear?'✓':'○'} ${found ? `${found} of ${found} found` : 'Hunt cleared'}</span><span>${sharp?'✓':'○'} At most one hint</span><span>${golden?'✓':'○'} Golden snack</span></div>
    <p>${elapsed} · ${secrets} ${secrets===1?'secret':'secrets'} this hunt</p>${preview}<div class="actions">
    ${primary}
    ${secondary}${owned && id===4?button('Grand Tour · 30 finds','tour','honey','play'):''}</div></div>
    <div class="result-art"><img src="${imageFor(place)}" alt="">
      ${postcard?button('Postcard from '+place.host,'postcard','honey'):''}
      ${authored && canPlay(place)?button('Keep exploring','explore')+'<span>'+remaining+'</span>':''}
    </div></article>`);
}
export function postcardScreen(place, portrait, count) {
  const {title,note,guests}=celebrations[place.id];
  return page(place.short,`<article class="feature panel postcard">
    <div class="feature-copy"><h2>${title}</h2><p>${note}</p><strong>— ${place.host}</strong>
    ${button('Visit '+place.short,'visit','primary','forward')}</div>
    <div class="result-art"><img src="${imageFor(place)}" alt="">
      <div class="party">${[guests[0],place.hostId,guests[1]].map(id=>`<img src="${portrait(id)}" alt="">`).join('')}</div>
    </div></article>`,`<span class="badge">Postcards ${count} / ${PLACES.length}</span>`);
}
export function stickerScreen(place,unlocked,portraitFor,best) {
  const cards=stickersFor(place);
  const tab = candidate => `<button class="button" type="button" data-a="sticker-place" data-place="${candidate.id}" aria-pressed="${place.id===candidate.id}">${candidate.short}</button>`;
  return page('Sticker Book',`<nav class="actions sticker-tabs" aria-label="Places">${button("My finds","finds","honey")}${PLACES.map(tab).join('')}${earnedPostcard(place,best)?button('Host postcard','postcard','honey'):''}</nav>
    <div class="sticker-grid">${cards.map(card=>`<button class="sticker-card" data-a="sticker" data-id="${card.id}">
      ${unlocked(card.id)?`<img src="${portraitFor(card)}" alt="">`:`<div class="seal">${icon('lock')}</div>`}
      <span><span class="card-title">${unlocked(card.id)?card.name:'Undiscovered'}</span><small>${place.short}</small></span></button>`).join('')}</div>`,
    `<span class="badge">${cards.filter(card=>unlocked(card.id)).length} / ${cards.length} stickers</span>`);
}
export function seekerScreen(stars,selected,portraitFor) {
  return page('Seeker outfits',`<div class="sticker-grid">${outfits.map((outfit,i)=>`<button class="sticker-card" data-a="outfit" data-index="${i}" aria-pressed="${selected===i}">
  <img src="${portraitFor(outfit)}" alt=""><span><span class="card-title">${outfit.name}</span>
  <small>${stars<outfit.stars?gameplayLock(`Earn ${outfit.stars-stars} more ${outfit.stars-stars===1?'star':'stars'}`):selected===i?'Wearing':'Try on'}</small></span></button>`).join('')}</div>`,`<span class="badge">${stars} stars</span>`);
}
export function settingsScreen(settings,native=false,benchmark=false,back='back',owned=false) {
  const toggle=(key,label)=>`<label class="setting"><span>${label}</span><input type="checkbox" data-setting="${key}" ${settings[key]?'checked':''}></label>`;
  const volume=(key,label)=>`<label class="setting"><span>${label}</span><input type="range" min="0" max="100" data-setting="${key}" value="${settings[key]}"></label>`;
  return page('Settings',`<div class="settings-grid"><section class="panel settings-group"><h3>Display and controls</h3>
  ${toggle('large','Large Targets')}${toggle('calm','Reduce Motion')}${toggle('safe','Colour-blind Safe')}${toggle('left','Left-handed tray')}${toggle('kid','Kid Mode')}
  </section><section class="panel settings-group"><h3>Sound and touch</h3>${toggle('muted','Mute game audio')}${toggle('musicOn','Music')}${volume('music','Music volume')}${volume('sound','Sound effects')}${toggle('haptic','Haptics')}
  </section><section class="panel settings-group"><h3>Find feedback</h3>${toggle('findEffects','Find effects')}</section>${native?`<section class="panel settings-group"><h3>Full Game and legal</h3>
  ${settings.kid||benchmark?'':`${owned?`<p class="full-game-status">${icon('unlock')} Full Game unlocked</p>`:unlockFullGame()}
  ${button('Restore purchase','restore')}
  <h3>More games</h3>
  ${[['snack-haul','Snack Haul'],['snack-karts','Snack Karts'],['tabletop-hole','Tabletop Hole']].map(([id,name])=>`<button type="button" class="game-link" data-a="more-game" data-game="${id}">${name}</button>`).join('')}`}
  ${button('Privacy policy','privacy')}${benchmark?button('Run performance check','benchmark'):''}</section>`:''}</div>`,'',back);
}
export function practiceResultScreen() {
  return page('Lost &amp; Found complete',`<div class="panel dialog-content"><p>All three finds checked off.</p>
  <div class="actions">${button('Play Hunt 1','practice-next','primary','forward')}${button('Back to Bakery Hills','back')}</div></div>`);
}
export function pauseScreen(place,id,exploring) {
  const current = id==='tour'?'Grand Tour':Number.isInteger(id)?'Hunt '+id:id==='daily'?'Daily Hunt':id==='practice'?'Lost &amp; Found':'Shuffle Hunt';
  return `<div class="dialog-content"><h2 id="title">Hunt paused</h2><p>${place.name} · ${current}</p>
  <div class="actions">${button('Resume','on','primary','play')}${button('Notebook','notebook','','book')}${button('Settings','pause-settings')}${exploring?button('Results','leave'):button('Restart','restart')+button(id==='practice'?'Leave practice':'Leave hunt','leave')}</div></div>`;
}
export function lockedScreen(place,native=false) {
  const additional=PLACES.filter(item=>!item.free).reduce((total,item)=>total+item.districts.length,0);
  return `<img class="dialog-hero" src="${imageFor(place)}" alt=""><div class="dialog-content"><h2 id="title">Full Game required</h2>
    <p>${place.name} is part of the Full Game. ${native?`The one-time unlock adds ${additional} 3D hunts across Honey Harbour, Chilli Ridge and Snackville. Each place’s hunts open as you play.`:'Bakery Hills and the rotating Daily Hunt are free.'}</p>
    <div class="actions">${native?unlockFullGame('primary')+button('Restore purchase','restore'):''}${button('Back','back',native?'':'primary')}</div></div>`;
}
export function noticeScreen(title, text, backLabel='Back') {
  return `<div class="dialog-content"><h2 id="title">${title}</h2><p>${text}</p><div class="actions">${button(backLabel,'back','primary')}</div></div>`;
}
