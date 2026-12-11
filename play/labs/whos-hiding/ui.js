import { BAKERY_HILLS, DISTRICTS } from './data/bakery-hills.js';
import { CAST } from './data/kit.js';

const art = './mockups/assets/';
const bakery = art + 'bakery-hills.webp';
const places = [
  [BAKERY_HILLS.name, bakery, 'Mabel Crumb'],
  ['Honey Harbour Boardwalk', art + 'honey-harbour.webp', 'Captain Comb'],
  ['Chilli Ridge Night Market', art + 'chilli-ridge.webp', 'Pepper Pete'],
  ['Snackville Street Party', art + 'snackville.webp', 'Postie Pam'],
];
const iconPaths = {
  play:'M9 5l11 7-11 7z', back:'M14 6l-6 6 6 6M8 12h13', lock:'M7 10h10v10H7zM9 10V7a3 3 0 0 1 6 0v3',
  day:'M4 6h16v14H4zM8 4v4m8-4v4M4 11h16m-10 5h4', book:'M12 6c-2-2-5-2-9-1v14c4-1 7-1 9 1 2-2 5-2 9-1V5c-4-1-7-1-9 1zm0 0v14',
  person:'M9 7a3 3 0 1 0 6 0 3 3 0 0 0-6 0zM5 20v-2a7 7 0 0 1 14 0v2z',
  settings:'M4 6h16M4 12h16M4 18h16', forward:'M10 6l6 6-6 6M3 12h13',
};
const icon = id => id ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${iconPaths[id]}"/></svg>` : '';
const button = (name, action, style = '', symbol = '', attrs = '') => `<button class="button ${style}" type="button" data-a="${action}" ${attrs}>${icon(symbol)}${name}</button>`;
const page = (title, body, extra = '') => `<section class="page"><header class="topbar"><div class="left"><button class="icon-button" type="button" data-a="back" aria-label="Back">${icon('back')}</button><h1 id="title">${title}</h1></div>${extra}</header>${body}</section>`;
const rating = (value = 0) => `<span class="stars" aria-label="${value} of 3 stars">${'★'.repeat(value)}${'☆'.repeat(3-value)}</span>`;
export const totalStars = best => DISTRICTS.reduce((n, _, i) => n+(best[i+1] || 0),0);
export const districtOpen = (best, index) => DISTRICTS.slice(0, index).every((_, i) => best[i+1] > 0);
export const outfits = [
  {name:'Harvest Explorer', stars:0, head:'straw', held:'basket', shirt:2},
  {name:'Boardwalk Scout', stars:3, head:'cap', held:'flag', shirt:8},
  {name:'Lantern Finder', stars:6, head:'beanie', held:'apple', shirt:5},
  {name:'Parade Helper', stars:9, head:'party', held:'balloon', shirt:4},
];
export function homeScreen(canResume) {
  return `<section class="home"><div class="home-menu">
  <h1 id="title" class="home-title">Who’s <span>Hiding?</span><small>Seek &amp; Find</small></h1>
  <div class="home-actions">
  ${button(canResume?'Carry on':'Choose a place',canResume?'resume':'places','primary','play')}
  ${button(canResume?'Choose a place':'Daily Hunt',canResume?'places':'daily','honey',canResume?'':'day')}
  ${button('Sticker Book','stickers','','book')}</div>
  <nav class="home-links" aria-label="Seeker and settings">${canResume?button('Daily Hunt','daily','','day'):''}${button('My Seeker','seeker','','person')}${button('Settings','settings','','settings')}</nav></div>
  <figure class="hero"><img src="${bakery}" alt="A toy diorama of the Harvest Fair"><figcaption><span>First place</span>${BAKERY_HILLS.name}</figcaption></figure></section>`;
}
export function placeScreen(best) {
  return page('Choose a place', `<div class="place-grid">${places.map(([name,image,host], i) => `
    <button class="place-card" type="button" data-a="${i?'locked':'districts'}" data-index="${i}">
      <img src="${image}" alt=""><span class="badge ${i?'locked':''}">${i?icon('lock')+' Coming soon':'Free place'}</span>
      <span><span class="card-title">${name}</span><small>${i?'Hosted by '+host:totalStars(best)+' / 12 stars'}</small></span>
    </button>`).join('')}</div>`);
}
export function districtScreen(best) {
  return page('Bakery Hills',`<div class="section-heading"><p>Hosted by Mabel Crumb</p><span class="badge">${totalStars(best)} / 12 stars</span></div>
    <div class="district-grid">${DISTRICTS.map(({ name }, i)=>{
      const locked=!districtOpen(best,i);
      return `<button class="district-card" type="button" data-a="hunt" data-index="${i+1}" ${locked?'disabled':''}>
      <img class="district-img" style="--crop:${30+i*14}%" src="${bakery}" alt="">
      <span class="badge ${locked?'locked':''}">${locked?icon('lock')+' Locked':`Hunt ${i+1}`}</span>
      <span><span class="card-title">${name}</span><small>${locked?`Clear hunt ${i}`:rating(best[i+1])}</small></span></button>`;
    }).join('')}</div>
    <div class="actions">${button('Shuffle Hunt','shuffle','honey','',best[4]?'':'disabled')}${best[4]?'':'<small>Clear hunt 4 to open Shuffle.</small>'}</div>`);
}
export function dailyScreen(date, result) {
  const label = Intl.DateTimeFormat('en-AU',{dateStyle:'long'}).format(date);
  return page('Daily Hunt',`<article class="feature panel"><div class="feature-copy"><span class="label">${label}</span><h2>${BAKERY_HILLS.name}</h2>
  <p>${result?'A new crowd arrives tomorrow.':'Find today’s hidden figures in a new crowd.'}</p>
  ${result?button('See today’s result','daily-result','primary'):button('Play Daily Hunt','start-daily','primary','play')}
  </div><img src="${bakery}" alt=""></article>`);
}
export function resultScreen(result, elapsed) {
  const { id, clear, sharp, golden, secrets } = result;
  const authored=Number.isInteger(id);
  const detail=authored?DISTRICTS[id-1].name:BAKERY_HILLS.name;
  const mode=authored?'Bakery Hills':id==='daily'?'Daily Hunt':'Shuffle Hunt';
  return page('Hunt complete',`<article class="feature panel"><div class="feature-copy"><span class="label">${mode}</span><h2>${detail}</h2>
    <div class="result-stars">${rating(Number(clear)+Number(sharp)+Number(golden))}</div><div class="result-summary">
    <span>${clear?'✓':'○'} Hunt cleared</span><span>${sharp?'✓':'○'} At most one hint</span><span>${golden?'✓':'○'} Golden snack</span></div>
    <p>${elapsed} · ${secrets} ${secrets===1?'secret':'secrets'}</p><div class="actions">
    ${authored&&id<4?button('Next hunt','next','primary','forward'):button(id==='daily'?'Daily Hunt':'Place map','back','primary')}
    ${button('Sticker Book','stickers','','book')}</div></div><img src="${bakery}" alt=""></article>`);
}
export function stickerScreen(unlocked, portraitFor) {
  return page('Sticker Book',`<div class="sticker-grid">${CAST.map((c,i)=>`<button class="sticker-card" data-a="sticker" data-index="${i}">
  ${unlocked.includes(c.id)?`<img src="${portraitFor(c.id)}" alt="">`:`<div class="seal">${icon('lock')}</div>`}
  <span><span class="card-title">${unlocked.includes(c.id)?c.name:'Undiscovered'}</span><small>Bakery Hills</small></span></button>`).join('')}</div>`, `<span class="badge">${unlocked.length} / ${CAST.length} stickers</span>`);
}
export function seekerScreen(best, selected, portraitFor) {
  const stars=totalStars(best);
  return page('My Seeker',`<div class="sticker-grid">${outfits.map((outfit,i)=>`<button class="sticker-card" data-a="outfit" data-index="${i}" aria-pressed="${selected===i}">
  <img src="${portraitFor(outfit)}" alt=""><span><span class="card-title">${outfit.name}</span>
  <small>${stars<outfit.stars?`Unlocks at ${outfit.stars} stars`:selected===i?'Wearing':'Try on'}</small></span></button>`).join('')}</div>`,`<span class="badge">${stars} stars</span>`);
}
export function settingsScreen(settings) {
  const toggle=(key,label)=>`<label class="setting"><span>${label}</span><input type="checkbox" data-setting="${key}" ${settings[key]?'checked':''}></label>`;
  const volume=(key,label)=>`<label class="setting"><span>${label}</span><input type="range" min="0" max="100" data-setting="${key}" value="${settings[key]}"></label>`;
  return page('Settings',`<div class="settings-grid"><section class="panel settings-group"><h3>Play your way</h3>
  ${toggle('large','Large Targets')}${toggle('calm','Reduce Motion')}${toggle('safe','Colour-blind Safe')}${toggle('left','Left-handed tray')}${toggle('kid','Kid Mode')}
  </section><section class="panel settings-group"><h3>Sound and touch</h3>${volume('music','Music')}${volume('sound','Sound effects')}${toggle('haptic','Haptics')}
  </section></div>`);
}
export function pauseScreen(id) {
  const current = Number.isInteger(id)?'Hunt '+id:id==='daily'?'Daily Hunt':'Shuffle Hunt';
  return `<div class="dialog-content"><h2 id="title">Hunt paused</h2><p>${BAKERY_HILLS.name} · ${current}</p>
  <div class="actions">${button('Resume','on','primary','play')}${button('Restart','restart')}${button('Leave hunt','leave')}</div></div>`;
}
export function noticeScreen(title, text) {
  return `<div class="dialog-content"><h2 id="title">${title}</h2><p>${text}</p><div class="actions">${button('Back','back','primary')}</div></div>`;
}
