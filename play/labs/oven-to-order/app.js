import {stopCounter} from './circuit-ui.js';
import {observeSpend} from './workshop.js';
import {startCircuit,circuitStop,storeStack,discardStack,canRest} from './shift-tools.js';
import {queueInfo,recipeStep,alerts,chatter,delivery,lockedCounter,meter as batchProgress,stationRequest} from './floor.js';
import {illustration} from './counter.js';
import {shiftLabel,accept as acceptEvent} from './shift.js';
import {items,outputSlots} from './engine.js';
import { menuFor, finishAction, saleValue } from './finishes.js';
import { hireJunior, toastBread, toastStand, assistStats, canAssist, crewUnlock, interrupt, train } from './engine.js';
import { briefs, counters, specials, addIngredient, chooseBrief, collectBrief, current, offers, pauseBrief, ready, serveSpecial, setFocus } from './service.js';
import { approach, firstShiftSteps, goods, mabelRequest, shopFor, shops } from './data/shops.js';
import { upgradeCost, singlePrice, improve, useItem, boostLabel, outputLimit, acceptMabelOrder, activeStation, buyUpgrade, capacity, claimMabelOrder, createGame, distance, freeSpace, inputsFor, order, step, stepSeconds, trayCount } from './engine.js';
import { BakeryView, loadModel } from './render3d.js';
import { createBot } from './dev/bot.js';
import { asset } from './resources.js';
import { claimDaily, daily, decode, defaults, hydrate, hydrateInBatches, read, saveKey, snapshot, write } from './save.js';
import {upgrades as upgradeOptions} from './data/shops.js';
import { earned, outfits } from './data/rewards.js';
import { price as currency, showPanel } from './panels.js';

const element = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const perfDuration = Math.min(60, Math.max(5, Number(query.get('perf')) || 20));
const stressed=query.has('perf') && !globalThis.OVEN_NATIVE && !globalThis.OVEN_PUBLIC;
const review=query.get('review');
const playableReview=Boolean(review) && !globalThis.OVEN_NATIVE && !globalThis.OVEN_PUBLIC;
const reviewShops=!globalThis.OVEN_PUBLIC && !globalThis.OVEN_NATIVE && (globalThis.OVEN_REVIEW_SHOPS || query.get('phase3')==='1');
const initialShop=reviewShops && shops[query.get('shop')] ? query.get('shop') : 'bakery';
const lastPadReview=reviewShops && review==='last-pad';
const botMode = !globalThis.OVEN_NATIVE && !globalThis.OVEN_PUBLIC && ['focused', 'casual'].includes(query.get('bot')) && query.get('bot');
const manager = ['char_manager_alt1', 'char_manager_alt2'].includes(query.get('manager')) ? query.get('manager') : 'char_manager';
const canvas = element('scene');
const sheet = element('pause-sheet');
const padElement = addLabel('Build', true);
const cashElement = addLabel('Collect cash');
const binElement = addLabel('Empty tray');
binElement.action=()=>{
  if(!settings.tapToMove||distance(state.player,shop.bin)<.69)openPanel('bin');
  else destination={point:shop.bin,arrived:false};
};
const arcadeElement=addLabel('More Games');
arcadeElement.action=()=>openPanel('arcade');
const requestElement=addLabel('Mabel’s request');
requestElement.classList.add('request-pin');
const toasterLabel=addLabel('Toaster');
toasterLabel.classList.add('request-pin');
toasterLabel.action=()=>openPanel('toaster');
const counterElement=addLabel('Specials');
counterElement.classList.add('counter-pin');
counterElement.action=()=>openPanel(state.kitchen.job?'tickets':state.finish || state.paid<specialPad ? 'flavours' : 'specials');
let markerUntil=0;
const showPilot=()=>openPanel('request');
const showVisitors=()=>openPanel('visitors');
const firstShiftStep=()=>!dev && state.firstShift==='active'
  ? firstShiftSteps.find(task=>!state.breadLesson?.includes(task.id)) : undefined;
let taskCheckUntil=0;
let checkedTask='';
const joystick = element('joystick');

const stationNames={
  flour:'Flour',mixer:'Mixer',oven:'Oven',shelf:'Bread shelf',shelf2:'Bread shelf 2',oven2:'Oven 2',oven3:'Oven 3',
  desk:'Upgrade desk',butter:'Butter',pastry:'Pastry bench',pastryShelf:'Pastry shelf',eggs:'Cake kits',cakeMix:'Cake mixer',
  decorator:'Decorating bench',cakeShelf:'Cake case',register2:'Register 2',mixer2:'Mixer 2',
};
let labels={},visitorPad=Infinity,specialPad=Infinity;
let state=createGame(12,stressed,initialShop);
let shop=shopFor(state);
const models={};
const modelLoads=new Map();
let selecting=false;
let savedShift;
let view;
let manifest;
let safeTop=150;
let safeBottom=0;
let direction = { x: 0, y: 0 };
let pointer = null;
let destination = null;
let control = botMode && createBot(botMode);
let previous = 0;
const labelRects=[];
let accumulator = 0;
let hintCleared = false;
let used = false;
let settings={...defaults};
let saved=null;
let away=0,receipt=null;
let panelName=null;
let previousSave=0;
let persistedTick=-1;
let hiddenAt=0;
let announcedCashier=false;
let showedCrewCredit=false;
let showedDriveThruMeal=false;
let greetedCritic=false;
let audioAcknowledged=false;
const native=Boolean(globalThis.OVEN_NATIVE);
// The native WebView already sits inside the host's SafeAreaView.
document.body.classList.toggle('native-game',native);
let fullGame=native && globalThis.OVEN_ACCESS===true;
const routesFor=id=>id==='bakery' || (Object.hasOwn(shops,id) && (reviewShops || fullGame));
const canEquip=id=>native && id==='golden_tray' ? fullGame : earned(id,progress);
const storageKey=reviewShops ? saveKey+'_phase3' : saveKey+(native ? globalThis.OVEN_SLOT || '' : '');
const dev=Boolean(stressed || botMode || playableReview);
const bridge=(type,data,detail)=>globalThis.ReactNativeWebView?.postMessage(JSON.stringify({type,data,detail}));
const prefersReduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let lastStep = 0;
let music;
let mix;
let soundIndex = 0;
let meterStart = 0;
let lastMeterWrite = 0;
let samples = [];
let meterDone = false;
let completionAt=0;
let heardStars=0;
const sounds = new Map();
const pressed = new Set();


function addLabel(label, pad = false, stationId = null) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'station-label' + (pad ? ' build' : '');
  button.hidden = true;
  button.textContent = label;
  button.stationId = stationId;
  button.addEventListener('click', () => {
    if (stressed) return;
    startAudio();
    cancelCircuit();
    if (button.action) { button.action(); return; }
    if (settings.tapToMove && button.point) {
      destination = { point: button.point, stationId: button.stationId, arrived: false };
    }
  });
  element('world-labels').append(button);
  return button;
}

function layoutLabel(button,point,y,text,target=point) {
  const screen=view.screen(point,y);
  button.hidden=screen.x<1 || screen.x>canvas.clientWidth-1 || screen.y<safeTop-18 || screen.y>safeBottom+12;
  if (button.hidden) return;
  const half=Math.max(40,text.length*(settings.bigText ? 7.15 : 6.45)+15)/2;
  const x=Math.max(half+4,Math.min(canvas.clientWidth-half-4,screen.x));
  const start=Math.max(safeTop,Math.min(safeBottom,screen.y));
  const offset=(button===labels.shelf2 ? [0,12,24,34,-34,46,-46] : [0,-24,24,-46,46]).find(delta=>{
    const y=start+delta;
    return y>=safeTop && y<=safeBottom && !labelRects.some(rect=>
      x-half<rect.right && x+half>rect.left && y-15<rect.bottom && y+15>rect.top);
  });
  if (offset===undefined) { button.hidden=true; return; }
  const at=start+offset;
  labelRects.push({left:x-half,right:x+half,top:at-15,bottom:at+15});
  button.style.left=x+'px';
  button.style.top=at+'px';
  if (button.textContent!==text) button.textContent=text;
  button.point=target;
}

function resetPointer() {
  pointer = null;
  direction = { x: 0, y: 0 };
  joystick.hidden = true;
}

function audioSource(name) {
  const supportsOgg=Boolean(new Audio().canPlayType('audio/ogg; codecs="vorbis"'));
  return asset(supportsOgg ? manifest.audio[name] : manifest.aac[name]);
}

// Short generated percussion avoids another looping audio asset.
let soundContext,beat=-1;
function accent(hz,end,seconds,volume){
  const ctx=soundContext;
  if(!ctx||ctx.state!=='running')return;
  const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime;
  osc.frequency.setValueAtTime(hz,t);
  osc.frequency.exponentialRampToValueAtTime(end,t+seconds);
  gain.gain.setValueAtTime(volume,t);
  gain.gain.exponentialRampToValueAtTime(.0001,t+seconds);
  osc.connect(gain);gain.connect(ctx.destination);
  osc.start(t);osc.stop(t+seconds);
}
function startAudio() {
  if (!manifest || used) return;
  used=true;
  try{if(window.AudioContext)soundContext=new AudioContext();}catch{}
  setMusic(shop.id);
}

function setMusic(theme) {
  if (!used) return;
  const key=manifest.audio['music_'+theme] ? 'music_'+theme : 'music_bakery_sketch';
  if (music?.dataset.key===key) return;
  music?.pause();
  mix?.pause();
  mix=null;
  music=new Audio(audioSource(key));
  music.dataset.key=key;
  music.loop=true; music.volume=.19;
  if (settings.music && !sheet.open) playVoice(music);

}

function playVoice(voice) {
  voice.play().then(()=>{
    if (!audioAcknowledged) { audioAcknowledged=true; bridge('audio',undefined,'playing'); }
  }).catch(()=>{});
}

function playSound(name,pitch=1) {
  if (!used || !settings.sounds || !manifest.audio[name]) return;
  if (!sounds.has(name)) sounds.set(name,new Audio(audioSource(name)));
  const voice=sounds.get(name);
  voice.currentTime=0;
  voice.volume=name.startsWith('step') ? .065 : name.startsWith('pop') || name.startsWith('drop') ? .16 : .25;
  voice.playbackRate=pitch;
  playVoice(voice);
}

function saveNow(force=false) {
  if (dev || savedShift || !view || (!force && state.tick===persistedTick)) return;
  const other=read(storageKey);
  if (!native && other && saved && other.revision>saved.revision && routesFor(other.game.shopId ?? 'bakery')) {
    const fresh=hydrate(other);
    state=fresh.state; settings=fresh.settings; saved=other;
    if (shop.id!==state.shopId) setupScene(); else watchSpending();
    reflectSettings();
    persistedTick=state.tick;
    return;
  }
  const next=snapshot(state,settings,saved);
  write(next,storageKey);
  if (native) bridge('save',next);
  saved=next;
  previousSave=Date.now();
  persistedTick=state.tick;
}

// Share device preferences across local profiles, never progression or purchase flags.
function devicePreferences(load=false){
  if(!native)return;
  try {
    const key=saveKey+'_preferences';
    const prefs=load?JSON.parse(localStorage.getItem(key)||'{}'):{};
    for(const field of Object.keys(defaults)){
      if(load && typeof prefs[field]===typeof defaults[field])settings[field]=prefs[field];
      prefs[field]=settings[field];
    }
    localStorage.setItem(key,JSON.stringify(prefs));
  } catch { /* Individual profile settings still travel with the native snapshot. */ }
}
function reflectSettings() {
  if (view) {
    view.reduced=settings.reduced || prefersReduced;
    const resolution=settings.graphics==='low' ? 1 : Math.min(1.6,window.devicePixelRatio || 1);
    if (view.webgl.getPixelRatio()!==resolution) view.webgl.setPixelRatio(resolution);
  }
  document.body.dataset.hand=settings.handed;
  document.body.classList.toggle('big-text',settings.bigText);
  document.body.classList.toggle('reduce-motion',settings.reduced || prefersReduced);
  if (!settings.music) music?.pause();
  else if (music && !sheet.open && !document.hidden) playVoice(music);
  if (!settings.sounds) {
    mix?.pause();
    for (const sound of sounds.values()) sound.pause();
  }
}

let previewVenue='diner';
let choice=null,stockFilter='All',pinned=null,comparison=false;
function showLook() {
  const sample=appearance();
  const look=comparison?(choice?state.club.look:{}):choice?{...state.club.look,[choice.slot]:choice.id}:state.club.look;
  view.update({...sample,club:{...state.club,look}},performance.now()/1000,[]);
}
const historyByShop=new Map();
let circuit=null,tracking=null,padDebit=0,paidAt=0,padTitle='',wasRush=false;
function brief(text){
  if(settings.labels==='Essential'||sheet.open||state.firstShift==='active'||circuit||!element('notice').hidden)return;
  toast(text);
  clearTimeout(toast.timer);
  toast.timer=setTimeout(()=>element('notice').hidden=true,3000);
}
function recent(){
  if(!historyByShop.has(shop.id))historyByShop.set(shop.id,[]);
  return historyByShop.get(shop.id);
}
function remember(text,key,amount=0){
  const rows=recent();
  const previous=key&&rows.find(r=>r.key===key&&state.tick-r.tick<300);
  if(previous){
    if(key==='sale'){
      previous.amount+=amount;
      previous.text='Sales · '+currency(previous.amount);
    }
    return;
  }
  rows.unshift({text,key,tick:state.tick,amount});
  rows.splice(8);
}
function receiptLine(cost,label){
  const sum=Number(cost.toFixed(2));
  const text='−$'+sum.toLocaleString('en-US')+' · '+label;
  remember(text);
  const node=element('debit');
  (sheet.open?sheet:element('game')).append(node);
  node.textContent=text;
  node.hidden=false;
  clearTimeout(receiptLine.timer);
  receiptLine.timer=setTimeout(()=>node.hidden=true,1500);
}
function flushPad(){
  if(!padDebit)return;
  receiptLine(padDebit,padTitle);
  padDebit=0;
}
function cancelCircuit(){
  if(!circuit)return;
  circuit=null;destination=null;
  state.waitForSteering=true;
  element('cancel-route').hidden=true;
}
function openPanel(name) {
  stopCounter();
  cancelCircuit();
  state.breakTicks=0;
  if(name==='unlock'){
    settings.seenOffer=true;
    if(state.club.card?.preview)state.club.card=null;
    saveNow(true);
  }
  if(name!=='photo') {
    document.body.classList.remove('photo');
    if(panelName==='photo'||panelName==='area')view.update(appearance(),performance.now()/1000,[]);
  }
  if(name!=='equipment')stockFilter='All';
  interrupt(state);
  const pauseNavigation=name!==panelName;
  panelName=name;
  if (name==='daily') daily(state,Date.now());
  pressed.clear(); resetPointer(); music?.pause(); mix?.pause();
  if (['book','bin','tray','recipes','specials','flavours','assist','toaster','crew'].includes(name)) {
    destination=null;
    state.player.vx=state.player.vz=0;
    state.player.moving=false;
  }
  if (!sheet.open) sheet.showModal();
  if (name==='map' && used) { setMusic('menu'); if (settings.music) playVoice(music); }
  showPanel(name,{
    counters:saved?.counters,
    active:()=>sheet.open&&!hiddenAt&&!document.hidden&&!counting&&panelName===name&&(name==='practice'||fullGame),
    saveCounter:(key,till)=>{
      if(!fullGame||!saved||panelName!=='tour-'+key)return;
      saved.counters={...saved.counters,[key]:till};
      saveNow(true);
    },
    previewVenue, track:item=>{state.club.tracked=item;guideKey='next';saveNow(true);sheet.close();},
    feedback:(line,success)=>{remember(line);toast(line);if(success)playSound('star_1');},
    choice,commit:()=>saveNow(true),recent:recent(),
    mark:(point,text)=>{destination=null;tracking={point,text,end:state.tick+90};sheet.close();},
    walk:t=>{
      if(settings.tapToMove)destination={point:approach(t),stationId:t.id,arrived:false};
      else pinned={id:t.id,end:state.tick+100};
      sheet.close();
    },
    circuit:n=>{
      if(!settings.tapToMove)return;
      circuit=startCircuit(state,n);
      if(circuit){destination=null;sheet.close();element('cancel-route').hidden=false;}
    },
    storeStack:(item,count)=>{
      if(!storeStack(state,item,count))return openPanel('tray');
      destination=null;saveNow(true);sheet.close();toast('Tray updated');
    },
    rest:()=>{
      if(!canRest(state))return;
      destination=null;state.breakTicks=90;state.waitForSteering=true;
      sheet.close();toast('Resting for 3s · Move to cancel');
    },
    discard:(item,count)=>{
      if(discardStack(state,item,count)){saveNow(true);sheet.close();toast('Removed '+count+' '+goods[item]);}
    },
    chime:kind=>{
      playSound(kind==='sell'?'register_bell':kind==='build'?'star_1':'drop_1');
      if(kind==='work'&&settings.sounds&&state.kitchen.job?.id==='latte')accent(220,960,.35,.03);
      if(kind==='sell')toast('Served • +'+currency(state.kitchen.lastCash));
      if(settings.haptics&&native&&kind!=='work')bridge('haptic');
    },
    previewArea:()=>{
      openPanel('area');
      document.body.classList.add('photo');
      view.update({...appearance(),kitchen:{...state.kitchen,expanded:true}},performance.now()/1000,[]);
    },
    filter:stockFilter,filterStock:f=>{stockFilter=f;openPanel('equipment');},
    locate:id=>{pinned={id,end:state.tick+300};destination=null;sheet.close();},
    preview:v=>{choice=v;comparison=false;document.body.classList.add('photo');openPanel('photo');showLook();},
    compare:()=>{comparison=!comparison;showLook();},
    state,settings,stationNames,away,receipt,reviewShops,native,fullGame,canEquip,selectShop,progress,previewShop,endPreview,previewing:Boolean(savedShift),
    shopAccess:routesFor,store:action=>bridge(action),promo:id=>bridge('promo',id),
    bakeToast:()=>{
      if (!toastBread(state)) return;
      saveNow(true);
      playSound('pop_1');
      sheet.close();
    },
    hire:()=>{
      if (!hireJunior(state)) return;
      saveNow(true);
      sheet.close();
      toast('Junior hired · Bring dough to an oven');
    },
    findMe:()=>{
      markerUntil=state.tick+60;
      destination=null;
      sheet.close();
    },
    assist:(upgrade,level)=>{
      if (!canAssist(state)) return;
      if (upgrade) train(state,level);
      else state.assistEnabled=!state.assistEnabled;
      saveNow(true);
      openPanel('assist');
    },
    finish:(action,id)=>{
      const recipe=menuFor(state).find(r=>r.id===id);
      const total=recipe?saleValue(state,recipe):0,vip=state.club.vip===id;
      if (!finishAction(state,action,id,capacity(state))) return;
      saveNow(true);
      if (action==='cancel') { openPanel('flavours'); return; }
      const r=recipe;
      sheet.close();
      if (action==='sell') {
        playSound('register_bell');
        const line=(vip?'★ VIP stamp · ':'')+r.name+' · '+currency(total)+' paid · '+currency(total-singlePrice(state,r.base))+' extra included';
        remember(line);toast(line,'webp/owners/'+shop.portrait+'.webp');
      } else toast(r.flavour+' · Mixing for '+r.seconds+'s');
    },
    equip:id=>{
      if (!canEquip(id)) return;
      const slot=outfits[id].slot;
      state.outfit={...state.outfit,[slot]:state.outfit?.[slot]===id ? null : id};
      saveNow(true);
      view.update(appearance(),performance.now()/1000,[]);
      openPanel('wardrobe');
    },review:playableReview,open:openPanel,close:()=>sheet.close(),
    change:(key,value)=>{ settings[key]=value; devicePreferences(); reflectSettings(); saveNow(true); openPanel('settings'); },
    act:(action,id,item)=>{
      const changed=action==='accept' ? chooseBrief(state,id) :
        action==='claim' ? collectBrief(state) :
        action==='park' ? pauseBrief(state) :
        action==='add' ? addIngredient(state,id,item) :
        action==='serve' ? serveSpecial(state,id) :
        action==='focus' && setFocus(state,id);
      if (!changed) return;
      saveNow(true);
      if (action==='serve') {
        const recipe=offers(state).find(r=>r.id===id);
        if (recipe) {
          playSound('register_bell');
          sheet.close();
          toast(recipe.title+' · +'+currency(recipe.value)+' added to Cash');
        }
      } else {
        playSound(action==='claim' ? 'star_1' : 'drop_1');
        openPanel(panelName);
        if (action==='add' || action==='park') sheet.scrollTop=0;
      }
    },
    requestAction:()=>{
      if (acceptMabelOrder(state) || claimMabelOrder(state)) saveNow(true);
      openPanel('request');
    },
    improve:(id,level)=>{
      if (improve(state,id,level)) {
        saveNow(true);
        playSound('star_1');
      }
      openPanel('equipment');
    },
    use:id=>{
      if (useItem(state,id)) {
        saveNow(true);
        sheet.close();
      } else openPanel('daily');
    },
    claim:choice=>{ if (claimDaily(state,Date.now(),choice)) saveNow(true); openPanel('daily'); },
    practiceBread:()=>{
      if (state.shopId!=='bakery' || state.breadLesson!==null) return;
      state.breadLesson=[];
      saveNow(true);
      openPanel('recipes');
    },
    upgrade:(id,level)=>{ if (level===state.upgrades[id]&&buyUpgrade(state,id)) saveNow(true); openPanel('upgrade'); },
    reset:()=>{ state=createGame(12,false,shop.id);watchSpending();recent().length=0; daily(state,Date.now()); saveNow(true); sheet.close(); },
  });
  if (pauseNavigation) sheet.scrollTop=0;
  element('sheet-close').focus({preventScroll:true});
}

const catchup=element('catchup');
catchup.addEventListener('cancel',event=>event.preventDefault());
let counting=false;
async function countSales(source) {
  counting=true;
  try {
    return await hydrateInBatches(source,progress=>{
      if (!catchup.open) catchup.showModal();
      element('catchup-progress').value=progress;
      return new Promise(resolve=>setTimeout(resolve,0));
    });
  } finally {
    if (catchup.open) catchup.close();
    counting=false;
  }
}

async function resumeFromPause() {
  if (!view || !hiddenAt || dev || savedShift || counting) return;
  const source=allowedSave(saved);
  const restored=await countSales(source);
  if (document.hidden) return;
  hiddenAt=0;
  if (!routesFor(restored.state.shopId)) {
    window.dispatchEvent(new Event('oven-access'));
    return;
  }
  state=restored.state; settings=restored.settings; away=restored.away; receipt=restored.receipt;
  if (shop.id!==state.shopId) setupScene(); else watchSpending();
  reflectSettings();
  saveNow(true);
  if (away || receipt?.seconds>=60) openPanel('offline');
}

function background() {
  cancelCircuit();
  state.breakTicks=0;
  flushPad();
  if (hiddenAt || !view) return;
  if (dev || savedShift) { music?.pause(); mix?.pause(); previous=0; return; }
  saveNow(true);
  hiddenAt=Date.now();
  music?.pause(); mix?.pause(); previous=0;
}

function toast(text, portrait) {
  const notice=element('notice');
  notice.textContent=text;
  if (portrait) {
    const image=new Image();
    image.alt='';
    image.onerror=()=>image.remove();
    image.src=asset(portrait);
    notice.prepend(image);
  }
  notice.hidden=false;
  clearTimeout(toast.timer);
  toast.timer=setTimeout(()=>{ notice.hidden=true; },5000);
}

const credit=element('cash-credit');
let creditUntil=0;
let creditAmount=0;
let floorCue=null;
function showCashCredit(amount,point,now) {
  if (now>=creditUntil) creditAmount=0;
  creditAmount+=amount;
  creditUntil=now+.9;
  replaceText('cash-credit','+'+currency(creditAmount));
  const position=point ? view.screen(point,1) : {x:canvas.clientWidth-52,y:safeTop+26};
  credit.style.left=Math.max(28,Math.min(canvas.clientWidth-28,position.x))+'px';
  credit.style.top=Math.max(safeTop+24,Math.min(safeBottom,position.y))+'px';
  credit.hidden=false;
}

let speech=null,spoken=[],talkAfter=0,stationWarnings=new Map(),lastScan=-1,seenRequest='';
function canTalk(t){
  return settings.chatter&&settings.labels!=='Essential'&&!pointer&&!sheet.open&&!state.auto&&
    state.firstShift!=='active'&&!state.kitchen.challenge&&!state.service.active&&
    !state.club.card&&!state.club.party&&!state.club.contract&&state.rushUntil<=state.elapsed&&
    (!floorCue||floorCue.until<t)&&element('notice').hidden&&!stationWarnings.size;
}
function react(events, t) {
  let crewNotice;
  if (!credit.hidden && t>=creditUntil) credit.hidden=true;
  if(padDebit&&state.tick>paidAt+4)flushPad();
  if(wasRush&&state.rushUntil<=state.elapsed)remember('Rush ended');
  wasRush=state.rushUntil>state.elapsed;
  for (const event of events) {
    if(event.kind==='pad_build'){flushPad();remember(shop.pads[event.pad-1].title+' complete');}
    if(event.kind==='crew_delivery'){
      const text='Delivered '+goods[event.item];
      if(!recent().some(r=>r.key===event.worker&&state.tick-r.tick<300))brief(text);
      remember(text,event.worker);
    }
    if(event.kind==='helper_hired')remember(state.junior?'Bread runner hired':'Crew member joined');
    if(event.kind==='pad_build'&&shop.id==='bakery'&&event.pad===7)toast('Stocker ready · Supplies and machine runs');
    if(event.kind==='bin_prompt'&&!sheet.open){destination=null;openPanel('bin');}
    if(event.kind==='rush')remember('Rush started');
    if(event.kind==='register_bell')remember('Sale · '+currency(event.amount),'sale',event.amount);
    if(state.club.clock>=talkAfter&&canTalk(t)){
      const text=chatter(shop.id,event.kind,spoken);
      if(text){speech={text,until:t+3.5};talkAfter=state.club.clock+2700;}
    }
    if(event.kind==='ticket_ready'||event.kind==='ticket_paid'){
      saveNow(true);
      playSound(event.kind==='ticket_ready'?'oven_ding':'register_bell');
      toast(event.kind==='ticket_ready'?'Ready • tap Serve':'Crew served • +'+currency(state.kitchen.lastCash));
      continue;
    }
    if (event.kind==='finish_ready') {
      saveNow(true);
      playSound('star_1');
      toast('Flavour ready · Tap Serve at the counter');
      continue;
    }
    if(event.kind==='expired'){remember(event.text);toast(event.text);continue;}
    if(event.kind==='reward'){
      const text='✓ '+event.name+' · +'+currency(event.value)+(event.badge?' · New badge':'');
      remember(text);toast(text,'webp/owners/'+shop.portrait+'.webp');playSound('register_bell');
      if(!settings.reduced&&!prefersReduced)element('notice').animate([{opacity:.4,scale:'.92'},{opacity:1,scale:'1'}],{duration:260});
      saveNow(true);continue;
    }
    if(settings.haptics && used && ['register_bell','critic_happy','drive_thru_chime','truck_dispatch'].includes(event.kind)) {
      if(native)bridge('haptic');else navigator.vibrate?.(10);
    }
    if(event.tip)toast('🪙 Critic tip · +'+currency(event.tip));
    if (event.kind==='toast_ready') {
      playSound('oven_ding');
      toast('Toast ready · Shoppers can buy it from the basket');
      continue;
    }
    if (event.kind==='crew_delivery') {
      const worker=shop.helpers.find(helper=>helper.id===event.worker);
      const station=state.stations[event.station];
      if (worker && station) {
        const role=state.junior ? 'junior' : shop.pads[worker.pad-1].title.replace(/^Hire /,'');
        crewNotice=`${role.charAt(0).toUpperCase()+role.slice(1)} delivered ${goods[event.item]} to ${station.label ?? stationNames[station.id]}.`;
        const jobs=state.kitchen.jobs[event.worker];
        floorCue={worker:event.worker,text:jobs===10?'Trained! ★':jobs===30?'Specialist! ★':'Delivered '+goods[event.item],until:t+2};
      }
      continue;
    }
    if (!state.kitchen.quiet && event.shopper!==undefined && state.elapsed>=state.rushUntil && (!floorCue || t>=floorCue.until)) {
      const text=event.kind==='shopper_photo'?'One for the album!':event.kind==='shopper_wait' ? 'Any '+goods[event.item]+' left?' :
        event.kind==='shopper_last' ? '5s left for '+goods[event.item] :
        event.kind==='shopper_try' ? 'I’ll try '+goods[event.item] :
        event.kind==='shopper_sad' ? 'No '+goods[event.item]+' today' :
        event.kind==='shopper_happy' ? 'In line · '+goods[event.item] : null;
      if (text) floorCue={shopper:event.shopper,text,until:t+2};
    }
    if (event.kind==='shopper_wait' || event.kind==='pallet_start') continue;
    soundIndex = (soundIndex + 1) % 12;
    const variant = soundIndex % 3 + 1;
    if (event.kind === 'pickup' || event.kind === 'drop') {
      playSound((event.kind === 'pickup' ? 'pop_' : 'drop_') + variant, 1 + Math.min(event.count ?? 0, 12)*.022);
      if (settings.haptics && used && event.kind==='pickup' && event.count%2===0) {
        if (native) bridge('haptic');
        else navigator.vibrate?.(12);
      }
    } else if (event.kind === 'cash_sweep') {
      playSound('cash_sweep_' + variant);
      showCashCredit(event.amount,event.lane ? shop.cash2 : shop.cash,t);
    } else {
      playSound(event.kind);
    }
    if (event.automatic && event.amount>0) showCashCredit(event.amount,null,t);
    if (event.kind==='rush') toast(shop.id==='diner' ? 'Drive-thru rush · stock meals' : 'Rush Hour · more shoppers for 45 seconds');
    if (event.kind==='truck_dispatch') {
      toast((event.load>=2 ? 'Truck · $28 bonus included · ' : 'Truck dispatched · ')+currency(event.amount)+(event.automatic ? ' added to Cash' : ' at the dispatch desk'));
      playSound('honk_'+(1+(event.dispatch-1)%6),.98);
    }
    if (event.kind==='drive_thru_chime' && event.item===shop.specials?.driveThru && !showedDriveThruMeal) {
      showedDriveThruMeal=true;
      crewNotice='Drive-thru meal served · '+currency(event.amount)+(event.automatic ? ' added to Cash' : ' at the register');
    } else if (event.kind==='register_bell' && event.automatic && !showedCrewCredit) {
      showedCrewCredit=true;
      crewNotice='Cashier added '+currency(event.amount)+' to Cash.';
    }
    if (event.kind==='batch') {
      const recipe=state.stations[event.station]?.recipe;
      const sound={assembly:'assembly_click',sort:'sort_batch',wrap:'wrap_finish'}[recipe];
      const station=state.stations[event.station];
      if (sound && station && distance(state.player,station)<3) playSound(sound);
    }
    if (event.kind==='rush') playSound('rush_hour_bell');
    if (event.kind==='pad_build') {
      saveNow(true);
      if (shop.id==='bakery' && event.pad===2) toast('Toaster open · Bring a loaf for an $8 sale');
      if(shop.id==='bakery' && event.pad===5){
        pinned={id:'pastry',end:state.tick+150,hint:'▼ Pastry bench'};
        toast('Back wall · Bring butter and dough to the pastry bench. Shelf at build 6.');
      }
      if (event.pad===crewUnlock(shop)) toast('Try idle assistance in Upgrades');
      if (event.pad===6 && menuFor(state).length) toast('Flavour bar open · Bring '+(shop.id==='diner' ? 'popcorn' : 'bread')+' to the counter');
      else if (event.pad===visitorPad) toast('A visitor has a request · Open Visitors in Pause');
      if (specials[shop.id].some(r=>r.pad===event.pad)) toast('New recipe · Open the Specials counter in Pause');
      if (event.pad===shop.cashierPad && !announcedCashier) { toast(shop.id==='bakery' ? 'Cashier banks sales · Hire a junior in Pause → Crew' : shop.dispatch ? 'The dispatch clerk collects truck payments.' : 'The cashier collects your sales for you now.'); announcedCashier=true; }
      if (shop.id==='bakery' && event.pad===12) toast('Mabel: Cakes are on sale. Rush Hour starts in five seconds.');
      if (event.pad===shop.pads.length) {
        playSound('shop_complete');
        completionAt=t+1.7;
      }
    }
  }
  if (crewNotice) toast(crewNotice);
  if (shop.id==='diner' && !greetedCritic && events.some(event=>event.kind==='critic_happy')) {
    greetedCritic=true;
    toast('Crispin Zest: “That crunch deserves its own page.”', manifest.portraits.crispin);
  }
  if (state.player.moving && t - lastStep > .29) {
    lastStep = t;
    playSound('step_' + (Math.floor(t*10)%4+1));
  }
  if (!used || !settings.sounds) return;
  let operating;
  let proximity=2.5;
  for (const station of Object.values(state.stations)) {
    if (!station.cycleAt) continue;
    const gap=distance(state.player,station);
    if (gap>=proximity) continue;
    proximity=gap;
    operating=station;
  }
  const loop={mixer:'mixer',grill:'grill',fryer:'fryer',popper:'popper',wrap:'wrap',sort:'conveyor'}[operating?.recipe] ??
    (shop.dispatch && state.paid>=14 && state.helpers.find(worker=>worker.id==='forklift_operator' && worker.moving &&
      distance(state.player,worker)<2.5) ? 'forklift' : null);
  const activeLoop=loop && manifest.audio[loop+'_loop'] ? loop+'_loop' : null;
  if (used && settings.sounds && activeLoop) {
    if (mix?.dataset.key!==activeLoop) {
      mix?.pause();
      mix=new Audio(audioSource(activeLoop));
      mix.dataset.key=activeLoop;
      mix.loop=true;
      mix.volume=.064;
    }
    if (mix.paused) playVoice(mix);
  } else mix?.pause();
}

function handleControls() {
  if (control) return control(state);
  let x = direction.x;
  let y = direction.y;
  if (pressed.has('ArrowLeft') || pressed.has('a')) x -= 1;
  if (pressed.has('ArrowRight') || pressed.has('d')) x += 1;
  if (pressed.has('ArrowUp') || pressed.has('w')) y -= 1;
  if (pressed.has('ArrowDown') || pressed.has('s')) y += 1;
  if (x || y) {
    cancelCircuit();
    destination = null;
    return view.worldDirection(x, y);
  }
  if(circuit){
    const next=circuitStop(state,circuit);
    if(next.end){
      cancelCircuit();toast(next.end);return;
    }
    if(destination?.stationId!==next.stationId){
      destination=next;
      element('cancel-route').textContent=stationNames[next.stationId]+' · Cancel route';
    }
  }
  if (!settings.tapToMove) destination = null;
  if (!destination || destination.arrived) return;
  const player = state.player;
  const { point } = destination;
  const gap = distance(player, point);
  if (gap < .13) {
    destination.arrived = true;
    return;
  }
  return { x: (point.x-player.x)/gap, z: (point.z-player.z)/gap };
}

function blockedTray(active, held) {
  const waiting = active.find(station => inputsFor(station).some(item => held.includes(item)));
  if (waiting?.dispatch && waiting.stock) {
    const seconds = Math.max(1, Math.ceil(waiting.cycleAt-state.elapsed));
    return [waiting.label+' is full','Keep your pallet. The truck leaves in '+seconds+' s.'];
  }
  if (waiting?.sells) {
    const label = waiting.label ?? stationNames[waiting.id];
    return [label+' is full','Keep your tray. Wait for shoppers or check another display.','flow'];
  }
  if (waiting) {
    const label = waiting.label ?? stationNames[waiting.id];
    return [label+' has no room','Keep your tray. Make room or let the current batch run.','flow'];
  }
  return ['No station can use this tray','Take it to the bin to make room for the next load.'];
}

function nextInstruction() {
  if (stressed) return ['Stress test running',shop.dispatch ? '30 figures, 40 boxes and repeated truck departures' : '30 shoppers and a stack of 40 items'];
  const { player,stations,paid }=state;
  const pad=order(paid,state);
  const active=Object.values(stations).filter(station=>activeStation(state,station));
  const request=stationRequest(state,active,stationNames);
  if(request)return request;
  if (!player.count&&pad && state.wallet+state.padSpend+.001>=pad.cost) return paid+1===shop.cashierPad
    ? [pad.title,'Future payments go straight to Cash.','pad']
    : ['Build '+pad.title.toLowerCase(),'Stand on the mint pad while it fills.','pad'];
  if (state.service.active && !player.count && !state.tills.some(Boolean)) {
    const brief=current(state);
    const goal=brief?.goals.find(([key,n])=>(state.service.counts[key] ?? 0)<n);
    if (goal) return [brief.title+' · '+(state.service.counts[goal[0]] ?? 0)+' / '+goal[1],goal[2],'visitors'];
    if (brief) return ['Claim your stamp','Open Visitors to collect '+brief.guest+'’s note.','visitors'];
  }
  if (shop.id!=='bakery') {
    if (player.item) {
      const held=[player.item,player.pouch?.item].filter(Boolean);
      const target=delivery(state,active,held);
      if (target?.dispatch) return ['Load the truck','The dock pays when the loaded truck leaves.',target];
      if (target) return ['Take '+goods[held.find(item=>freeSpace(target,item)>0)]+' to '+target.label.toLowerCase(),
        target.outputs?.includes('burger') ? 'One cooked patty and one bun make a burger.' :
        target.recipe==='pallet' ? 'Three sorted boxes of one colour fill a pallet.' :
        target.sells ? 'Stock the counter so customers can order.' : 'Stand beside the station to unload.',target];
      const locked=lockedCounter(state,player.item);
      if(locked)return [locked.label+' · build '+locked.pad,'Set aside this batch until the counter opens.','store-batch'];
      return blockedTray(active,held);
    }
    if (state.tills[0] || state.tills[1]) return ['Collect your cash',shop.dispatch
      ? 'Pick up the cash at the dispatch desk.' : 'Pick up the cash at the register.','cash'];
    const dispatch=active.find(station=>station.dispatch && station.stock);
    if (dispatch) return ['Truck loading','Dispatch in '+Math.max(0,Math.ceil(dispatch.cycleAt-state.elapsed))+' seconds.'];
    const next=active.find(station=>station.ready.length&&!lockedCounter(state,station.ready[0]));
    if (next) return ['Pick up '+goods[next.ready[0]],next.label+' has finished a batch.',next];
    const held=active.find(t=>t.ready.length&&lockedCounter(state,t.ready[0]));
    if(held){
      const counter=lockedCounter(state,held.ready[0]);
      return [counter.label+' · build '+counter.pad,'Batch safe on rack. Sell popcorn to fund the next build.',stations.corn];
    }
    return shop.dispatch ? ['Pick up freight','Take a box from the inbound bay to the sorting table.',stations.inbound] :
      ['Start with popcorn','Pick up corn, fill the popper and stock the counter.',stations.corn];
  }
  if (player.item) {
    const target=delivery(state,active,[player.item]);
    if (target) {
      const instructions={
        flour:['Take flour to the mixer','The mixer turns flour into dough.'],
        dough:target.recipe==='pastry'
          ? ['Take dough to the pastry bench','Add butter to make unbaked croissants.']
          : ['Take dough to an oven','The oven bakes dough into bread.'],
        bread:['Stock a bread shelf','Shoppers pay for loaves at the counter.'],
        butter:['Take butter to the pastry bench','The bench needs one butter and one dough per batch.'],
        pastry:['Bake the croissants','Pick up the finished croissants and stock the pastry shelf.'],
        croissant:['Stock the pastry shelf','Shoppers can now order croissants.'],
        eggs:['Take cake kits to the cake mixer','Mix each kit into batter.'],
        batter:['Bake the batter','Pick up the plain cakes from the oven.'],
        cake_plain:['Take cakes to the decorating bench','Finish them before stocking the cake case.'],
        cake:['Stock the cake case','The Bakery’s highest-value orders are ready to sell.'],
      };
      return [...(instructions[player.item] ?? ['Take '+goods[player.item]+' to the station','Walk beside the station to unload.']),target];
    }
    const locked=lockedCounter(state,player.item);
    if(locked)return [stationNames[locked.id]+' · build '+locked.pad,'Save these '+goods[player.item]+' until the display opens.','store-batch'];
    return blockedTray(active,[player.item]);
  }
  if (state.tills[0]) return ['Collect your cash',settings.tapToMove
    ? 'Tap Collect by the register.' : 'Walk over the notes near the register.','cash'];
  if (!state.sold && state.breadLesson?.includes('stock')) return [
    'Watch the first sale','A shopper takes bread to the register to pay.',
  ];
  const output=active.find(station=>station.ready.length);
  if (output) return ['Pick up '+goods[output.ready[0]],'Finished items are waiting at a station.',output];
  if (paid>=7) return ['Keep the shelves stocked','Your crew can move ingredients. Deliver finished orders or build the next pad.','flow'];
  if (!player.count && state.firstPickup==null && !state.paid && !state.sold) return [
    settings.tapToMove ? 'Tap Flour' : 'Move to the flour crate',
    settings.tapToMove ? 'You can also drag on the floor to move.' : 'Drag on the floor or use the arrow keys.',stations.flour,
  ];
  return ['Pick up more flour','Keep the mixer working while shoppers browse.',stations.flour];
}

function replaceText(id,value) {
  const node=element(id);
  if (node.textContent!==value) node.textContent=value;
}

function waitingLabel(station) {
  if (station.recipe==='pallet') {
    const [item,n]=Object.entries(station.inputs).sort((a,b)=>b[1]-a[1])[0];
    return ' · '+n+'/3 '+goods[item].replace('sorted ','').replace(' boxes','');
  }
  const missing=inputsFor(station).find(item=>!station.inputs[item]);
  return missing ? ' · Needs '+goods[missing] : ' · Waiting';
}

function hud(now=performance.now()/1000) {
  replaceText('cash',currency(state.wallet));
  const boost=state.boost,button=element('daily-open');
  button.classList.toggle('boost-active',!!boost);
  if(boost&&state.tick%3===0)button.style.setProperty('--remaining',Math.round(360*boost.left/items[boost.id].ticks)+'deg');
  replaceText('daily-title',boostLabel(state) || 'Daily order');
  replaceText('stack',trayCount(state.player)+' / '+capacity(state));
  const load=[state.player,state.player.pouch].filter(slot=>slot?.count)
    .map(slot=>goods[slot.item]+' ×'+slot.count).join(' · ');
  if (element('stack').getAttribute('title')!==load) element('stack').setAttribute('title',load);
  replaceText('tray-load',load);
  element('tray-load').hidden=!load;
  if (element('progress').value!==state.paid) element('progress').value=state.paid;
  replaceText('progress-label',state.paid+' / '+shop.pads.length+' built');
  element('desk-open').hidden=state.paid<2||state.firstShift==='active';
  replaceText('desk-open',state.kitchen.job?(state.kitchen.job.left?'Prep':state.kitchen.arrival?Math.ceil(state.kitchen.arrival/30)+'s':'Serve'):'Desk');
  element('upgrades-open').hidden=state.paid<shop.upgradePad;
  if(state.paid>=shop.upgradePad){
    const affordable=Object.keys(upgradeOptions).some(id=>state.upgrades[id]<upgradeOptions[id].max&&
      (id!=='magnet'||state.paid<shop.cashierPad)&&(!id.startsWith('helper')||state.paid>=crewUnlock(shop))&&state.wallet>=upgradeCost(state,id));
    labels.desk.classList.toggle('can-upgrade',affordable);
  }
  const task=firstShiftStep();
  if(used&&settings.music&&!sheet.open&&!document.hidden&&state.elapsed<state.rushUntil){
    const tick=Math.floor(state.tick/15);
    if(tick!==beat){beat=tick;accent(tick%2?330:155,65,.09,.045);}
  }
  const contract=state.kitchen.challenge;
  if(contract)replaceText('daily-title',contract.practice?'Practice':'Order '+Math.ceil(contract.seconds-contract.spent/30)+'s');
  const checked=now<taskCheckUntil;
  const [title,detail]=guidePage(task);
  replaceText('instruction',checked ? '✓ Done · '+checkedTask : title);
  element('instruction').classList.toggle('task-done',checked);
  replaceText('detail',detail);
  element('tutorial-skip').hidden=!task;
  labelRects.length=0;
  updateCards();
  const issue=state.kitchen.alerts&&state.kitchen.warning;
  if(issue?.id&&!pinned&&state.tick%300===0&&!task)pinned={id:issue.id,end:state.tick+75,hint:issue.name};
  const pin=element('station-pin');
  pin.hidden=true;
  if(tracking&&state.tick<tracking.end){
    layoutLabel(pin,tracking.point,1.85,'▼ '+tracking.text);
  }else if(pinned && state.tick<pinned.end && state.stations[pinned.id]) {
    const t=state.stations[pinned.id];
    layoutLabel(pin,t,1.95,pinned.hint||'▼ '+(t.label??stationNames[t.id]??t.id));
  } else pinned=null;
  binElement.hidden=!state.player.count;
  if (state.player.count) layoutLabel(binElement,shop.bin,shop.id==='bakery' ? -.65 : .8,'Bin',shop.bin);
  const arcade=shop.decor.find(spec=>spec.id==='arcade_cabinet');
  arcadeElement.hidden=!arcade || state.paid<arcade.pad;
  const pad=order(state.paid,state);
  padElement.hidden=!pad;
  if (pad) {
    const amount=pad.cost-state.padSpend;
    padElement.classList.toggle('ready',state.wallet+.001>=amount);
    const title=pad.title+' · '+currency(Math.ceil(amount-1e-6));
    const body=view.screen(state.player,.65);
    const index=labelRects.length;
    labelRects.push({left:body.x-10,right:body.x+10,top:body.y-12,bottom:body.y+12});
    layoutLabel(padElement,pad,.35,title);
    labelRects.splice(index,1);
    if (padElement.hidden) layoutLabel(padElement,pad,.35,title);
  }
  if (!arcadeElement.hidden) layoutLabel(arcadeElement,arcade,1.30,'More Games');
  const lane=state.tills[0] ? 0 : 1;
  cashElement.hidden=!state.tills[lane];
  if (state.tills[lane]) layoutLabel(cashElement,lane ? shop.cash2 : shop.cash,.52,'Collect '+currency(state.tills[lane]));
  toasterLabel.hidden=shop.id!=='bakery' || state.paid<2 || state.firstShift==='active';
  if (!toasterLabel.hidden) {
    const {queue,left,stock}=state.toaster;
    layoutLabel(toasterLabel,toastStand,1.38,'Toast '+stock+'/4'+(queue ? ' · '+Math.ceil(left/30)+'s' : ''));
  }
  const targetId=destination?.stationId&&!destination.arrived&&distance(state.player,destination.point)>.84
    ?destination.stationId:guidePages[guideIndex]?.[3]?.id;
  const neededLine=guidePages[0]?.[0]==='next'&&guidePages[0][1].startsWith('Get ')?guidePages[0][1]:'';
  if(neededLine&&seenRequest!==neededLine&&state.kitchen.alerts&&!task){
    speech={text:'I need '+neededLine.slice(4)+'!',until:now+3,help:true};
    guideKey='next';
  }
  seenRequest=neededLine;
  const scan=Math.floor(state.club.clock/15);
  if(scan!==lastScan){
    stationWarnings=alerts(state,Object.values(state.stations).filter(t=>activeStation(state,t)));
    lastScan=scan;
  }
  const cue=element('floor-cue');
  cue.hidden=true;
  if(speech&&(speech.until<now||(speech.help?!neededLine||!state.kitchen.alerts:!canTalk(now))))speech=null;
  if(speech?.help&&!pointer)layoutLabel(cue,state.player,2.34,speech.text);
  const stationsToDraw=Object.entries(labels);
  const first=stationsToDraw.findIndex(([id])=>id===targetId);
  if(first>0)stationsToDraw.unshift(...stationsToDraw.splice(first,1));
  for (const [stationId,label] of stationsToDraw) {
    const station=state.stations[stationId];
    label.hidden=!activeStation(state,station) || stationId==='register2';
    if (label.hidden) continue;
    const count=station.stock+'/'+station.capacity;
    const stock=station.dispatch ? ' · '+count+(station.stock ? ' · '+Math.max(0,Math.ceil(station.cycleAt-state.elapsed))+'s' : '') :
      station.sells ? ' · '+count+(station.stock===station.capacity ? ' full' : '') :
      station.ready.length>=outputSlots(state,station) ? ' · Output full' :
      station.ready.length ? ' · '+station.ready.length+'/'+outputSlots(state,station)+' ready' :
      station.baking ? (station.recipe==='oven' ? ' · Baking 1/1' : ' · Working') :
      station.recipe && Object.values(station.inputs).some(count=>count>0) ? waitingLabel(station) :
      station.recipe==='oven' ? ' · 0/1' : '';
    label.classList.toggle('improved',station.level>0);
    const selected=station.id===targetId;
    const alert=state.kitchen.alerts&&stationWarnings.get(station.id);
    label.classList.toggle('suggested',selected||(!hintCleared&&station.id==='flour'));
    label.classList.toggle('attention',!!alert);
    const progress=batchProgress(station,state.elapsed);
    label.classList.toggle('working',progress!==null);
    if(progress!==null&&label.dataset.sample!==String(Math.floor(state.tick/3))){
      label.dataset.sample=String(Math.floor(state.tick/3));
      label.style.setProperty('--done',Math.round(progress*100)+'%');
    }
    if(!task&&!selected&&!alert&&!station.desk&&settings.labels!=='Full'&&
       (settings.labels==='Essential'||distance(state.player,station)>3.6)){label.hidden=true;continue;}
    const name=(station.label ?? stationNames[stationId])+(station.level ? ' L'+station.level : '');
    const height=station.sells ? 1.34 : 1.32;
    const target=approach(station);
    const timer=station.baking?' · '+(selected||distance(state.player,station)<2.6?
      queueInfo(state,station).summary:'◆ '+station.ready.length+' ready'):'';
    const suffix=alert?' · '+alert:timer||stock;
    layoutLabel(label,station,height,(selected?'➜ ':'')+name+suffix,target);
    if ((selected||suffix) && label.hidden) layoutLabel(label,station,height,name,target);
  }
  const playerTag=element('player-tag');
  const remaining=assistStats(state.training).delay-Math.floor(state.idle/30);
  const warning=state.assistEnabled && !state.auto && remaining<=5;
  const point=view.screen(state.player,1.85);
  playerTag.hidden=!state.auto && !warning && (state.tick>=markerUntil || trayCount(state.player)>3 || point.y<safeTop);
  if (!playerTag.hidden) layoutLabel(playerTag,state.player,1.85,state.auto ? state.rest>state.tick ? 'Auto · '+Math.ceil((state.rest-state.tick)/30)+'s' : 'Auto' : warning ? 'Helping in '+remaining+'s · Tap to stop' : 'You ▼');
  if (cue.hidden&&!state.kitchen.quiet && floorCue && now<floorCue.until) {
    const actor=floorCue.worker ? state.helpers.find(person=>person.id===floorCue.worker) :
      state.shoppers.find(person=>person.id===floorCue.shopper);
    if (actor) layoutLabel(cue,actor,1.66,floorCue.text);
  }
  if(speech&&cue.hidden&&!pointer)layoutLabel(cue,state.player,2.34,speech.text);
  const job=state.finish||state.kitchen.job;
  counterElement.hidden=!job&&(state.paid<specialPad && !menuFor(state).length) || state.firstShift==='active';
  if (!counterElement.hidden) layoutLabel(counterElement,counters[shop.id],2.22,job ?
    job.returning ? 'Collect' : !job.left&&state.kitchen.job&&state.kitchen.arrival?'Pickup · '+Math.ceil(state.kitchen.arrival/30)+'s':job.left ? 'Mixing · '+Math.ceil(job.left/30)+'s' : '✓ Serve' :
    state.paid<specialPad ? 'Flavours' : 'Specials');
  const request=state.mabelOrder;
  const requestReady=request?.sold>=mabelRequest.count && !request.claimed;
  const pilot=shop.id==='bakery' && state.paid>=shop.cashierPad && state.firstShift!=='active' && !state.service.active && (!request || requestReady);
  const board=state.firstShift!=='active' && (state.paid>=visitorPad || state.paid>=specialPad);
  requestElement.hidden=!pilot && !board;
  requestElement.action=pilot ? showPilot : showVisitors;
  if (!requestElement.hidden) layoutLabel(requestElement,{x:shop.register.x+1,z:shop.register.z-.25},1.85,
    pilot ? (requestReady ? '✓ Request ready' : 'Mabel’s request') :
      state.service.active && ready(state) ? '✓ Claim stamp' : 'Visitors');
}

function meter(now, delta) {
  if (!stressed || meterDone || now - meterStart < 2500 || !delta || document.hidden) return;
  samples.push(delta);
  const seconds = (now - meterStart - 2500)/1000;
  if (now - lastMeterWrite < 250 && seconds < perfDuration) return;
  lastMeterWrite = now;
  const sorted = [...samples].sort((a,b) => a-b);
  const percentile = p => sorted[Math.max(0, Math.ceil(sorted.length*p)-1)];
  const stats = {
    seconds: Math.min(perfDuration, seconds).toFixed(1),
    samples: sorted.length,
    fps: (1000/(samples.reduce((a,b) => a+b,0)/samples.length)).toFixed(1),
    median: percentile(.5).toFixed(1),
    p95: percentile(.95).toFixed(1),
    stalls: samples.filter(ms => ms > 50).length,
    agents: state.shoppers.length,
    stack: state.player.count,
    dispatches:state.dispatches,
  };
  meterDone = seconds >= perfDuration;
  const label = element('meter');
  label.dataset.complete = String(meterDone);
  label.dataset.stats = JSON.stringify(stats);
  label.textContent = stats.seconds + ' s · ' + stats.fps + ' FPS · ' + stats.median + ' ms median · ' +
    stats.p95 + ' ms p95 · ' + stats.stalls + ' stalls >50 ms';
}

const card=element('crew-card'),ribbon=element('shift-ribbon');
let hold=null;
function dismissCard(yes) {
  const o=state.club.card;
  if(!o)return;
  if((o.preview||o.taste)&&yes)state.club.card=null;
  if(yes && o.delivery)openPanel('deliveries');
  if(o.preview&&yes)openPanel('unlock');
  if(o.taste&&yes)openPanel('flavours');
  if(o.id){
    if(yes&&!acceptEvent(state,o.id)){
      toast('Another task is active. Check Shift events.');hold=null;return;
    }
    const message=yes?'✓ Accepted · '+shiftLabel(state):'Saved for later · Shift events';
    remember(message);toast(message);if(yes)playSound('star_1');
  }
  state.club.card=null;hold=null;card.hidden=true;saveNow(true);
}
card.onpointerdown=e=>{
  if(pointer||hold)return;
  hold={x:e.clientX,y:e.clientY,id:e.pointerId};
  if(!e.target.closest('button'))card.setPointerCapture(e.pointerId);
};
card.onpointerup=e=>{
  if(!hold||hold.id!==e.pointerId)return;
  const x=e.clientX-hold.x,y=e.clientY-hold.y;
  hold=null;
  if(Math.abs(x)>=60 && Math.abs(x)>=2*Math.abs(y))dismissCard(x>0);
};
window.addEventListener('pointerup',()=>hold=null);
card.onpointercancel=()=>hold=null;
element('card-yes').onclick=()=>dismissCard(true);
element('card-no').onclick=()=>dismissCard(false);
ribbon.onclick=()=>{
  if(state.club.vip){openPanel('flavours');return;}
  if(state.club.spill){state.club.spill=0;saveNow(true);}
  else openPanel(state.club.contract?'events':state.club.focus?'report':'events');
};
function updateCards() {
  const c=state.club;
  if(!sheet.open&&!pointer&&!c.vip&&!c.card&&!c.offer&&!c.contract&&!c.party&&!c.spill&&!state.kitchen.challenge&&!state.finish&&!state.kitchen.job&&
      !state.service.active&&state.firstShift!=='active'&&state.rushUntil<=state.elapsed&&state.paid>=shop.cashierPad&&state.sold>0&&
      element('notice').hidden&&c.clock-c.lastCard>=300){
    if(native&&!fullGame&&shop.id==='bakery'&&!settings.seenOffer&&!state.mabelOrder?.sold){
      settings.seenOffer=true;previewVenue='diner';
      c.card={preview:true,text:'Want a look inside my popcorn diner?',end:c.clock+360};
    }else if(shop.id==='diner'&&!settings.tasted&&!state.cards.length&&state.player.item==='popcorn'){
      settings.tasted=true;
      c.card={taste:true,text:'Keep one tub on your tray. Let’s try sea salt!',end:c.clock+360};
    }
    if(c.card){c.lastCard=c.clock;saveNow(true);}
  }
  if(c.card?.preview&&fullGame)c.card=null;
  const o=c.card;
  if(!o)hold=null;
  const text=shiftLabel(state);
  ribbon.hidden=!text;
  if(text) {
    if(ribbon.textContent!==text&&c.contract&&ribbon.dataset.done!==String(c.contract.done)){
      ribbon.dataset.done=String(c.contract.done);
      if(!settings.reduced&&!prefersReduced)ribbon.animate([{backgroundColor:'#ffe28a'},{backgroundColor:'#fffaed'}],{duration:440});
    }
    replaceText('shift-ribbon',text);
    ribbon.style.top=(safeTop-8)+'px';
    labelRects.push({left:0,right:canvas.clientWidth,top:safeTop-9,bottom:safeTop+26});
  }
  card.hidden=!o||!!pointer||!element('notice').hidden;
  if(!card.hidden) {
    if(card.dataset.text!==o.text || card.dataset.shop!==shop.id) {
      card.dataset.text=o.text;card.dataset.shop=shop.id;
      element('card-owner').src=o.preview?asset('webp/owners/pete.webp'):o.role?illustration(o.role+'Talk'):asset('webp/owners/'+shop.portrait+'.webp');
      replaceText('card-line',o.text);
      replaceText('card-no',o.preview||o.taste?'No thanks':'Later');
      replaceText('card-yes',o.preview?'Preview shops':o.taste?'Try it':o.delivery?'View crates':o.id?'Accept':'Got it');
    }
    card.style.bottom=(canvas.clientHeight-safeBottom)+'px';
    labelRects.push({left:0,right:canvas.clientWidth,top:safeBottom-card.offsetHeight,bottom:safeBottom});
  }
}
function frame(now) {
  const delta = previous ? now - previous : 0;
  previous = now;
  if (document.hidden || hiddenAt || counting || sheet.open) {
    accumulator = 0;
    requestAnimationFrame(frame);
    return;
  }
  const events = [];
  const breadProgress=state.breadLesson?.length;
  const wasReady=state.service.active && ready(state);
  const task=firstShiftStep();
  accumulator += Math.min(delta / 1000, .15);
  while (accumulator >= stepSeconds) {
    const move = handleControls();
    const resting=state.breakTicks;
    if (move) hintCleared = true;
    if (stressed && shop.dispatch && query.get('stage')==='finale' && state.tick%150===0) {
      for (const station of Object.values(state.stations)) if (station.dispatch && !station.stock) station.stock=station.capacity;
    }
    if (pointer || pressed.size) interrupt(state);
    if (move) markerUntil=0;
    if((hold || pointer || !element('notice').hidden) && state.club.card)state.club.card.end++;
    events.push(...step(state, move, false, destination));
    if(resting&&!state.breakTicks)toast(state.kitchen.refreshed?'Refreshed · +10% walking for 60s':'Rest cancelled');
    if (state.auto) destination=null;
    accumulator -= stepSeconds;
  }
  const seconds = now / 1000;
  if (task && firstShiftStep()!==task) {
    checkedTask=task.label;
    taskCheckUntil=seconds+(settings.reduced || prefersReduced ? .45 : 1);
    saveNow(true);
  }
  react(events,seconds);
  if (state.service.active && !wasReady && ready(state)) {
    saveNow(true);
    toast('Request complete · Claim your stamp in Visitors');
  }
  if (state.breadLesson?.length!==breadProgress) saveNow();
  if (heardStars!==state.stars) {
    heardStars=state.stars;
    if (heardStars) playSound('star_'+heardStars);
    if (heardStars>=2) {
      saveNow(true);
      toast(heardStars===3 ? 'Three stars · Shop mastered!' : 'Second star · Service challenge complete!');
    }
  }
  if (completionAt && seconds>=completionAt) {
    completionAt=0;
    if (!dev || lastPadReview) openPanel('complete');
  }
  if (!stressed && Date.now()-previousSave>=10_000) {
    daily(state,Date.now());
    saveNow();
  }
  view.update(appearance(), seconds, events);
  hud(seconds);
  meter(now, delta);
  requestAnimationFrame(frame);
}

for (const type of ['pointerdown','keydown']) window.addEventListener(type,()=>interrupt(state),true);
canvas.addEventListener('pointerdown', event => {
  if (pointer || stressed || event.button !== 0) return;
  startAudio();
  canvas.setPointerCapture(event.pointerId);
  pointer = { id: event.pointerId, x: event.offsetX, y: event.offsetY };
  joystick.style.left = pointer.x + 'px';
  joystick.style.top = pointer.y + 'px';
  joystick.hidden = false;
});
canvas.addEventListener('pointermove', event => {
  if (!pointer || event.pointerId !== pointer.id) return;
  const dx = event.offsetX-pointer.x;
  const dy = event.offsetY-pointer.y;
  const scale = Math.max(32, Math.hypot(dx, dy));
  direction = { x: dx/scale, y: dy/scale };
  joystick.firstElementChild.style.transform = 'translate(' + 30*direction.x + 'px, ' + 30*direction.y + 'px)';
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, resetPointer);

const movement = /^(Arrow(Up|Down|Left|Right)|[wasd])$/;
window.addEventListener('keydown', event => {
  if (!movement.test(event.key) || sheet.open || stressed) return;
  event.preventDefault();
  startAudio();
  pressed.add(event.key);
});
window.addEventListener('keyup', event => pressed.delete(event.key));
window.addEventListener('blur', () => { pressed.clear(); resetPointer(); });
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) {
    background();
    if (stressed && !meterDone) { meterStart=performance.now(); samples=[]; }
  } else {
    resumeFromPause();
    if (settings.music && !sheet.open && music) playVoice(music);
  }
});
window.addEventListener('pagehide',background);
window.addEventListener('oven-save',background);
window.addEventListener('oven-resume',resumeFromPause);
window.addEventListener('oven-back',()=>{
  if (counting) return;
  if(sheet.open&&(panelName==='practice'||panelName?.startsWith('tour-')))openPanel('map');
  else if(sheet.open&&panelName==='area')openPanel('projects');
  else if(sheet.open && panelName==='photo')openPanel('decorate');
  else if(sheet.open && ['decorate','events','report','deliveries'].includes(panelName))openPanel('pause');
  else if (sheet.open && ['toaster','crew'].includes(panelName)) openPanel('pause');
  else if (sheet.open && panelName==='assist') openPanel('upgrade');
  else if (sheet.open && panelName==='book') openPanel('pause');
  else if (sheet.open && panelName==='flavours') openPanel('pause');
  else if (sheet.open && panelName==='specials') openPanel('visitors');
  else if (sheet.open && ['recipes','guide','visitors'].includes(panelName)) openPanel('pause');
  else if (sheet.open) sheet.close();
  else openPanel('pause');
});
element('pause').onclick=()=>openPanel('pause');
element('map-open').onclick=()=>openPanel('map');
element('daily-open').onclick=()=>openPanel(state.kitchen.challenge?'commissions':'daily');
element('tutorial-skip').onclick=()=>{
  state.firstShift='skipped';
  taskCheckUntil=0;
  saveNow(true);
  hud();
};
element('desk-open').onclick=()=>openPanel(state.kitchen.job?'tickets':'desk');
element('upgrades-open').onclick=()=>openPanel('upgrade');
element('sheet-close').onclick=()=>sheet.close();

sheet.addEventListener('cancel',event=>{
  if(['area','tickets','commissions','flow','projects','roster','desk'].includes(panelName)){
    event.preventDefault();openPanel(panelName==='area'?'projects':panelName==='desk'?'pause':'desk');return;
  }
  if (!['recipes','guide','visitors','specials'].includes(panelName)) return;
  event.preventDefault();
  openPanel(panelName==='specials' ? 'visitors' : 'pause');
});

sheet.addEventListener('close',()=>{
  stopCounter();
  document.body.classList.remove('photo');
  accumulator=0;
  setMusic(shop.id);
  if (music && settings.music) playVoice(music);
  if (stressed && !meterDone) { meterStart=performance.now(); samples=[]; }
  if (panelName==='map') startAudio();
  panelName=null;
});

function stageReview(name) {
  const ready={ shop:12,upgrades:9,settings:10,wardrobe:19,complete:19,offline:13,daily:6,
    'daily-result':10,unlock:19,parent:19 };
  state.paid=ready[name] ?? 0;
  state.wallet=780;
  if (state.paid>=12) state.nextRush=state.elapsed+25;
  if (state.paid>=6) state.stations.pastryShelf.stock=7;
  if (state.paid>=12) state.stations.cakeShelf.stock=5;
  state.stations.shelf.stock=7;
  state.order=null;
  daily(state,Date.now());
  if (name==='complete') state.stars=3;
  if (name==='offline') away=325;
  if (name==='daily-result') {
    state.order.progress=state.order.count;
    claimDaily(state,Date.now());
  }
}
function progress(id) {
  if (savedShift && id===savedShift.shopId) return savedShift;
  return !savedShift && id===state.shopId ? state : saved?.otherShops?.[id];
}

function watchSpending(){
  observeSpend(state,(amount,category,label)=>{
    if(category==='Construction'){
      padTitle=shop.pads[state.paid]?.title||'Construction';
      padDebit+=amount;paidAt=state.tick;
    }
    else receiptLine(amount,label);
  });
}
function setupScene() {
  cancelCircuit();tracking=null;padDebit=0;wasRush=false;
  watchSpending();
  guideKey='next';
  speech=null;lastScan=-1;seenRequest='';talkAfter=state.club.clock+2700;
  guideTouch=null;
  setFolded(false);
  pinned=null;
  markerUntil=settings.marker==='Off' ? 0 : state.tick+60;
  destination=null;
  clearTimeout(toast.timer);
  element('notice').hidden=true;
  greetedCritic=false;
  shop=shopFor(state);
  for (const label of Object.values(labels)) label.remove();
  visitorPad=briefs[shop.id][0].pad;
  specialPad=specials[shop.id][0].pad;
  labels=Object.fromEntries(shop.stations.map(station=>[
    station.id,addLabel(station.label ?? stationNames[station.id], false, station.id),
  ]));
  labels.desk.classList.add('desk-plaque');
  labels.desk.action=()=>openPanel('upgrade');
  view?.dispose();
  view=new BakeryView(canvas,manifest,models,{manager,shop});
  document.querySelector('h1').textContent=shop.title;
  document.body.dataset.shop=shop.id;
  canvas.setAttribute('aria-label',shop.title+' floor');
  element('progress').max=shop.pads.length;
  element('progress').setAttribute('aria-label',shop.title+' improvements');
  element('owner').querySelector('span').textContent=shop.owner ?? 'Mabel Crumb';
  element('owner').querySelector('img').src=asset(shop.id==='bakery' ? 'webp/owners/mabel.webp' : manifest.portraits[shop.portrait] ?? 'webp/owners/mabel.webp');
  announcedCashier=state.paid>=shop.cashierPad;
  showedCrewCredit=false;
  showedDriveThruMeal=false;
  heardStars=state.stars;
  completionAt=0;
  taskCheckUntil=0;
  credit.hidden=true;
  creditUntil=0;
  floorCue=null;
  hintCleared=state.firstPickup!=null || state.sold>0 || state.paid>0;
  reflectSettings();
}

async function loadShopModels(current) {
  const venue=shopFor(current);
  const ids=Object.entries(manifest.models).filter(([id,entry])=>{
    if ((entry.milestone ?? 1)<=2 || entry.milestone===4) return true;
    if (venue.id==='bakery') return false;
    const depot=/^(?:depot_|driver_|item_(?:box_|pallet_|wrapped_)|inbound_bay|sort_table|pallet_station|wrap_machine|forklift|dock_bay|dispatch_board)/.test(id);
    return venue.id==='depot' ? depot : !depot;
  });
  await Promise.all(ids.map(([id,entry])=>{
    if (!modelLoads.has(id)) modelLoads.set(id,loadModel(entry).then(model=>{ models[id]=model; }).catch(error=>{
      modelLoads.delete(id);
      throw error;
    }));
    return modelLoads.get(id);
  }));
}

function appearance() {
  view.showRing=settings.marker==='Always' || state.tick<markerUntil;
  if (!native || fullGame || state.outfit?.hand!=='golden_tray') return state;
  return {...state,outfit:{...state.outfit,hand:null}};
}

function drawShop() {
  setupScene();
  view.update(appearance(),performance.now()/1000,[]);
  hud();
}

function endPreview() {
  if (!savedShift) return;
  state=savedShift;
  savedShift=null;
  drawShop();
  sheet.close();
}

function stageFinished() {
  state.paid=shopFor(state).pads.length;
  state.wallet=500;
  state.stars=2;
  if (state.shopId==='bakery') state.firstShift='complete';
  for (const station of Object.values(state.stations)) {
    if (station.sells) station.stock=station.capacity-3;
    if (station.dispatch) station.stock=3;
  }
}

async function previewShop(id) {
  if (!reviewShops || selecting) return;
  selecting=true;
  try {
    await loadShopModels({shopId:id});
    savedShift ??=state;
    state=createGame(12,false,id);
    stageFinished();
    // Temporary review shifts can demonstrate a special without touching campaign saves.
    if (id==='depot') state.service.bins.shipment={sorted_bakery:3};
    Object.assign(state.player,{item:{bakery:'batter',diner:'fries',depot:'sorted_popcorn'}[id],count:id==='depot' ? 3 : 1,x:0,z:0});
    daily(state,Date.now());
    drawShop();
    sheet.close();
  } catch (error) {
    console.error(error);
    toast('Could not open this shop. Try again.');
  } finally { selecting=false; }
}

function allowedSave(source) {
  if (!source || routesFor(source.game.shopId ?? 'bakery')) return source;
  const otherShops={...source.otherShops,[source.game.shopId]:source.game};
  const game=otherShops.bakery ?? snapshot(createGame(),defaults,null,source.savedAt).game;
  delete otherShops.bakery;
  return {...source,game,otherShops,savedAt:Date.now()};
}

window.addEventListener('oven-access',()=>{
  if (!native) return;
  fullGame=globalThis.OVEN_ACCESS===true;
  if (!view || counting) return;
  if (!routesFor(state.shopId)) {
    saved=allowedSave(snapshot(state,settings,saved));
    state=hydrate(saved).state;
    destination=null;
    away=0;
    setMusic('bakery');
    drawShop();
    saveNow(true);
    openPanel('map');
    toast('Full Game access has changed. Your other shops are saved.');
  } else if (sheet.open && panelName) {
    // Native restore can finish while the Full Game preview is still underneath.
    openPanel(fullGame && panelName==='unlock' ? 'map' : panelName);
  }
});

window.addEventListener('oven-map',()=>{if(fullGame&&view&&!counting)openPanel('map');});
async function selectShop(id) {
  if (selecting || !Object.hasOwn(shops,id)) return;
  if (!routesFor(id)) {
    if (native) {previewVenue=id;openPanel('unlock');}
    return;
  }
  if (savedShift) return previewShop(id);
  if (id!==shop.id) {
    selecting=true;
    try { await loadShopModels({shopId:id}); }
    catch (error) { console.error(error); toast('Could not open this shop. Try again.'); return; }
    finally { selecting=false; }
    if (!routesFor(id)) return;
    destination=null;
    const previous=snapshot(state,settings,saved);
    const otherShops={...previous.otherShops,[state.shopId]:previous.game};
    const game=otherShops[id];
    delete otherShops[id];
    state=game ? hydrate({...previous,game,savedAt:Date.now()}).state : createGame(12,false,id);
    saved={...previous,otherShops};
    daily(state,Date.now());
    drawShop();
    saveNow(true);
  }
  sheet.close();
}

const masthead=document.querySelector('.masthead');
const footer=document.querySelector('.tray');
// Resolve the displayed instruction and its destination together. Never infer an
// action from translated copy or walk automatically onto a spending or bin pad.
let guideKey='next',guideTouch=null,guidePages=[],guideIndex=0;
const guide=element('guide-action');
function guidePage(task){
  let primary=nextInstruction();
  if(task && task.id!=='flour' && !state.player.count){
    const t=Object.values(state.stations).find(t=>activeStation(state,t)&&
      ((task.recipe&&t.recipe===task.recipe)||(task.sells&&task.sells===t.sells)));
    primary=[task.label,task.detail,task.id==='cash'?'cash':t];
  }
  if(!task&&state.club.tracked){
    const marked=recipeStep(state,state.club.tracked,stationNames);
    if(marked&&(!state.player.count||marked[0].startsWith('Deliver ')))primary=marked;
  }
  if(circuit)primary=['Two ovens · '+stationNames[circuit.phase],'Move to stop the route and keep your tray.',state.stations[circuit.phase]];
  const pages=[['next',...primary]];
  if(!task&&state.finish)pages.push(['flavour',state.finish.returning?'Collect ingredient':state.finish.left?'Flavour in prep':'Serve flavour order','Tap for your counter order.','flavours']);
  const {kitchen:k,order:d}=state;
  if(!task&&!stressed){
    if(shop.id==='bakery'&&state.paid===5)
      pages.push(['pastry','Find the pastry bench','Back wall by Butter. Add butter and dough, then bake. Shelf at build 6.',state.stations.pastry]);
    if(k.job)pages.push(['ticket',k.job.left?'Order in prep':'Check handoff','Review your signature order.','tickets']);
    if(k.challenge)pages.push(['commission',k.challenge.title,'See progress and remaining items.','commissions']);
    if(state.service.active&&primary[2]!=='visitors')pages.push(['visitor','Visitor request','Check the next step or collect a stamp.','visitors']);
    if(state.tills.some(Boolean)&&primary[2]!=='cash')pages.push(['collect','Collect your cash','Pick up the notes at the register.','cash']);
    if(d&&!d.claimed)pages.push(['daily',d.progress>=d.count?'Claim daily reward':'Daily order',
      (goods[d.item]||d.item)+' · '+d.progress+'/'+d.count+' · '+currency(d.reward),'daily']);
    if(state.club.offer)pages.push(['offer','Shift invitation','Review the offer before deciding.','events']);
  }
  guidePages=pages;
  guideIndex=Math.max(0,pages.findIndex(p=>p[0]===guideKey));
  const [key,title,detail,target]=pages[guideIndex];
  guideKey=key;
  const verb=target==='store-batch'?'Set aside':target==='pad'?'Show build':target==='cash'||target?.id?
    (settings.tapToMove?'Tap to walk':'Locate'):target?'Open':'Tip';
  replaceText('guide-mode',verb+(pages.length>1?'   ‹ '+(guideIndex+1)+' / '+pages.length+' ›':''));
  return [title,detail];
}
function browseGuide(step){
  const page=guidePages[guideIndex+step];
  const reduced=settings.reduced||prefersReduced;
  if(page)guideKey=page[0];
  else if(reduced)toast(guidePages.length===1?'Only one task':'End of tasks');
  if(!reduced)guide.animate([{transform:'translateX('+(-step*(page?14:6))+'px)'},{transform:'translateX(0)'}],{duration:175});
  guidePage(firstShiftStep());
}
function setFolded(value){
  footer.classList.toggle('folded',value);
  element('guide-toggle').setAttribute('aria-expanded',String(!value));
  replaceText('guide-toggle-text',value?'Show ▴':'Hide ▾');
}
element('tray-open').onclick=()=>openPanel('tray');
element('cancel-route').onclick=cancelCircuit;
element('guide-toggle').onclick=()=>setFolded(!footer.classList.contains('folded'));
function followGuide(){
  cancelCircuit();
  if(stressed||sheet.open||!guidePages.length)return;
  const [,title,detail,target]=guidePages[guideIndex];
  if(!target){toast(detail);return;}
  if(target==='store-batch'){
    const p=state.player,k=state.kitchen;
    if(!lockedCounter(state,p.item))return;
    if((k.returns[p.item]||0)+p.count>20){toast('Holding area full');return;}
    k.returns[p.item]=(k.returns[p.item]||0)+p.count;
    p.item=p.pouch?.item??null;p.count=p.pouch?.count??0;p.pouch=null;
    destination=null;saveNow(true);toast('Held until the display opens');
  }else if(target==='pad'){
    padElement.animate([{outline:'3px solid #19705a'},{outline:'3px solid transparent'}],{duration:settings.reduced||prefersReduced?0:900});
    toast('Tap the mint pad to spend cash.');
  }else if(target==='cash'||target.id){
    const point=target==='cash'?(state.tills[0]?shop.cash:shop.cash2):approach(target);
    if(target.id&&!settings.tapToMove)pinned={id:target.id,end:state.tick+120};
    if(settings.tapToMove&&point)destination={point,stationId:target.id,arrived:false};
    else toast(target.label||stationNames[target.id]||title);
    guideKey='next';
  }else openPanel(target);
}
footer.onpointerdown=e=>{
  if(pointer||guideTouch||e.button!==0||e.target.closest('#tutorial-skip,#guide-toggle,#tray-open,#cancel-route'))return;
  guideTouch={id:e.pointerId,x:e.clientX,y:e.clientY,key:guideKey,title:guidePages[guideIndex]?.[1]};
  footer.setPointerCapture(e.pointerId);
};
footer.onpointerup=e=>{
  const start=guideTouch;
  if(!start||start.id!==e.pointerId)return;
  guideTouch=null;
  if(footer.classList.contains('folded')){setFolded(false);return;}
  const dx=e.clientX-start.x,dy=e.clientY-start.y;
  if(Math.abs(dx)>=40&&Math.abs(dx)>1.5*Math.abs(dy))browseGuide(dx<0?1:-1);
  else if(Math.hypot(dx,dy)<13&&start.key===guideKey&&start.title===guidePages[guideIndex]?.[1])followGuide();
};
footer.onlostpointercapture=footer.onpointercancel=()=>guideTouch=null;
guide.onclick=e=>{if(e.detail===0)followGuide();};
guide.onkeydown=e=>{
  if(['ArrowRight','ArrowLeft'].includes(e.key)){
    e.preventDefault();e.stopPropagation();browseGuide(e.key==='ArrowRight'?1:-1);
  }
};

element('shop-summary').onkeydown=e=>{
  if(e.key==='Enter'||e.key===' '){e.preventDefault();openPanel('snapshot');}
};
element('shop-summary').onclick=()=>openPanel('snapshot');
const chromeObserver=new ResizeObserver(()=>{
  safeTop=Math.ceil(masthead.getBoundingClientRect().bottom+8);
  safeBottom=Math.floor(footer.getBoundingClientRect().top-8);
  for(const id of ['notice','cancel-route'])element(id).style.bottom=(innerHeight-safeBottom)+'px';
});
chromeObserver.observe(masthead);
chromeObserver.observe(footer);

try {
  const response = await fetch(asset('manifest.json'));
  if (!response.ok) throw new Error('Manifest unavailable');
  manifest = await response.json();
  if (!dev) {
    const mirror=read(storageKey);
    const nativeSave=native ? decode(globalThis.OVEN_SAVED) : null;
    saved=nativeSave && nativeSave.revision>=(mirror?.revision ?? 0) ? nativeSave : mirror;
    if (!saved && reviewShops) saved=read();
    saved=allowedSave(saved);
    const restored=await countSales(saved);
    state=restored.state; settings=restored.settings; away=restored.away; receipt=restored.receipt;
  } else if (playableReview && state.shopId==='bakery' && !lastPadReview) stageReview(review);
  if (lastPadReview) {
    const pads=shopFor(state).pads;
    state.paid=pads.length-1;
    state.wallet=pads.at(-1).cost;
  }
  if (reviewShops && query.get('stage')==='finale' && dev) {
    stageFinished();
  }
  if (native && state.shopId!=='bakery') await loadShopModels({shopId:'bakery'});
  await loadShopModels(state);
  if (!routesFor(state.shopId)) {
    saved=allowedSave(saved);
    const restored=hydrate(saved);
    state=restored.state; away=restored.away; receipt=restored.receipt;
  }
  devicePreferences(true);
  setupScene();
  if (!dev) saveNow(true);
  daily(state,Date.now());
  reflectSettings();
  view.update(appearance(),0,[]);
  hud();
  if (stressed) {
    element('meter').hidden = false;
    element('meter').textContent = 'Warming up the stress test…';
    meterStart = performance.now();
  }
  if (playableReview && state.shopId==='bakery' && review!=='shop' && !lastPadReview) {
    const panels={upgrades:'upgrade','daily-result':'daily'};
    openPanel(panels[review] ?? review);
  } else if (!dev && (away || receipt?.seconds>=60)) openPanel('offline');
  else if (!dev && state.tick===0 && !state.paid && !state.player.count) openPanel('map');
  bridge('ready',undefined,'webgl');
  requestAnimationFrame(frame);
} catch (error) {
  console.error(error);
  element('instruction').textContent = 'The shop could not open';
  element('detail').textContent = 'Reload, or try a browser with WebGL enabled.';
}
