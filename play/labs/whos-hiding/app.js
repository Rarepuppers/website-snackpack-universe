import {activeClock,selectedSlot,webKey} from './playtime.js';
import {trails,trailPage,trailMenu,mountTrail} from './trails.js';
import {names,switchLocal,seekerPage} from './seekers.js';
import {record,rowsFor,findsPage,fillThumbs} from './finds.js';
import {page} from './ui.js';
import {notebook,readBook,pages as notebookPages} from './notebook.js';
import {picnic} from './picnic.js';
import { paintAtlas } from './atlas.js';
import { tourPlace, zone, TOUR_COUNT } from './grand-tour.js';
import { errandFor } from './errands.js';
import { windowsFor } from './cuckoos.js';
import { earnedPostcard } from './data/celebrations.js';
// SnackPack seek-and-find browser game. The hunt engine and touch controller share the prototype path.
import { dressReview } from './data/art-review.js';
import { scenes, createDiscovery } from './discoveries.js';
import { localSecrets } from './data/secret-clues.js';
import { makePractice, practiceClues } from './data/lost-found.js';
import { HUNTS } from './data/bakery-hills.js';
import { mountWorld } from './world-map.js';
import { PLACES, bakery, dailyPlace, placeById } from './data/places.js';
import { makeHunt, dailySeed, cardFor, outfitKey } from './crowd.js';
import { createHunt, saveHunt, tap as ruleTap, tray, stars, compass, compassReady, COMPASS_MS } from './engine.js';
import { resolvePick, tapRadius } from './pick.js';
import { createView, FX } from './render3d.js';
import { loadGeometryBank } from './glb.js';
import { stickersFor, stickerClue } from './data/stickers.js';
import {
  dailyScreen, districtOpen, districtScreen, homeScreen, noticeScreen, outfits, practiceResultScreen,
  lockedScreen, pauseScreen, placeScreen, postcardScreen, resultScreen, seekerScreen, settingsScreen, stickerScreen, totalStars,
} from './ui.js';

const $ = id => document.getElementById(id), params = new URLSearchParams(location.search);
const fullPlaceReview=false;
if(document.body.dataset.edition==='g3a') location.replace('./');
const native = document.body.dataset.edition==='native' && window.ReactNativeWebView;
const postNative = (type, data) => native?.postMessage(JSON.stringify({type,data}));
let nativePaid = false;
let nativeBenchmark = false;
const isPaid = () => nativePaid;
const canPlay = place => place.free || fullPlaceReview || isPaid();
const extraModes=()=>fullPlaceReview || isPaid();
const canHunt=(town,id)=>id==='daily' || (canPlay(town) && (!['tour','shuffle'].includes(id) || extraModes()));
const boot = native && new Promise(resolve => {
  window.whosHidingInitialize = value => { delete window.whosHidingInitialize; resolve(value); };
  postNative('hydrate');
});
const initial = boot ? await boot : null;
const storyPages = ['index','honey-harbour','bakery-hills-grand','honey-harbour-grand','festival','festival-detective','whos-at-the-fair'];
const bookStart=()=>isPaid()?initial?.ownedBook:initial?.freeBook;
nativePaid = initial?.fullGame === true;
nativeBenchmark = initial?.benchmark === true;
const buildLabel = /^[0-9]+(?:\.[0-9]+)*$/.test(initial?.version ?? '') &&
  /^[0-9]+(?:\.[0-9]+)*$/.test(initial?.build ?? '')
  ? `v${initial.version} (${initial.build})`
  : '';
const reviewName = fullPlaceReview && Object.keys(scenes).find(name=>params.get(name)==='1');
const review = reviewName ? scenes[reviewName] : null;
const artReview = fullPlaceReview && !review && params.get('art')==='1';
const activeSlot=native?initial.slot??0:fullPlaceReview?0:selectedSlot();
const KEY = artReview ? 'whoshiding_art_review_v1' : review ? `whoshiding_${reviewName}_review_v1` : fullPlaceReview?'whoshiding_g3a_v1':webKey(activeSlot,'whoshiding_save_v1');
const CONTENT_REV = 3;
const defaults = {
  rev: 1, contentRev: CONTENT_REV, savedAt: 0, practice:null, best: {}, now: null, stickers: [], collection: [], secrets: [], daily: {}, outfit: 0, shuffle: 0, regions: {},
  settings: { large:false, calm:matchMedia('(prefers-reduced-motion: reduce)').matches, safe:false, left:false, kid:false, haptic:true, musicOn:true, muted:false, findEffects:true, music:55, sound:85 },
};
let save = defaults;
try {
  const raw = JSON.parse(native ? initial?.save ?? null : localStorage.getItem(KEY));
  if(raw && raw.rev!==1)throw Error('Unsupported save version');
  if (raw?.rev === 1) {
    save = { ...defaults, ...raw, contentRev:CONTENT_REV, settings:{...defaults.settings,...raw.settings} };
    for(const field of ['stickers','collection','secrets','finds'])if(!Array.isArray(save[field]))save[field]=[];
    for(const field of ['best','daily','regions'])if(!save[field] || typeof save[field]!=='object' || Array.isArray(save[field]))save[field]={};
    if (raw.contentRev !== CONTENT_REV) {
      // Legacy snapshots contain positional figure IDs from the old spot map.
      save.legacyLayout=true;
      save.now = null;
      delete save.interrupted;
      if (typeof raw.settings?.sound === 'boolean') save.settings.sound = raw.settings.sound ? 85 : 0;
    }
  }
} catch {
  document.body.innerHTML='<main class="page"><h1>Couldn’t read your progress</h1><button class="button">Try again</button></main>';
  document.querySelector('button').onclick=()=>location.reload();
  throw Error('Storage unavailable');
}
const store = () => {
  save.savedAt = Math.max((Number(save.savedAt)||0)+1, Date.now());
  const data = JSON.stringify(save);
  if (native) postNative('save',data);
  else try {
    if(!fullPlaceReview && activeSlot!==selectedSlot()) return;
    localStorage.setItem(KEY, data);
  } catch { say('Cannot save. Check device storage and try again.',5000); }
};
const haptic = pattern => {
  if (!save.settings.haptic) return;
  if (native) postNative('haptic',pattern.length>1?'success':'selection');
  else navigator.vibrate?.(pattern);
};
const testCount = [150,300,600].includes(Number(params.get('count'))) ? Number(params.get('count')) : null;
const regionProgress = candidate => candidate.free ? save : (save.regions[candidate.id] ??= {best:{},secrets:[],shuffle:0,collection:[]});
const hasSticker = (candidate,id) => ((regionProgress(candidate).collection??[]).includes(id)
  || (candidate.free&&id.startsWith('cast:')&&save.stickers.includes(id.slice(5))));
function collectSticker(candidate,id) {
  const cards=regionProgress(candidate).collection ??= [];
  if(!cards.includes(id)) cards.push(id);
}
const allStars = () => PLACES.reduce((sum,candidate)=>sum+totalStars(regionProgress(candidate).best),0);
const countFor = id => id==="tour"?TOUR_COUNT:testCount ?? place.districts[id-1]?.count ?? 600;
const bank = await loadGeometryBank();
const extras = new Map();
let place = bakery;
let view = createView($('view'),place,bank);
let switching = false;
async function switchPlace(candidate) {
  if (candidate===place) return;
  let nextBank=bank;
  if (!candidate.free) {
    if(!extras.has(candidate.id)) extras.set(candidate.id, loadGeometryBank(candidate.id));
    try {
      nextBank=new Map([...bank,...await extras.get(candidate.id)]);
    } catch(error) {
      extras.delete(candidate.id);
      throw error;
    }
  }
  playing=false;
  $('hud').hidden=true;
  view.dispose();
  place=candidate;
  view=createView($('view'),place,nextBank);
}
let made, hunt, huntId, clock = 0, playing = false, portraits = {}, compassAim = null, loupe = null, bubbles = [], elapsed = 0;

// ---------- sound ----------
function setTrack(player, name) {
  const ext = player.canPlayType('audio/ogg; codecs=opus') ? 'ogg' : 'm4a';
  player.src = `./assets/audio/${name}.${ext}`;
}
const music = new Audio(), findSound = new Audio();
music.preload = findSound.preload = 'none';
setTrack(findSound, 'find');
const alternateTracks = ['apple-cart-waltz','market-morning', 'orchard-stroll'];
let musicTheme, musicIndex, playlist;
let audio, effectsGain;
const sounding = new Set();

function prepareMusic(candidate) {
  if (musicTheme === candidate.theme) return;
  music.pause();
  musicTheme = candidate.theme;
  playlist = [musicTheme, ...(candidate.free?alternateTracks:alternateTracks.slice(1))];
  musicIndex = 0;
  setTrack(music, playlist[musicIndex]);
}

function syncMusic(starting = false) {
  music.volume = save.settings.music / 100;
  if ((!playing && !starting) || document.hidden || save.settings.muted ||
      !save.settings.musicOn || !save.settings.music || perf) music.pause();
  else if (music.paused) music.play().catch(() => {});
}
music.addEventListener('error',()=>{
  if(!musicIndex)return;
  playlist=[musicTheme];musicIndex=0;
  setTrack(music,musicTheme);syncMusic();
});
music.addEventListener('ended', () => {
  if (!music.ended) return;
  musicIndex = (musicIndex + 1) % playlist.length;
  setTrack(music, playlist[musicIndex]);
  syncMusic();
});

function syncSoundEffects() {
  const level = save.settings.muted || document.hidden ? 0 : save.settings.sound / 100;
  if (effectsGain) effectsGain.gain.value = level;
  findSound.volume = level;
  if (!level) {
    findSound.pause();
    for (const oscillator of sounding) oscillator.stop();
    sounding.clear();
  }
}

function note(freq, at = 0, len = .12, type = 'triangle', vol = .12) {
  if (save.settings.muted || !save.settings.sound) return;
  if (!audio) {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    effectsGain = audio.createGain();
    effectsGain.connect(audio.destination);
  }
  syncSoundEffects();
  if (audio.state === 'suspended') void audio.resume().catch(() => {});
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 1.12, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g).connect(effectsGain);
  sounding.add(o);
  o.onended = () => { sounding.delete(o); o.disconnect(); g.disconnect(); };
  o.start(t); o.stop(t + len);
}
const babble = id => { for (let i = 0; i < 3 + id % 3; i++) note(260 + (id * 37 + i * 91) % 320, i * .085, .08, 'square', .03); };
const fanfare = () => {
  if (save.settings.muted || !save.settings.sound) return;
  syncSoundEffects();
  findSound.currentTime = 0;
  findSound.play().catch(()=>{});
};

// ---------- hunts ----------
// The atlas uses the same ground and footprints as the hunt, never target dots.
const mapButton=document.createElement('button');
mapButton.className='hunt-pill';
mapButton.id='atlas-button';
mapButton.textContent='Map';
mapButton.setAttribute('aria-label','Neighbourhoods map');
mapButton.hidden=true;
$('top').append(mapButton);
const atlas=document.createElement('dialog');
atlas.id='atlas';
atlas.setAttribute('aria-label','Grand Tour map');
atlas.innerHTML=`<header>
  <svg class="rose" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" stroke="#774b32" stroke-width="2" fill="#ffe0a3"/><path d="M20 0L24 16L40 20L24 24L20 40L16 24L0 20L16 16Z" fill="#b2783b"/><path d="M32 7L25 25L8 33L15 15Z" fill="#316859"/><path d="M32 7L25 25L15 15Z" fill="#c04730"/><circle cx="20" cy="20" r="3" fill="#fff5c9"/></svg>
  <strong></strong><span>Tap the map to travel</span>
  <button id="signs" aria-pressed="true">Labels <i></i></button>
  <button id="close-atlas" aria-label="Close map">×</button>
</header><div class="land"><canvas></canvas><div class="signposts"></div></div><nav></nav>`;
document.body.append(atlas);
$('close-atlas').onclick=()=>atlas.close();
const signposts=atlas.querySelector('.signposts');
function displaySigns(){
  signposts.hidden=save.settings.mapLabels===false;
  $('signs').setAttribute('aria-pressed',String(!signposts.hidden));
}
$('signs').onclick=()=>{
  save.settings.mapLabels=signposts.hidden;
  displaySigns();
  store();
};
function mapCounts(){
  const counts=[0,0,0];
  for(const id of hunt.found) counts[zone(made.figures[id].x)]++;
  return counts;
}
function travel(x,z){
  resetGesture();
  compassAim=null;
  Object.assign(view.view,{x,z,scale:56});
  view.clampView();
  atlas.close();
  say(place.tour.names[zone(x)]+' · '+place.tour.stories[zone(x)],3600);
  keep();
}
const chart=atlas.querySelector('canvas');
new ResizeObserver(()=>{
  if(atlas.open && chart.clientWidth) paintAtlas(chart,place,view,mapCounts());
}).observe(chart);
chart.onclick=e=>{
  const r=chart.getBoundingClientRect();
  travel((e.clientX-r.left)/r.width*60-30,(e.clientY-r.top)/r.height*20-10);
};
mapButton.onclick=()=>{
  resetGesture();

  const counts=mapCounts();
  atlas.querySelector('strong').textContent=place.short;
  atlas.setAttribute('aria-label',place.short+' Grand Tour map');
  signposts.replaceChildren(...place.tour.names.map((name,i)=>{
    const sign=document.createElement('button');
    sign.className='sign';
    sign.textContent=name;
    sign.onclick=()=>travel((i-1)*20,0);
    return sign;
  }));
  displaySigns();
  atlas.querySelector('nav').replaceChildren(...place.tour.names.map((name,i)=>{
    const btn=document.createElement('button');
    btn.textContent=name+' · '+counts[i]+'/10';
    btn.onclick=()=>travel((i-1)*20,0);
    return btn;
  }));
  atlas.showModal();
  paintAtlas(chart,place,view,counts);
};
let errand=null;
const taskButton=document.createElement('button');
taskButton.type='button';
taskButton.id='task';
taskButton.className='hunt-pill';
$('top').append(taskButton);
function taskClue(){
  const step=errand.steps[errand.index];
  say(step ? errand.title+' · '+step.clue : errand.finish,5200);
}
taskButton.onclick=taskClue;
function drawTask(){
  taskButton.hidden=!errand;
  if(!errand) return;
  taskButton.textContent=errand.index===3?'⚑ 3/3 ✓':'⚑ '+errand.index+'/3';
  taskButton.setAttribute('aria-label',errand.title+', '+errand.index+' of 3. Show clue');
}
function visit(i,px,py){
  if(i===errand.index){
    regionProgress(place).errand=++errand.index;
    view.showErrand(errand.index);
    drawTask();
    keep();
    if(save.settings.findEffects) confetti(px,py,i===2?20:7);
    note([392,494,587][i],0,.18);
    if(errand.index===3){
      note(784,.18,.22);
      note(988,.4,.31);
    }
  }
  taskClue();
}
let windows=[];
const flock=document.createElement('button');
flock.type='button';
flock.className='hunt-pill';
flock.id='flock';
$('top').append(flock);
function drawFlock(){
  flock.hidden=!windows.length;
  if(!windows.length) return;
  const n=windows.filter(w=>regionProgress(place).birds&w.bit).length;
  flock.textContent=n===3?'♪ 3/3 ✓':'♪ '+n+'/3';
  flock.setAttribute('aria-label','Cuckoo windows, '+n+' of 3. Show clue');
}
flock.onclick=()=>{
  const next=windows.find(w=>!(regionProgress(place).birds&w.bit));
  if(next) say('Tap the gold diamond on the '+next.clue+'.',5000);
  else sing();
};
function sing(){
  [523,392,659,523,784,659].forEach((pitch,i)=>note(pitch,i*.18,.17,'sine',.09));
  say(place.short+' choir complete! Tap ♪ to hear the song again.',4000);
}
function wakeBird(i){
  const w=windows[i], progress=regionProgress(place);
  if(progress.birds&w.bit){
    say('Already awake! Tap ♪ for the next clue.',2500);
    return;
  }
  progress.birds=(progress.birds|w.bit)&7;
  view.openWindow(i,save.settings.calm||!save.settings.findEffects);
  drawFlock();
  keep();
  if(progress.birds===7) sing();
  else {
    note(523+i*110,0,.16,'sine');
    note(392+i*82,.19,.19,'sine');
    say('Cuckoo! Find the other gold diamonds. Tap ♪ for a clue.',3500);
  }
}
let discovery = null, lastSong = -Infinity;
let exploring = false;
function setExploring(on) {
  exploring=on;
  $('results').hidden=!on;
  $('compass').hidden=on;
  $('tray').hidden=on;
}
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function start(id, { seed = id === 'daily' ? dailySeed(today()) : 0, resume, dailyDate = id==='daily'?today():null } = {}) {
  prepareMusic(place);
  huntId = id;
  mapButton.hidden=id!=='tour';
  if(atlas.open) atlas.close();
  setExploring(false);
  lastSecret = null;
  say('', 0, false);
  currentDailyDate = dailyDate;
  const practice=id==='practice';
  made = practice ? makePractice(place) : makeHunt(place, id, seed, resume?.count ?? countFor(id));
  // Decorations depend on authored figure IDs. Never apply them to shuffled crowds.
  const authored = seed===0 && made.count===place.districts[id-1]?.count;
  const fair = authored && place===bakery && id===1;
  if (fair || (authored && artReview)) dressReview(made);
  hunt = createHunt(made, resume?.hunt);
  const district = place.districts[id-1];
  view.bounds(made.bounds);
  const [x,z] = practice ? [-3,0] : district?.start ?? [0,0];
  clock = resume ? resume.clock + 20000 : 0; elapsed = resume?.clock ?? 0;
  if (!practice && !perf && allStars()>=3) dressSeeker();
  view.colourSafe(save.settings.safe);
  const scene = review ?? Object.values(scenes).find(entry=>entry.place===place.id);
  discovery = authored && id===1 && scene?.place===place.id
    ? createDiscovery(scene,resume?.events?.[scene.id]) : null;
  lastSong = -Infinity;
  windows=id===4 ? windowsFor(place) : [];
  const saved=regionProgress(place).errand;
  errand=id===3 ? {...errandFor(place),index:[1,2,3].includes(saved)?saved:0} : null;
  view.setCrowd(made.figures,discovery,windows,regionProgress(place).birds,errand?.index);
  orchard.start(authored && id===2 && place===bakery && !perf,view,hunt.found.length,
    hunt.found.some(key=>made.figures[key]?.look==='foxy'));
  drawTask();
  drawFlock();
  portraits = {};
  // Read back only visible portraits. A Tour starts with five cards out of thirty.

  Object.assign(view.view,{ x:resume?.camera?.x??x, z:resume?.camera?.z??z, scale:resume?.camera?.scale??(practice?76:56) });
  view.clampView();
  compassAim = null; loupeMode = false; resetGesture();
  clearFindFeedback();
  $('view').setAttribute('aria-label',place.name+'. Drag to look around and tap the characters on your cards.');
  bubbles.forEach(({el})=>el.remove()); bubbles=[];
   $('loupe-button').setAttribute('aria-pressed','false');
  $('hud').classList.toggle('practice',practice);
  playing = true; $('veil').hidden = true; $('hud').inert = false; $('hud').hidden = false; drawTray(); drawTop();
  applySettings();
  if(resume && hunt.doneAt!==null && !perf)return finish(0,0);
  keep();
  syncMusic();
  const pinned=readBook(save,canPlay).pin;
  if(pinned?.place.id===place.id && pinned.district+1===id)say('⚑ '+pinned.clue,5100);
  else if (discovery?.stage==='revealed') say(save.settings.kid ? discovery.kidClue : discovery.clue,4000);
  else if (practice) sayPracticeClue();
  else if (place.tour && !resume && !perf) say('Grand Tour · Find 10 in each neighbourhood. Tap Map to travel.',4900);
  else if (errand && errand.index<3 && !perf) say('Find your cards. Tap ⚑ for a side quest · '+errand.title,4500);
  else if (!resume && !perf) say(windows.length && regionProgress(place).birds!==7 ? `Find all ${hunt.targets.length} cards · ♪ Optional choir` : id === 1 ? 'Find everyone on your cards. Pinch to zoom, hold to magnify.' : 'Find everyone on your cards.', 4000);
}
let shown = [];
function dressSeeker() {
  const outfit=outfits[save.outfit];
  const targets=new Set([...made.targets,made.golden]);
  const looks=new Set(made.targets.map(id=>made.figures[id]).filter(f=>f.kind==='npc').map(outfitKey));
  for (const figure of made.figures) {
    if (figure.kind!=='npc'||figure.extra||targets.has(figure.id)||Math.abs(figure.x-view.view.x)>7) continue;
    const dressed={...figure,head:outfit.head,held:outfit.held,shirt:outfit.shirt};
    if (looks.has(outfitKey(dressed))) continue;
    Object.assign(figure,dressed,{seeker:true});
    return;
  }
}
function drawTray() {
  const practice=huntId==='practice';
  const now = practice ? hunt.targets : tray(hunt);
  $('tray').replaceChildren(...now.map(id => {
    const li = document.createElement('li'), b = document.createElement('button'), img = document.createElement('img'), c = cardFor(made.figures[id]);
    img.src = portraits[id] ??= view.portrait(made.figures[id]); img.alt = ''; b.setAttribute('aria-label', save.settings.kid ? c.name : `${c.name}. ${c.clue}`);
    b.append(img);
    if (practice || (save.settings.safe && !save.settings.kid)) {
      const name = document.createElement('span');
      const found=practice && hunt.found.includes(id);
      name.textContent = practice ? `${found?'✓ ':'□ '}${c.name}${found?' · Found':''}` : c.name;
      if(found)b.disabled=true;
      if (practice) b.setAttribute('aria-label',`${c.name}, ${found?'found':'to find'}`);
      b.append(name);
    }
    b.onclick = () => {
      if(place.tour){
        const where=place.tour.names[zone(made.figures[id].x)];
        say(save.settings.kid?where:where+' · '+c.name+' · '+c.clue,4300);
        return;
      }
      if (practice) say(practiceClues[id],5000); else if (!save.settings.kid) say(`${c.name}: ${c.clue}`, 3500); };
    li.append(b); if (!shown.includes(id)) li.className = 'new'; return li;
  })); shown = now;
}
function sayPracticeClue() {
  const next=tray(hunt)[0];
  if (next!==undefined) say(practiceClues[next],5000);
}
let lastSecret = null;
function drawTop() {
  $('count').textContent = `${hunt.found.length} / ${hunt.targets.length}`;
  $('gold').textContent = hunt.goldenFound ? '★' : '☆';
  $('gold').classList.toggle('on', hunt.goldenFound);
  const count = regionProgress(place).secrets.length, total = place.gags.length;
  $('secrets').textContent = `Secrets ${count}/${total} ${count === total ? '✓' : '?'}`;
  $('secrets').setAttribute('aria-label', `${place.short} secrets, ${count} of ${total}. Show secret clue`);
}
$('secrets').onclick = () => {
  if (!playing || huntId === 'practice') return;
  const collected = regionProgress(place).secrets;
  const options = localSecrets(place, made.bounds, collected);
  if (!options.length) {
    say(collected.length === place.gags.length
      ? `${place.short} complete! See your Secrets sticker in the Sticker Book.`
      : 'All secrets here found! Search a wider district for more.', 4500);
    return;
  }
  const next = options[(options.findIndex(item => item.id === lastSecret) + 1) % options.length];
  lastSecret = next.id;
  say(save.settings.kid ? next.area : `${next.area} · ${next.clue}`, 6000);
  showProp(next.look,next.id);
};
function showProp(look,id) {
  const picture = document.createElement('img');
  picture.alt = '';
  picture.src = portraitFor({kind:'prop',look}, place.id+':secret:'+id);
  $('clue').prepend(picture);
}
let sayTimer; function say(text, ms = 2200, visible = true) { $('clue').textContent = text; $('clue').classList.toggle('on', visible); clearTimeout(sayTimer); sayTimer = setTimeout(() => $('clue').classList.remove('on'), ms); }

// ---------- feedback ----------
const WRONG = ['Not me!', 'Wrong person!', 'Hey, personal space!', 'I’m his cooler cousin!', 'That tickles!', 'Try over there!', 'I’m just here for the pie.'];
let findTimer;
function clearFindFeedback() {
  clearTimeout(findTimer);
  $('find-feedback').hidden = true;
  $('find-ring').hidden = true;
}
function confirmFind(text, x, y, golden) {
  clearFindFeedback();
  const badge = $('find-feedback'), ring = $('find-ring');
  badge.textContent = (golden ? '★ ' : '✓ ') + text;
  badge.classList.toggle('golden', golden);
  badge.hidden = false;
  const toolbar = $('top').getBoundingClientRect(), tray = $('tray').getBoundingClientRect();
  const {width, height} = badge.getBoundingClientRect();
  const min = Math.max(toolbar.right < tray.left ? toolbar.left : tray.right + 8, 8);
  const max = toolbar.right < tray.left ? tray.left - 8 : toolbar.right;
  const centre = max-min > width ? Math.max(min+width/2, Math.min(x,max-width/2)) : innerWidth/2;
  badge.style.left = centre+'px';
  badge.style.top = Math.max(toolbar.bottom+6, Math.min(y-height-12, innerHeight-height-52))+'px';
  if (save.settings.findEffects && !save.settings.calm) {
    ring.style.left = x+'px'; ring.style.top = y+'px'; ring.hidden = false;
  }
  say(text, 1800, false);
  findTimer = setTimeout(clearFindFeedback, 850);
}
function bubble(text, f, h = .8) { const el = document.createElement('div'); el.className = 'bubble'; el.textContent = text; $('bubbles').append(el); bubbles.push({ el, f, h, until: performance.now() + 1500 }); }
function confetti(x, y, n = 18) { if (save.settings.calm) return; for (let i = 0; i < n; i++) { const el = document.createElement('i'); el.className = 'bit'; el.style.cssText = `left:${x}px;top:${y}px;background:${['#e2483d', '#f5c93b', '#3d7bd9', '#3fa35b', '#f285ad'][i % 5]};--x:${Math.cos(i * 2.4) * (40 + i * 4)}px;--y:${Math.sin(i * 2.4) * (40 + i * 3) - 30}px`; $('bubbles').append(el); setTimeout(() => el.remove(), 900); } }
function fly(id) {
  const f = made.figures[id], p = view.toScreen(f.x, f.y + .4, f.z), slot = $('tray').children[tray(hunt).length ? Math.max(0, shown.indexOf(id)) : 0]?.getBoundingClientRect();
  const img = document.createElement('img'); img.className = 'fly'; img.src = portraits[id]; img.style.left = `${p.x - 28}px`; img.style.top = `${p.y - 28}px`; $('bubbles').append(img);
  requestAnimationFrame(() => requestAnimationFrame(() => { img.style.left = `${slot?.left ?? view.view.w - 70}px`; img.style.top = `${slot?.top ?? view.view.h / 2}px`; img.style.opacity = '.2'; })); setTimeout(() => img.remove(), 600);
}
function touch(px, py, radius) {
  if (!playing) return;
  if (music.paused) syncMusic();
  const practice=huntId==='practice';
  const candidates=view.around(px,py,radius);
  // Scenery only receives unoccupied taps. Keep direct hits and the normal
  // touch margin for active targets, including the golden snack.
  const task=errand && candidates.find(c=>c.hit && /^task[0-2]$/.test(c.key));
  const bird=candidates.find(c=>c.hit && /^window[0-2]$/.test(c.key));
  const people=candidates.filter(c=>!/^(task|window)[0-2]$/.test(c.key) && c.key!=='bandstand' && (!practice || typeof c.key==='number'));
  const isTarget=k=>k===made.golden ? !hunt.goldenFound : hunt.targets.includes(k) && !hunt.found.includes(k);
  const directQuest=people.find(c=>c.hit && String(c.key).startsWith("picnic:"));
  const key = people.some(c=>c.hit && isTarget(c.key)) ? resolvePick(people,isTarget) : directQuest?.key ?? resolvePick(people,isTarget);
  if(typeof key==='string' && key.startsWith('picnic:')){
    if(orchard.accept(key.slice(7))){fanfare();haptic([15]);}
    return {type:'scenery'};
  }
  if(typeof key==='number' && made.figures[key]?.look==='foxy' && hunt.found.includes(key)
      && orchard.accept('foxy'))return {type:'scenery'};
  if(task && !isTarget(key) && !people.some(c=>c.hit)){
    visit(Number(task.key.at(-1)),px,py);
    return {type:'scenery'};
  }
  if (bird && !isTarget(key) && !people.some(c=>c.hit)) {
    wakeBird(Number(bird.key.at(-1)));
    return {type:'scenery'};
  }
  if (!practice && !isTarget(key) && !people.some(c=>c.hit) && candidates.some(c=>c.key==='bandstand' && c.hit)) {
    if(elapsed-lastSong>=1500){
      lastSong=elapsed;
      [392,494,587,784,659,587,494,392].forEach((pitch,i)=>note(pitch,i*.16,.21,'triangle',.07));
      bubble('♪  Fairground jig  ♪',{x:.2,y:0,z:-1.6},1.35);
      if(!save.settings.calm && save.settings.findEffects){
        for(const f of made.figures) if(f.y===place.stage.y) view.fx(f.id,FX.jump);
      }
    }
    return {type:'scenery'};
  }
  if (discovery && key === discovery.id) {
    // Keep the prop out of the gag ledger. Require a second, deliberate contact.
    if (clock<hunt.restUntil || !candidates.some(c=>c.key===key && (c.hit || c.dist<=radius*.6))) return;
    if (discovery.stage==='ready') say('Who’s watching the bucket?',2200);
    if (discovery.tap(key,elapsed)) {
      keep();
      note(discovery.tones[2],0,.1,'sine',.09);
      note(discovery.tones[3],.08,.14,'sine',.06);
      haptic([15]);
      say(save.settings.kid ? discovery.short : discovery.result,3500);
      showProp(discovery.picture,discovery.picture);
      if (!save.settings.calm && save.settings.findEffects) confetti(px,py,9);
    }
    return {type:'scenery'};
  }
  const r = ruleTap(hunt, key, clock, exploring);
  if (r.type === 'none' || r.type === 'resting') return r;
  const f = made.figures[r.id];
  if (r.type === 'gag') {
    const i = place.gags.findIndex(g => g.id === r.id), gag = place.gags[i];
    const [,x,z] = gag.prop, p = view.toScreen(x,.6,z);
    const trigger = discovery && r.id===discovery.gag;
    const revealed = trigger && discovery.tap(key,elapsed);
    if (!trigger && !save.settings.calm && save.settings.findEffects) view.gagFx(i);
    if (!trigger || revealed) {
      bubble(gag.line,{x,y:0,z},trigger ? 1.41 : 1.1);
      if (trigger) {
        note(discovery.tones[0],0,.1,'sine',.1);
        note(discovery.tones[1],.09,.13,'sine',.09);
      } else {
        if (save.settings.findEffects && (r.fresh || r.id==='tractor')) confetti(p.x,p.y);
        note(gag.tone??180+i*47,0,.25,i%2?'triangle':'sine',.1);
      }
    }
    const found=regionProgress(place).secrets;
    const discovered = !found.includes(r.id);
    if (discovered) {
      found.push(r.id);
      collectSticker(place,'gag:'+r.id);
      if(found.length===place.gags.length) collectSticker(place,'all-secrets');
    }
    haptic([15]);
    if (trigger && discovery.stage==='revealed') {
      const prefix = discovered ? (found.length===place.gags.length ? 'Sticker earned! ' : 'Secret found! ') : '';
      say(save.settings.kid ? discovery.kidClue : prefix+discovery.clue,4000);
    } else if (trigger) say(discovery.again,2500);
    else if (discovered) say(found.length === place.gags.length
      ? `All ${place.short} secrets found! Sticker earned.`
      : `Secret found! ${found.length} of ${place.gags.length} in ${place.short}.`, 3200);
    if(discovered && canPlay(place) && !perf){
      const page=notebookPages.find(p=>p.place.id===place.id && p.rows.some(e=>e.id===r.id));
      if(page){
        const {book,count,total}=readBook(save,canPlay);
        if(!book.page)book.page=page.id;
        if(!trigger)say(total===12 && page!==notebookPages[0]?'The surprise is ready! See Notebook.':
          count(page)===page.rows.length?page.title+' ✓ · See Notebook':'✓ Added to your notebook · Pause to view',3400);
      }
    }
    drawTop(); keep(); }
  else if (r.type === 'found' || r.type === 'golden') {
    const p = view.toScreen(f.x, f.y + .4, f.z);
    const effects = save.settings.findEffects && !save.settings.calm;
    if (effects) { view.fx(r.id, FX.found); confetti(p.x, p.y); }
    fanfare(); haptic([20, 50, 20]);
    if (r.type === 'found') {
      if(!practice && authoredRun())record(save,place,f);
      orchard.invite();
      if(f.look==='foxy')orchard.foundFoxy();
      if (!practice && (f.kind==='cast'||f.kind==='animal')) collectSticker(place,f.kind+':'+f.look);
      if (effects && !r.done && shown.includes(r.id)) fly(r.id);
      if (compassAim?.id === r.id) { compassAim = null; $('glow').className = ''; $('arrow').className = ''; }
    }
    drawTray(); drawTop();
    if (r.done) finish(px,py);
    else {
      confirmFind(r.type==='golden' ? 'Golden snack found' : `${hunt.found.length} of ${hunt.targets.length} found`,
        p.x,p.y,r.type==='golden');
      if(place.tour && r.type==='found'){
        const area=zone(f.x);
        if(hunt.found.filter(id=>zone(made.figures[id].x)===area).length===10){
          say(place.tour.names[area]+' complete! Map stamped.',3300);
          note(784,.25,.24);
        }
      }
      if (practice) say(`${cardFor(f).name} found, ${hunt.found.length} of 3. ${practiceClues[tray(hunt)[0]]}`,5000);
      keep();
    }
  } else if (r.type === 'wrong') {
    if (!save.settings.calm) view.fx(r.id, FX.wobble);
    note(220, 0, .09); haptic([8]);
    if (r.rest) say('Slow down and take a closer look!', 1500);
    else if (r.bubble) { bubble(WRONG[(r.id + hunt.wrong) % WRONG.length], f); babble(r.id); }
  }
  return r;
}
function authoredRun(){
  return Number.isInteger(huntId) && made.seed===0 && made.count===place.districts[huntId-1]?.count;
}
function keep() {
  if (perf) return;
  // Exploration is an in-memory return to the existing result. Never replace a resume slot.
  if (exploring) {
    const result=stack.at(-1).data;
    result.secrets=hunt.gags.length;
    if (!result.golden && hunt.goldenFound) {
      result.golden=true;
      const best=regionProgress(place).best;
      best[huntId]=Math.max(best[huntId],2+Number(result.sharp));
    }
    store();
    return;
  }
  const { x,z,scale } = view.view;
  if (huntId==='practice') {
    save.practice={camera:{x,z,scale},clock:elapsed,hunt:saveHunt(hunt)};
    store();
    return;
  }
  if(huntId!=='daily') save.town=place.id;
  save.now = hunt.doneAt === null ? { placeId:place.id, huntId, seed:made.seed, dailyDate:currentDailyDate, count:made.count, camera:{x,z,scale}, clock:elapsed, hunt:saveHunt(hunt) } : null;
  if(save.now&&save.interrupted)delete save.interrupted[slot(place,huntId)];
  if (save.now && discovery) save.now.events = {[discovery.id]:discovery.stage};
  store();
}

// ---------- screens ----------
let currentDailyDate, loupeMode = false, stickerPlace=bakery;
const stack = [{ name:'home' }];
const portraitCache = new Map();
const orchard=picnic(save,store,say,portraitFor);
const slot=(town,id)=>town.id+'/'+id;
const resumable=id=>Number.isInteger(id)||['tour','daily','shuffle'].includes(id);
function pending(town,id){
  const key=slot(town,id);
  const current=save.now;
  const candidate=current?.placeId===town.id && current.huntId===id
    ?current:save.interrupted?.[key];
  if(!candidate || candidate.hunt?.doneAt!==null)return;
  if(id==='daily' && candidate.dailyDate!==today())return;
  return candidate;
}
const canOffer = () => Boolean(native) && !nativeBenchmark && !isPaid() && !save.settings.kid;
function showPrice(place) {
  if (canOffer()) postNative('billing',{place});
}
const journal=notebook({save,canPlay,store,portrait:portraitFor,
  shop:native&&!nativeBenchmark?()=>showPrice('notebook'):null,
  visit(town,id){
    if(!canPlay(town)||!districtOpen(regionProgress(town).best,id-1))return;
    stack.splice(1,stack.length-1,{name:'places'},{name:'districts',data:town});
    launch(id,{},town);
  }
});
readBook(save,canPlay);
function portraitFor(figure, key) {
  view.colourSafe(save.settings.safe);
  key=save.settings.safe+':'+key;
  if (!portraitCache.has(key)) {
    if (portraitCache.size >= 64) portraitCache.delete(portraitCache.keys().next().value);
    portraitCache.set(key,view.portrait(figure));
  }
  return portraitCache.get(key);
}
const samplePose = {kind:'npc',body:'slim',pose:'stand',phase:0,scale:1,legs:'#5b4636',skin:'#e8b48c',hair:'#6b4023'};
function applySettings() {
  $('hud').classList.toggle('left-handed',save.settings.left);
  $('hud').classList.toggle('kid',save.settings.kid);
  $('hud').classList.toggle('calm',save.settings.calm || !save.settings.findEffects);
  $('hud').classList.toggle('colour-safe',save.settings.safe);
  view.motion(!save.settings.calm);
  const mute = $('mute');
  mute.setAttribute('aria-pressed',String(save.settings.muted));
  mute.title = save.settings.muted ? 'Unmute game audio' : 'Mute game audio';
  syncSoundEffects();
  syncMusic();
}
function sheet(html, overlay = false) {
  $('hud').inert = true;
  $('sheet').innerHTML = html;
  $('veil').classList.toggle('overlay',overlay);
  $('veil').hidden = false;
  $('veil').scrollTop = 0;
  $('sheet').querySelector('button')?.focus({ preventScroll:true });
}
const mmss = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2,'0')}`;
function hasPostcard(candidate) {
  return earnedPostcard(candidate,regionProgress(candidate).best);
}
function bonusText() {
  const n=localSecrets(place,made.bounds,regionProgress(place).secrets).length;
  const items=[];
  if (errand && errand.index<3) items.push(errand.title+' '+errand.index+'/3');
  if (windows.length && regionProgress(place).birds!==7) items.push('Cuckoo choir');
  if (!hunt.goldenFound) items.push('Golden snack');
  if (n) items.push(n+' '+(n===1?'secret':'secrets'));
  return items.length ? items.join(' + ')+' left here' : 'All bonuses found here!';
}
const avatar=i=>portraitFor({...samplePose,...outfits[i]},'seeker-'+i);
if(!native && !fullPlaceReview){
  const checkSlot=()=>{if(selectedSlot()!==activeSlot)location.reload()};
  addEventListener('pageshow',checkSlot);
  addEventListener('storage',checkSlot);
}
let sourceIndex=0,groupIndex=0;
function chooseSlot(id,reset=false){
  if(id===activeSlot && !reset)return back();
  if(native)return postNative(reset?'reset-seeker':'select-seeker',id);
  try { switchLocal(activeSlot,id,save.settings,reset); }
  catch {navigate('detail',{title:'Unable to switch',body:'Check device storage and try again.'});}
}
let closeTrail;
function screen() {
  closeTrail?.();closeTrail=null;
  if(atlas.open) atlas.close();
  if(orchard.card.open)orchard.card.close();
  setExploring(false);
  pauseSettings = false;
  const {name, data} = stack.at(-1);
  playing = false;
  $('hud').hidden = true;
  $('glow').className = ''; $('arrow').className = '';
  syncMusic();
  const pages = {
    home:()=>homeScreen(Boolean(save.now && canHunt(placeById(save.now.placeId),save.now.huntId)),Boolean(native),isPaid(),buildLabel,bookStart()?.storyLabel,canOffer(),
      fullPlaceReview?'':`<button class="button slot-button" data-a="seekers" aria-label="Seekers · ${names[activeSlot]}"><img src="${avatar(activeSlot)}" alt="">${names[activeSlot]}</button>`),
    trail:()=>trailPage(data),
    seekers:()=>seekerPage(page,activeSlot,save,initial,avatar),
    reset:()=>page('Reset '+names[activeSlot]+'?',`<div class="panel reset-slot"><p>This erases this seeker’s finds, pictures, play time and stars. Purchases and other seekers stay.</p><div class="actions"><button class="button primary" data-a="back">Cancel</button><button class="button" data-a="erase-slot">Erase ${names[activeSlot]}’s progress</button></div></div>`),
    finds:()=>findsPage(page,sourceIndex,groupIndex,save,initial?.book,activeSlot,extraModes()),
    places:()=>'<section class="wm"></section>',
    placeList:()=>placeScreen(regionProgress,canPlay,fullPlaceReview),
    districts:()=>districtScreen(data,regionProgress(data).best,save.practice,extraModes(),save.settings.kid),
    daily:()=>{
      const date=today(), result=save.daily[date];
      return dailyScreen(new Date(date+'T12:00:00'),result?placeById(result.placeId):dailyPlace(date),result);
    },
    'practice-result':practiceResultScreen,
    result:()=>resultScreen(data,mmss(data.elapsed),canPlay,Number.isInteger(data.id)?bonusText():'',
      extraModes(),data.id===4 && hasPostcard(place),canOffer()),
    postcard:()=>postcardScreen(data,id=>portraitFor({kind:'cast',look:id},'guest:'+id),PLACES.filter(hasPostcard).length),
    stickers:()=>stickerScreen(stickerPlace,id=>hasSticker(stickerPlace,id),card=>portraitFor(card.figure,stickerPlace.id+':'+card.id),regionProgress(stickerPlace).best),
    seeker:()=>seekerScreen(allStars(),save.outfit,outfit=>portraitFor({...samplePose,...outfit},outfit.name)),
    settings:()=>settingsScreen(save.settings,Boolean(native),nativeBenchmark,'back',isPaid()),
    locked:()=>lockedScreen(data,canOffer()),
    'hunt-locked':()=>noticeScreen(data.title,data.body,'Back to hunts'),
    detail:()=>noticeScreen(data.title,data.body),
  };
  sheet(pages[name](), name==='locked'||name==='hunt-locked'||name==='detail');
  if(name==='trail')closeTrail=mountTrail(data,save,store,()=>{fanfare();haptic([20,50,20])});
  if(name==='finds'){
    $('Collection').onchange=e=>{sourceIndex=+e.target.value;groupIndex=0;screen();$('Collection').focus()};
    $('Type').onchange=e=>{groupIndex=+e.target.value;screen();$('Type').focus()};
    void fillThumbs($('sheet'),sourceIndex,rowsFor(sourceIndex,save,initial?.book,activeSlot),native,portraitFor);
  }
  if(name==='daily'&&!save.daily[today()]&&pending(dailyPlace(today()),'daily')){
    $('sheet').querySelector('[data-a=start-daily]').textContent='Resume Daily Hunt';
  }
  if(name==='districts'){
    if(canPlay(data))$('sheet').querySelector('.page').insertAdjacentHTML('beforeend',
      trailMenu(data,regionProgress(data).best,save,fullPlaceReview));
    const trips=$('sheet').querySelector('.side-trips');
    if(trips){
      const shortcut=document.createElement('button');
      shortcut.className='button';
      shortcut.textContent='Side trips ↓';
      shortcut.onclick=()=>trips.scrollIntoView({block:'end'});
      $('sheet').querySelector('.topbar').append(shortcut);
    }
    if(extraModes() && pending(data,'shuffle'))$('sheet').querySelector('[data-a=shuffle]').textContent='Resume Shuffle';
    if(extraModes() && pending(data,'tour'))$('sheet').querySelector('[data-a=tour]').textContent='Resume Grand Tour';
    for(const card of $('sheet').querySelectorAll('[data-a="hunt"][data-unavailable="false"]')){
      const id=Number(card.dataset.index);
      const suspended=pending(data,id);
      if(suspended)card.querySelector('.badge').textContent='Resume · '+id;
      if(data.free&&id===2&&save.picnicV1?.invited)card.querySelector('small').textContent='Picnic · '+save.picnicV1.found.length+'/7';
    }
  }
  if(name==='places'){
    const current=placeById(save.town??save.now?.placeId);
    mountWorld($('sheet').querySelector('.wm'),{
      current:canPlay(current)?current.id:bakery.id,calm:save.settings.calm,
      back,list:()=>navigate('placeList'),
      action:(id,here)=>canPlay(placeById(id))?(here?'Visit':'Travel'):'Full Game',
      travel:visitTown,
      price:canOffer()?id=>{
        if(canPlay(placeById(id)))return false;
        showPrice('map');
        return true;
      }:null,
    });
    const {pin}=readBook(save,canPlay);
    if(pin)$('sheet').querySelector('[data-town="'+pin.place.id+'"] span').prepend('⚑ ');
    $('sheet').querySelector('button').focus({preventScroll:true});
  }
}
function lockedMode(id){
  if(canOffer())return showPrice(id);
  if(!save.settings.kid)navigate('detail',{title:'Full Game',body:
    (id==='tour'?'Grand Tours':'Shuffle Hunts')+' are part of Full Game in the app. Try the free Daily Hunt.'});
}
function visitTown(id){
  const town=placeById(id);
  if(!canPlay(town)){
    if(canOffer())return showPrice(stack.at(-1).name==='result'?'results':'list');
    return navigate('locked',town);
  }
  save.town=town.id;
  store();
  navigate('districts',town);
}
function navigate(name,data) { stack.push({name,data}); screen(); }
function back() { if(stack.at(-1).name==='trail')store(); if (stack.length>1) stack.pop(); screen(); }
function home() { stack.splice(1); screen(); }
let pauseSettings = false;
function showPauseSettings() {
  pauseSettings = true;
  sheet(settingsScreen(save.settings,Boolean(native),nativeBenchmark,'pause-back',isPaid()));
}
function showPause() {
  pauseSettings = false;
  sheet(pauseScreen(place,huntId,exploring),true);
}
function pause() {
  if(atlas.open) atlas.close();
  if (!playing || perf) return;
  if(orchard.card.open)orchard.card.close();
  playing = false; resetGesture(); clearFindFeedback(); keep(); syncMusic(); showPause();
}
async function launch(id,options={},candidate=place) {
  if (switching || !canHunt(candidate,id)) return;
  // Stash the previous hunt before travel. Explicit seeds (restart or a fresh draw) bypass resume.
  if(!perf && save.now && resumable(save.now.huntId)){
    const previous=placeById(save.now.placeId);
    (save.interrupted??={})[slot(previous,save.now.huntId)]=save.now;
  }
  if(resumable(id)&&options.seed===undefined&&!options.resume&&!perf){
    const snapshot=pending(candidate,id);
    if(snapshot)options={...options,resume:snapshot,seed:snapshot.seed,dailyDate:snapshot.dailyDate};
  }
  switching=true;
  prepareMusic(candidate);
  syncMusic(true);
  try {
    if(candidate.id!==place.id) sheet(`<section class="page"><h1 id="title">${candidate.short}</h1><p role="status">Loading ${candidate.short}…</p></section>`);
    candidate=id==='tour'?tourPlace(candidate):placeById(candidate.id);
    await switchPlace(candidate);
    if (!canHunt(candidate,id)) {home();return;}
    if (stack.at(-1).name==='result') stack.pop();
    start(id,options);
  } catch(error) {
    console.error(error);
    navigate('detail',{title:'The hunt could not load',body:'Check your connection and try the hunt again.'});
  } finally {
    switching=false;
  }
}
let practiceFinishTap;
function finish(x,y) {
  if (huntId==='practice') {
    keep();
    clearFindFeedback();
    practiceFinishTap={x,y,at:performance.now()};
    navigate('practice-result');
    return;
  }
  const result={ placeId:place.id,id:huntId, ...stars(hunt), secrets:hunt.gags.length, found:hunt.found.length, elapsed };
  const points=Number(result.clear)+Number(result.sharp)+Number(result.golden);
  const best=regionProgress(place).best;
  if (Number.isInteger(huntId)||huntId==='tour') best[huntId]=Math.max(best[huntId]||0,points);
  if (huntId==='daily') {
    save.daily[currentDailyDate]=result;
    const dates=Object.keys(save.daily).sort();
    for (const date of dates.slice(0,-60)) delete save.daily[date];
  }
  if(save.interrupted)delete save.interrupted[slot(place,huntId)];
  save.now=null; store(); playing=false; syncMusic();
  clearFindFeedback();
  navigate('result',result);
}
$('sheet').addEventListener('click',event=>{
  // Some touch browsers send a click after pointerup has opened the result.
  if (stack.at(-1).name==='practice-result' && event.detail && practiceFinishTap &&
      performance.now()-practiceFinishTap.at<350 &&
      Math.hypot(event.clientX-practiceFinishTap.x,event.clientY-practiceFinishTap.y)<6) return;
  const control=event.target.closest('[data-a]');
  if (!control) return;
  const index=Number(control.dataset.index);
  const handlers={
    trail:()=>{
      const t=trails.find(t=>t.id===control.dataset.id);
      const town=stack.at(-1).data;
      if(t && town?.id===t.town && canPlay(town) && (fullPlaceReview || regionProgress(town).best[t.requires]))navigate('trail',t);
    },
    seekers:()=>navigate('seekers'),
    'choose-slot':()=>chooseSlot(index),
    'confirm-reset':()=>navigate('reset'),
    'erase-slot':()=>chooseSlot(activeSlot,true),
    finds:()=>{sourceIndex=PLACES.findIndex(p=>p.id===stickerPlace.id);groupIndex=0;navigate('finds')},
    notebook:journal.open,
    places:()=>navigate('places'), daily:()=>navigate('daily'),
    settings:()=>navigate('settings'),
    'pause-settings':showPauseSettings,
    'pause-back':showPause,
    stickers:()=>{
      const current=stack.at(-1);
      stickerPlace=current.name==='result'?placeById(current.data.placeId):place;
      navigate('stickers');
    },
    'result-places':()=>{stack.splice(1,stack.length-1,{name:'places'});screen();},
    seeker:()=>navigate('seeker'),
    place:()=>visitTown(control.dataset.place),
    back, home, leave:screen,
    practice:()=>launch('practice',{resume:save.practice?.hunt.doneAt===null?save.practice:undefined},bakery),
    'practice-next':()=>{
      stack.pop();
      return launch(1,{},bakery);
    },
    hunt:()=>{
      const selected=stack.at(-1).data;
      if (!canPlay(selected)) {
        if(canOffer())return showPrice('list');
        stack[stack.length-1]={name:'locked',data:selected};
        return screen();
      }
      const {best}=regionProgress(selected);
      if (districtOpen(best,index-1)) return launch(index,{},selected);
      const next=selected.districts.findIndex((_, i)=>!(best[i+1]>0));
      navigate('hunt-locked',{place:selected,title:selected.districts[index-1].name,
        body:`Clear Hunt ${next+1} (${selected.districts[next].name}) next. Hunts open in order.`});
    },
    postcard:()=>{
      const selected=stack.at(-1).name==='stickers'?stickerPlace:place;
      if (hasPostcard(selected)) navigate('postcard',selected);
    },
    visit:()=>{
      const selected=stack.at(-1).data;
      if (!canPlay(selected)) return canOffer()?showPrice('list'):navigate('locked',selected);
      stack.splice(1,stack.length-1,{name:'places'},{name:'districts',data:selected});
      screen();
    },
    explore:()=>{
      const current=stack.at(-1);
      if (current.name!=='result' || !Number.isInteger(huntId) || !canPlay(place) ||
          current.data.placeId!==place.id || current.data.id!==huntId || hunt.doneAt===null) return;
      resetGesture();
      compassAim=null;
      setExploring(true);
      $('view').setAttribute('aria-label',place.name+'. Explore the scenery and look for bonuses.');
      $('hud').hidden=false;
      $('veil').hidden=true;
      $('hud').inert=false;
      playing=true;
      drawTop();
      say(bonusText(),2600);
      syncMusic();
    },
    next:()=>{
      const {id,placeId}=stack.at(-1).data;
      const lastPlace=placeById(placeId);
      if (id<4&&districtOpen(regionProgress(lastPlace).best,id)) launch(id+1,{},lastPlace);
    },
    tour:()=>{
      const current=stack.at(-1);
      const selected=current.name==='result'?placeById(current.data.placeId):current.data;
      if(!canHunt(selected,'tour'))return lockedMode('tour');
      launch('tour',{},selected);
    },
    shuffle:()=>{
      const current=stack.at(-1);
      const selected=current.name==='result'?placeById(current.data.placeId):current.data;
      if (!canHunt(selected,'shuffle'))return lockedMode('shuffle');
      const progress=regionProgress(selected);
      if (!progress.best[4]) {
        return navigate('hunt-locked',{place:selected,title:'Shuffle Hunt',
          body:`Clear Hunt 4 (${selected.districts[3].name}) to unlock Shuffle Hunt.`});
      }
      if(pending(selected,'shuffle'))return launch('shuffle',{},selected);
      progress.shuffle++;
      launch('shuffle',{seed:progress.shuffle},selected);
    },
    'start-daily':()=>{
      const date=today();
      if (!save.daily[date]) launch('daily',{},dailyPlace(date));
    },
    'daily-result':()=>{
      const result=save.daily[today()];
      if (result) navigate('result',result);
      else screen();
    },
    resume:()=>{
      if(switching)return;
      const snapshot=save.now;
      if (!snapshot) return;
      const selected=placeById(snapshot.placeId);
      if (!canHunt(selected,snapshot.huntId)) return;
      stack.push(...(snapshot.huntId==='daily'?[{name:'daily'}]:[{name:'places'},{name:'districts',data:selected}]));
      launch(snapshot.huntId,{seed:snapshot.seed,resume:snapshot,dailyDate:snapshot.dailyDate},selected);
    },
    on:()=>{if (!canHunt(place,huntId)) return home();playing=true;$('veil').hidden=true;$('hud').inert=false;syncMusic();},
    restart:()=>launch(huntId,{seed:made.seed,dailyDate:currentDailyDate}),
    'sticker-place':()=>{stickerPlace=placeById(control.dataset.place);screen();},
    sticker:()=>{
      const card=stickersFor(stickerPlace).find(entry=>entry.id===control.dataset.id);
      if (hasSticker(stickerPlace,card.id)) navigate('detail',{title:card.name,body:card.detail});
      else navigate('detail',{title:'Undiscovered sticker',body:stickerClue(stickerPlace,card)});
    },
    outfit:()=>{
      const outfit=outfits[index];
      if (allStars()>=outfit.stars) {save.outfit=index;store();screen();}
      else navigate('detail',{title:outfit.name,body:`Earn ${outfit.stars} stars to wear this outfit.`});
    },
  };
  const action=control.dataset.a;
  if (native && action==='storybook') {
    const start=bookStart();
    const storyPage=storyPages.includes(start?.storyPage)?start.storyPage:storyPages[0];
    location.assign('./storybook/'+storyPage+'.html'+(start?.bookComplete?'?places':''));
    return;
  }
  if (action==='billing') return showPrice(pauseSettings?'settings':({
    home:'menu',settings:'settings',result:'results',locked:'list'
  })[stack.at(-1).name]);
  if (action==='more-game') {
    if(!save.settings.kid)postNative('more-game',control.dataset.game);
    return;
  }
  if (native && ['restore','privacy','benchmark'].includes(action)) {
    if(action==='restore' && (save.settings.kid || nativeBenchmark))return;
    postNative(action);
    return;
  }
  handlers[action]?.();
});
$('sheet').addEventListener('input',event=>{
  const {setting}=event.target.dataset;
  if (!setting) return;
  save.settings[setting]=event.target.type==='checkbox'?event.target.checked:Number(event.target.value);
  applySettings();
  store();
  if(setting==='kid') pauseSettings?showPauseSettings():screen();
});
$('loupe-button').onclick=()=>{
  loupeMode=!loupeMode;
  $('loupe-button').setAttribute('aria-pressed',String(loupeMode));
  say(loupeMode?'Touch the crowd to magnify.':'Magnifier off.');
};
$('results').onclick = () => {
  if (!exploring || !playing) return;
  resetGesture();
  clearFindFeedback();
  screen();
};
$('menu').onclick = pause;
$('mute').onclick = () => {
  save.settings.muted = !save.settings.muted;
  applySettings(); store();
};
$('compass').onclick = () => {
  const c = playing && compass(hunt, clock); if (!c) return;
  const f = made.figures[c.id], b = made.bounds;
  const midX=(b.x0+b.x1)/2, midZ=(b.z0+b.z1)/2;
  const east=f.x>=midX, south=f.z>=midZ;
  const region={x0:east?midX:b.x0,x1:east?b.x1:midX,z0:south?midZ:b.z0,z1:south?b.z1:midZ};
  compassAim = {id:c.id,until:clock+5000,region:c.narrow?null:region,
    x:c.narrow?f.x:(region.x0+region.x1)/2,z:c.narrow?f.z:(region.z0+region.z1)/2};
  const {name,clue}=cardFor(f);
  const area=`${south?'lower':'upper'} ${east?'right':'left'} of the district`;
  if (huntId==='practice') {
    say(`${practiceClues[c.id]} Try the ${area}.`,5000);
    keep();
    return;
  }
  const location=c.narrow?'Look inside the smaller ring.':`Try the ${area}.`;
  note(660, 0, .25, 'sine');
  say(save.settings.kid?location:`${name}. ${clue}. ${location}`,5000);
  keep();
};
$('view').addEventListener('webglcontextlost', event => {
  event.preventDefault();
  if (playing) pause();
  navigate('detail',{title:'Picture paused',body:'Your hunt is paused while the picture reloads.'});
});
$('view').addEventListener('webglcontextrestored', () => location.reload());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  syncSoundEffects();
});
if (native) {
  window.whosHidingEntitlement = unlocked => {
    if (nativePaid === unlocked) return;
    nativePaid = unlocked === true;
    if(!nativePaid && save.settings.kid)sourceIndex=0;
    readBook(save,canPlay);store();journal.refresh();
    const page = stack.at(-1);
    if (!isPaid() && page.name==='trail')return home();
    if (!isPaid() && !$('hud').hidden && !canHunt(place,huntId)) {
      keep();
      home();
    } else if (!isPaid() && page.name==='districts' && !page.data.free) {
      stack[stack.length-1]={name:'locked',data:page.data};
      screen();
    } else if (!isPaid() && page.name==='hunt-locked' && !page.data.place.free) {
      stack.splice(-2,2,{name:'locked',data:page.data.place});
      screen();
    } else if (isPaid() && page.name==='locked') {
      stack[stack.length-1]={name:'districts',data:page.data};
      screen();
    } else if (pauseSettings) showPauseSettings();
    else if ($('hud').hidden && ['home','places','placeList','districts','finds','result','settings'].includes(page.name)) screen();
  };
  window.whosHidingVisibility = active => { if (!active) {if(stack.at(-1).name==='trail')store();else pause();} };
  window.whosHidingBack = () => {
    if(journal.dialog.open)return journal.dialog.close();
    if(orchard.card.open)return orchard.card.close();
    if(atlas.open) return atlas.close();
    if (perf) return postNative('benchmark-exit');
    if (playing) pause();
    else if (pauseSettings) showPause();
    else if ($('sheet').querySelector('[data-a="on"]')) return;
    else if (!$('veil').hidden) back();
  };
  postNative('ready');
}


// ---------- touch ----------
const touches = new Map(); let drag = null, pinch = null, hold, fling = { x: 0, y: 0 }, lastTap = { t: 0, x: 0, y: 0 };
function resetGesture() {
  touches.clear();
  clearTimeout(hold);
  drag = pinch = loupe = null;
  fling = {x:0,y:0};
  lastTap.t = 0;
}
const el = $('view'); el.oncontextmenu = e => e.preventDefault();
function zoomAt(px, py, scale) { const a = view.toWorld(px, py); view.view.scale = scale; view.clampView(); const b = view.toWorld(px, py); view.view.x += a.x - b.x; view.view.z += a.z - b.z; view.clampView(); }
function panBy(dx, dy) { const a = view.toWorld(0, 0), b = view.toWorld(dx, dy); view.view.x -= b.x - a.x; view.view.z -= b.z - a.z; view.clampView(); }
el.addEventListener('pointerdown', e => {
  if (!playing || perf || touches.size >= 2) return;
  el.setPointerCapture?.(e.pointerId); touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); fling = { x: 0, y: 0 }; clearTimeout(hold);
  if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, scale: view.view.scale }; drag = loupe = null; return; }
  drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, t: e.timeStamp };
  if (loupeMode && playing) { loupe = { x:drag.x, y:drag.y }; return; }
  hold = setTimeout(() => { if (drag && !drag.moved && playing) { loupe = { x: drag.x, y: drag.y }; haptic([8]); } }, 250);
});
el.addEventListener('pointermove', e => {
  const t = touches.get(e.pointerId); if (!t) return; t.x = e.clientX; t.y = e.clientY;
  if (pinch && touches.size === 2) { const [a, b] = [...touches.values()], x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; zoomAt(x, y, pinch.scale * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(20, pinch.d)); panBy(x - pinch.x, y - pinch.y); pinch.x = x; pinch.y = y; return; }
  if (loupe) { loupe.x = e.clientX; loupe.y = e.clientY; return; }
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 10) { drag.moved = true; clearTimeout(hold); }
  if (drag.moved) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; panBy(dx, dy); fling = { x: dx, y: dy }; } drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp;
});
function up(e) {
  if (!touches.delete(e.pointerId)) return;
  clearTimeout(hold);
  if (pinch) { pinch = null; drag = null; return; }
  const cancelled = e.type === 'pointercancel';
  if (loupe) { if (!cancelled) touch(loupe.x, loupe.y, 8); loupe = null; fling = { x: 0, y: 0 }; }
  else if (drag && !drag.moved && !cancelled) {
    const x = e.clientX, y = e.clientY, r = touch(x, y, tapRadius(view.view.scale, save.settings.large));
    const foundSomething = r?.type === 'found' || r?.type === 'golden' || r?.type === 'gag' || r?.type === 'scenery';
    const doubleTap = lastTap.t > 0 && e.timeStamp - lastTap.t < 320
      && Math.hypot(x - lastTap.x, y - lastTap.y) < 30;
    if (foundSomething) lastTap.t = 0;
    else if (doubleTap) {
      zoomAt(x, y, view.view.scale > 90 ? 45 : view.view.scale * 1.7);
      lastTap.t = 0;
    } else lastTap = {t:e.timeStamp,x,y};
  } else if (cancelled || (drag && e.timeStamp - drag.t > 60)) fling = { x: 0, y: 0 };
  drag = null;
}
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
el.addEventListener('lostpointercapture', e => { if (touches.has(e.pointerId)) resetGesture(); });
el.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, view.view.scale * Math.exp(-e.deltaY * .0015)); }, { passive: false });
addEventListener('resize',()=>view.resize());
addEventListener('keydown', e => { if (!playing || orchard.card.open) return; const k = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key]; if (k) panBy(...k); else if (e.key === '+' || e.key === '=') zoomAt(view.view.w / 2, view.view.h / 2, view.view.scale * 1.2); else if (e.key === '-') zoomAt(view.view.w / 2, view.view.h / 2, view.view.scale / 1.2); else if (e.key === 'Escape') pause(); });

// ---------- frame ----------
const perf = params.has('perf') && (!native || nativeBenchmark) ? {
  s:Math.max(2,Math.min(60,+params.get('perf')||20)),
  useLoupe:params.get('loupe')==='1',
  frames:[],t0:null,calls:0,tris:0,
} : null;
if (params.get('lines') === '0') view.outlines(false);
const onTrail=()=>stack.at(-1).name==='trail';
activeClock(()=>onTrail() || (playing && !perf && !orchard.card.open),ms=>save.activeMs=(save.activeMs??0)+ms,()=>onTrail()?store():keep());
addEventListener('pagehide',()=>{if(playing)keep();else if(onTrail())store()});
const cooldownBar=$('compass').querySelector('i'), glow=$('glow'), arrow=$('arrow');
let last = 0, lastCooldown = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const gap = now - last, dt = Math.min(100, gap); last = now;
  if (document.hidden || (!playing && !perf && !$('veil').hidden)) return;
  view.time(now / 1000 % 10000);
  if (playing && hunt && !orchard.card.open) { clock += dt; elapsed += dt; }
  if (!drag && !pinch && Math.hypot(fling.x, fling.y) > .3) {
    // Integrate the same coast distance on 60 Hz and high refresh displays.
    const k = Math.pow(.93, dt / 16.7), step=(1-k)/.07;
    panBy(fling.x*step, fling.y*step);
    fling.x *= k; fling.y *= k;
  }
  if (perf) { const v = view.view; v.scale = view.minScale() * (perf.t0 && now - perf.t0 > perf.s * 600 ? 1.8 : 1); v.x = Math.sin(now / 1500) * 8; v.z = Math.cos(now / 1100) * 4; view.clampView(); }
  if (playing || perf || $('veil').hidden) {
    const stress=perf?.useLoupe?{x:view.view.w*(.52+.23*Math.sin(now/750)),y:view.view.h*.57}:null;
    if (discovery) view.updateDiscovery(discovery,elapsed,!save.settings.calm && save.settings.findEffects);
    view.render(stress??loupe);
  }
  if (bubbles.length) bubbles = bubbles.filter(b => { const p = view.toScreen(b.f.x, b.f.y + b.h, b.f.z); b.el.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-100%)`; if (now < b.until) return true; b.el.remove(); return false; });
  if (hunt && playing) {
    const cooldown=compassReady(hunt,clock)?0:Math.max(0,1-(clock-hunt.compassAt)/COMPASS_MS);
    if(cooldown!==lastCooldown){
      cooldownBar.style.transform=`scaleX(${cooldown})`;
      lastCooldown=cooldown;
    }
    const on = compassAim && clock < compassAim.until && !perf;
    if (on) {
      const {x,z,region}=compassAim, p=view.toScreen(x,0,z);
      const {w,h}=view.view;
      const corner=region?view.toScreen(region.x1,0,region.z1):null;
      const halfW=corner?Math.abs(corner.x-p.x):Math.min(w,h)*.13;
      const halfH=corner?Math.abs(corner.y-p.y):halfW;
      const off=p.x+halfW<0 || p.x-halfW>w || p.y+halfH<0 || p.y-halfH>h;
      const mode=off?'':region?'on region':'on narrow';
      if(glow.className!==mode)glow.className=mode;
      glow.style.cssText=`left:${p.x}px;top:${p.y}px;width:${2*halfW}px;height:${2*halfH}px`;
      if(arrow.classList.contains('on')!==off)arrow.classList.toggle('on',off);
      const a=Math.atan2(p.y-h/2,p.x-w/2);
      if(off)arrow.style.cssText=`left:${Math.max(40,Math.min(w-110,p.x))}px;top:${Math.max(65,Math.min(h-40,p.y))}px;transform:rotate(${a}rad)`;
    } else {
      if(glow.className)glow.className='';
      if(arrow.className)arrow.className='';
    }
  }
  if (perf && now > 3000) {
    if (perf.t0 === null) perf.t0 = now; else if (!perf.done) {
      perf.frames.push(gap); const s = view.stats(); perf.calls = Math.max(perf.calls, s.calls); perf.tris = Math.max(perf.tris, s.triangles);
      if (now-perf.t0>perf.s*1000) {
        const frames=perf.frames.sort((a,b)=>a-b);
        const at=q=>Number(frames[Math.min(frames.length-1,Math.floor(frames.length*q))].toFixed(1));
        perf.done={
          place:place.id,hunt:made.huntId,figures:made.count,loupe:perf.useLoupe,medianMs:at(.5),p95Ms:at(.95),worstMs:at(1),
          over33Ms:frames.filter(ms=>ms>33.4).length,drawCalls:perf.calls,triangles:perf.tris,
          pixelRatio:Math.min(devicePixelRatio,2),size:`${view.view.w}x${view.view.h}`,
        };
        $('perf-output').textContent=JSON.stringify(perf.done,null,1);
        console.log('WHPERF',JSON.stringify(perf.done));
        if (native) {
          postNative('benchmark-result',perf.done);
          const exit=$('perf-exit');
          exit.onclick=()=>postNative('benchmark-exit');
          exit.hidden=false;
        }
      }
      else $('perf-output').textContent = `measuring ${made.count} figures…`;
    }
  }
}
view.motion(!save.settings.calm);
const huntParam = params.get('hunt');
const requestedHunt = isNaN(huntParam) ? huntParam : +huntParam;
const requestedPlace=placeById(params.get('place'));
const permitted=canHunt(requestedPlace,requestedHunt);
const lockedExtra=!extraModes() && ['tour','shuffle'].includes(requestedHunt);
if (lockedExtra) {
  home();
  lockedMode(requestedHunt);
} else if (perf) {
  $('perf').hidden = false;
  const candidate=permitted?requestedPlace:bakery;
  await switchPlace(requestedHunt==="tour"?tourPlace(candidate):candidate);
  start(Object.hasOwn(HUNTS,requestedHunt) ? requestedHunt : 2);
  $('hud').hidden = true;
} else if (!native && params.has('hunt') && Object.hasOwn(HUNTS,requestedHunt)) {
  if (requestedHunt==='daily') {
    const date=today();
    stack.push({name:'daily'});
    if (!fullPlaceReview&&save.daily[date]) screen();
    else await launch('daily',fullPlaceReview&&params.has('seed')?{seed:+params.get('seed')}:{},fullPlaceReview&&params.has('place')?requestedPlace:dailyPlace(date));
  } else if (permitted && (requestedHunt!=='shuffle' || fullPlaceReview || regionProgress(requestedPlace).best[4])) {
    stack.push({name:'places'},{name:'districts',data:requestedPlace});
    const resumeDiscovery = review && requestedPlace.id===review.place && requestedHunt===1 &&
      !params.has('seed') && !testCount && save.now?.placeId===review.place && save.now.huntId===1 &&
      save.now.events?.[review.id];
    const options = resumeDiscovery ? {resume:save.now} : params.has('seed') ? {seed:+params.get('seed')} : {};
    await launch(requestedHunt,options,requestedPlace);
  } else {
    stack.push({name:'places'},{name:'locked',data:requestedPlace});
    screen();
  }
} else if (params.has('world')) {
  stack.push({name:'places'});
  const destination=PLACES.find(town=>town.id===params.get('world'));
  screen();
  if(destination)visitTown(destination.id);
} else if (fullPlaceReview&&params.has('place')) {
  stack.push({name:'places'},{name:'districts',data:requestedPlace});
  screen();
} else {
  home();
  if(native && !nativeBenchmark && !save.settings.kid){
    // Cancel the delayed rating request on the first interaction, including Storybook navigation.
    postNative('review-home',true);
    const leaveHome=()=>{
      postNative('review-home',false);
      for(const type of ['pointerdown','keydown','click','pagehide'])window.removeEventListener(type,leaveHome,true);
    };
    for(const type of ['pointerdown','keydown','click','pagehide'])window.addEventListener(type,leaveHome,true);
  }
}
requestAnimationFrame(frame);
// Test hooks for the unlisted development checker.
if (!native) window.WhosHiding = { get view(){return view;},get place(){return place;},makeHunt,dailySeed,
  state:()=>({made,hunt,clock,playing,fullPlaceReview}) };
