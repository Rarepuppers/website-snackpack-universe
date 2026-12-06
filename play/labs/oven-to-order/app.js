import { approach, bakery, goods } from './data/shops.js';
import { activeStation, buyUpgrade, capacity, createGame, distance, freeSpace, inputsFor, order, step, stepSeconds } from './engine.js';
import { BakeryView, loadModel } from './render3d.js';
import { createBot } from './dev/bot.js';
import { asset } from './resources.js';
import { claimDaily, daily, decode, defaults, hydrate, read, saveKey, snapshot, write } from './save.js';
import { price as currency, showPanel } from './panels.js';

const element = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const perfDuration = Math.min(60, Math.max(5, Number(query.get('perf')) || 20));
const stressed=query.has('perf') && !globalThis.OVEN_NATIVE;
const review=query.get('review');
const playableReview=Boolean(review) && !globalThis.OVEN_NATIVE;
const botMode = ['focused', 'casual'].includes(query.get('bot')) && query.get('bot');
const manager = ['char_manager_alt1', 'char_manager_alt2'].includes(query.get('manager')) ? query.get('manager') : 'char_manager';
const canvas = element('scene');
const sheet = element('pause-sheet');
const padElement = addLabel('Build', true);
const cashElement = addLabel('Collect cash');
const binElement = addLabel('Empty tray');
const joystick = element('joystick');

const stationNames={
  flour:'Flour',mixer:'Mixer',oven:'Oven',shelf:'Bread shelf',shelf2:'Bread shelf 2',oven2:'Oven 2',oven3:'Oven 3',
  desk:'Upgrade desk',butter:'Butter',pastry:'Pastry bench',pastryShelf:'Pastry shelf',eggs:'Cake kits',cakeMix:'Cake mixer',
  decorator:'Decorating bench',cakeShelf:'Cake case',register2:'Register 2',mixer2:'Mixer 2',
};
const labels = Object.fromEntries(bakery.stations.map(station => [
  station.id, addLabel(stationNames[station.id]),
]));

let state = createGame(12, stressed);
let view;
let manifest;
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
let away=0;
let panelName=null;
let previousSave=0;
let persistedTick=-1;
let hiddenAt=0;
let announcedCashier=false;
let audioAcknowledged=false;
const native=Boolean(globalThis.OVEN_NATIVE);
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
const sounds = new Map();
const pressed = new Set();


function addLabel(label, pad = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'station-label' + (pad ? ' build' : '');
  button.hidden = true;
  button.textContent = label;
  button.addEventListener('click', () => {
    if (stressed) return;
    startAudio();
    if (button.action) { button.action(); return; }
    if (settings.tapToMove && button.point) destination=button.point;
  });
  element('world-labels').append(button);
  return button;
}

function layoutLabel(button,point,y,text,target=point) {
  const screen=view.screen(point,y);
  const safeTop=canvas.clientHeight<650 ? 121 : 150;
  const safeBottom=canvas.clientHeight-76;
  button.hidden=screen.x<1 || screen.x>canvas.clientWidth-1 || screen.y<safeTop-18 || screen.y>safeBottom+12;
  if (button.hidden) return;
  const half=Math.max(40,text.length*(settings.bigText ? 7.15 : 6.45)+15)/2;
  const x=Math.max(half+4,Math.min(canvas.clientWidth-half-4,screen.x));
  const start=Math.max(safeTop,Math.min(safeBottom,screen.y));
  const offset=[0,-24,24,-46,46].find(delta=>{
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

function startAudio() {
  if (!manifest || used) return;
  used=true;
  music=new Audio(audioSource('music_bakery_sketch'));
  music.loop=true; music.volume=.19;
  if (settings.music && !sheet.open) playVoice(music);
  mix=new Audio(audioSource('mixer_loop'));
  mix.loop=true; mix.volume=.065;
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
  if (dev || !view || (!force && state.tick===persistedTick)) return;
  const other=read();
  if (other && saved && other.revision>saved.revision) {
    const fresh=hydrate(other);
    state=fresh.state; settings=fresh.settings; saved=other;
    reflectSettings();
    persistedTick=state.tick;
    return;
  }
  const next=snapshot(state,settings,saved);
  write(next);
  if (native) bridge('save',next);
  saved=next;
  previousSave=Date.now();
  persistedTick=state.tick;
}

function reflectSettings() {
  if (view) view.reduced=settings.reduced || prefersReduced;
  document.body.dataset.hand=settings.handed;
  document.body.classList.toggle('big-text',settings.bigText);
  if (!settings.music) music?.pause();
  else if (music && !sheet.open && !document.hidden) playVoice(music);
  if (!settings.sounds) {
    mix?.pause();
    for (const sound of sounds.values()) sound.pause();
  }
}

function openPanel(name) {
  panelName=name;
  if (name==='daily') daily(state,Date.now());
  pressed.clear(); resetPointer(); music?.pause(); mix?.pause();
  if (!sheet.open) sheet.showModal();
  showPanel(name,{
    state,settings,away,review:playableReview,open:openPanel,close:()=>sheet.close(),
    change:(key,value)=>{ settings[key]=value; reflectSettings(); saveNow(true); openPanel('settings'); },
    claim:()=>{ if (claimDaily(state,Date.now())) saveNow(true); openPanel('daily'); },
    upgrade:id=>{ if (buyUpgrade(state,id)) saveNow(true); openPanel('upgrade'); },
    reset:()=>{ state=createGame(); daily(state,Date.now()); saveNow(true); sheet.close(); },
  });
  element('sheet-close').focus({preventScroll:true});
}

function resumeFromPause() {
  if (!view || !hiddenAt || dev) return;
  hiddenAt=0;
  const restored=hydrate(saved);
  state=restored.state; settings=restored.settings; away=restored.away;
  reflectSettings();
  saveNow(true);
  if (away) openPanel('offline');
}

function background() {
  if (hiddenAt || !view) return;
  if (dev) { music?.pause(); mix?.pause(); previous=0; return; }
  saveNow(true);
  hiddenAt=Date.now();
  music?.pause(); mix?.pause(); previous=0;
}

function toast(text) {
  element('notice').textContent=text;
  element('notice').hidden=false;
  clearTimeout(toast.timer);
  toast.timer=setTimeout(()=>{ element('notice').hidden=true; },5000);
}

function react(events, t) {
  for (const event of events) {
    soundIndex = (soundIndex + 1) % 12;
    const variant = soundIndex % 3 + 1;
    if (event.kind === 'pickup' || event.kind === 'drop') {
      playSound((event.kind === 'pickup' ? 'pop_' : 'drop_') + variant, 1 + Math.min(event.count ?? 0, 16)*.03);
      if (settings.haptics && used && event.kind==='pickup' && event.count%2===0) {
        if (native) bridge('haptic');
        else navigator.vibrate?.(12);
      }
    } else if (event.kind === 'cash_sweep') {
      playSound('cash_sweep_' + variant);
    } else {
      playSound(event.kind);
    }
    if (event.kind==='rush') toast('Rush Hour · more shoppers for 45 seconds');
    if (event.kind==='pad_build') {
      saveNow(true);
      if (event.pad===3 && !announcedCashier) { toast('Mabel: The cashier collects your sales for you now.'); announcedCashier=true; }
      if (event.pad===12) toast('Mabel: Cakes are on sale. Rush Hour starts in five seconds.');
      if (event.pad===bakery.pads.length && !dev) openPanel('complete');
    }
  }
  if (state.player.moving && t - lastStep > .29) {
    lastStep = t;
    playSound('step_' + (Math.floor(t*10)%4+1));
  }
  if (mix && settings.sounds && state.stations.mixer.cycleAt) {
    if (mix.paused) playVoice(mix);
  } else if (mix && !mix.paused) {
    mix.pause();
  }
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
    destination = null;
    return view.worldDirection(x, y);
  }
  if (!destination) return;
  const player = state.player;
  const gap = distance(player, destination);
  if (gap < .13) {
    destination = null;
    return;
  }
  return { x: (destination.x-player.x)/gap, z: (destination.z-player.z)/gap };
}

function nextInstruction() {
  if (stressed) return ['Stress test running','30 shoppers and a 40-loaf stack'];
  const { player,stations,paid }=state;
  const pad=order(paid);
  if (pad && state.wallet+state.padSpend+.001>=pad.cost) return ['Build '+pad.title.toLowerCase(),'Stand on the mint pad while it fills.'];
  const active=Object.values(stations).filter(station=>activeStation(state,station));
  if (player.item) {
    const target=active.find(station=>inputsFor(station).includes(player.item) && freeSpace(station,player.item)>0);
    if (target) {
      const instructions={
        flour:['Take flour to the mixer','The mixer turns flour into dough.'],
        dough:[paid>=6 && target.recipe==='pastry' ? 'Take dough to the pastry bench' : 'Take dough to an oven','Butter and dough make croissants once you have a pastry station.'],
        bread:['Stock a bread shelf','Shoppers pay for loaves at the counter.'],
        butter:['Take butter to the pastry bench','The bench needs one butter and one dough per batch.'],
        pastry:['Bake the croissants','Pick up the finished croissants and stock the pastry shelf.'],
        croissant:['Stock the pastry shelf','Shoppers can now order croissants.'],
        eggs:['Take cake kits to the cake mixer','Mix eggs and sugar into batter.'],
        batter:['Bake the batter','Pick up the plain cakes from the oven.'],
        cake_plain:['Take cakes to the decorating bench','Finish them before stocking the cake case.'],
        cake:['Stock the cake case','The Bakery’s highest-value orders are ready to sell.'],
      };
      return instructions[player.item];
    }
    return ['Make room on your tray','Wait for a free slot, or use the bin to empty the tray.'];
  }
  if (state.tills[0]) return ['Collect your cash','Walk over the notes near the register.'];
  const output=active.find(station=>station.ready.length)?.ready[0];
  if (output) return ['Pick up '+goods[output],'Finished items are waiting at a station.'];
  if (paid>=7) return ['Keep the shelves stocked','Your crew can move ingredients. Deliver finished orders or build the next pad.'];
  return hintCleared ? ['Pick up more flour','Keep the mixer working while shoppers browse.'] :
    ['Start at the flour crate',settings.tapToMove ? 'Drag on the floor or tap Flour to move.' : 'Drag on the floor or use the arrow keys.'];
}

function replaceText(id,value) {
  const node=element(id);
  if (node.textContent!==value) node.textContent=value;
}

function hud() {
  replaceText('cash',currency(state.wallet));
  replaceText('stack',state.player.count+' / '+capacity(state));
  if (element('progress').value!==state.paid) element('progress').value=state.paid;
  replaceText('progress-label',state.paid+' / '+bakery.pads.length+' built');
  element('upgrades-open').hidden=state.paid<4;
  const [title,detail]=nextInstruction();
  replaceText('instruction',title);
  replaceText('detail',detail);
  labelRects.length=0;
  binElement.hidden=!state.player.count;
  if (state.player.count) layoutLabel(binElement,bakery.bin,.8,'Bin',bakery.bin);
  const pad=order(state.paid);
  padElement.hidden=!pad;
  if (pad) {
    const amount=pad.cost-state.padSpend;
    padElement.classList.toggle('ready',state.wallet+.001>=amount);
    layoutLabel(padElement,pad,.35,pad.title+' · '+currency(Math.ceil(amount-1e-6)));
  }
  cashElement.hidden=!state.tills[0];
  if (state.tills[0]) layoutLabel(cashElement,bakery.cash,.52,'Collect '+currency(state.tills[0]));
  for (const [stationId,label] of Object.entries(labels)) {
    const station=state.stations[stationId];
    label.hidden=!activeStation(state,station) || stationId==='register2';
    if (label.hidden) continue;
    const stock=station.sells ? ' · '+station.stock : station.ready.length===8 ? ' · Full' : station.ready.length ? ' · '+station.ready.length+' ready' : '';
    label.classList.toggle('suggested',!hintCleared && station.id==='flour');
    const early=state.paid<5;
    const relevant=station.desk || !state.player.count || inputsFor(station).includes(state.player.item) || distance(state.player,station)<2.1;
    if (!early && !relevant) { label.hidden=true; continue; }
    layoutLabel(label,station,station.sells ? 1.34 : 1.32,stationNames[stationId]+stock,approach(station));
  }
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
  };
  meterDone = seconds >= perfDuration;
  const label = element('meter');
  label.dataset.complete = String(meterDone);
  label.dataset.stats = JSON.stringify(stats);
  label.textContent = stats.seconds + ' s · ' + stats.fps + ' FPS · ' + stats.median + ' ms median · ' +
    stats.p95 + ' ms p95 · ' + stats.stalls + ' stalls >50 ms';
}

function frame(now) {
  const delta = previous ? now - previous : 0;
  previous = now;
  if (document.hidden || hiddenAt || sheet.open) {
    accumulator = 0;
    requestAnimationFrame(frame);
    return;
  }
  const events = [];
  accumulator += Math.min(delta / 1000, .15);
  while (accumulator >= stepSeconds) {
    const move = handleControls();
    if (move) hintCleared = true;
    events.push(...step(state, move));
    accumulator -= stepSeconds;
  }
  const seconds = now / 1000;
  react(events,seconds);
  if (!stressed && Date.now()-previousSave>=10_000) {
    daily(state,Date.now());
    saveNow();
  }
  view.update(state, seconds, events);
  hud();
  meter(now, delta);
  requestAnimationFrame(frame);
}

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
window.addEventListener('oven-back',()=>sheet.open ? sheet.close() : openPanel('pause'));
element('pause').onclick=()=>openPanel('pause');
element('map-open').onclick=()=>openPanel('map');
element('daily-open').onclick=()=>openPanel('daily');
element('upgrades-open').onclick=()=>openPanel('upgrade');
element('sheet-close').onclick=()=>sheet.close();
labels.desk.action=()=>openPanel('upgrade');
sheet.addEventListener('close',()=>{
  accumulator=0;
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
try {
  const response = await fetch(asset('manifest.json'));
  if (!response.ok) throw new Error('Manifest unavailable');
  manifest = await response.json();
  const entries = await Promise.all(Object.entries(manifest.models).map(async ([key, entry]) => [key, await loadModel(entry)]));
  view=new BakeryView(canvas,manifest,Object.fromEntries(entries),{manager});
  if (!dev) {
    const mirror=read();
    const nativeSave=native ? decode(globalThis.OVEN_SAVED) : null;
    saved=nativeSave && nativeSave.revision>=(mirror?.revision ?? 0) ? nativeSave : mirror;
    const restored=hydrate(saved);
    state=restored.state; settings=restored.settings; away=restored.away;
    saveNow(true);
  } else if (playableReview) stageReview(review);
  daily(state,Date.now());
  reflectSettings();
  view.update(state,0,[]);
  hud();
  if (stressed) {
    element('meter').hidden = false;
    element('meter').textContent = 'Warming up the stress test…';
    meterStart = performance.now();
  }
  if (playableReview && review!=='shop') {
    const panels={upgrades:'upgrade','daily-result':'daily'};
    openPanel(panels[review] ?? review);
  } else if (!dev && away) openPanel('offline');
  else if (!dev && state.tick===0 && !state.paid && !state.player.count) openPanel('map');
  bridge('ready',undefined,'webgl');
  requestAnimationFrame(frame);
} catch (error) {
  console.error(error);
  element('instruction').textContent = 'The Bakery could not open';
  element('detail').textContent = 'Reload, or try a browser with WebGL enabled.';
}
