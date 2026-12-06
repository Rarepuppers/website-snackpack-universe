import { approach, bakery } from './data/shops.js';
import { activeStation, capacity, createGame, distance, order, step, stepSeconds } from './engine.js';
import { BakeryView, loadModel } from './render3d.js';
import { createBot } from './dev/bot.js';
import { asset } from './resources.js';

const element = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const perfDuration = Math.min(60, Math.max(5, Number(query.get('perf')) || 20));
const stressed = query.has('perf');
const botMode = ['focused', 'casual'].includes(query.get('bot')) && query.get('bot');
const manager = ['char_manager_alt1', 'char_manager_alt2'].includes(query.get('manager')) ? query.get('manager') : 'char_manager';
const canvas = element('scene');
const sheet = element('pause-sheet');
const padElement = addLabel('Build', true);
const cashElement = addLabel('Collect cash');
const joystick = element('joystick');

const stationNames = {
  flour: 'Flour', mixer: 'Mixer', oven: 'Oven', shelf: 'Stock bread',
  shelf2: 'Stock bread', oven2: 'Oven 2', oven3: 'Oven 3',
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
let accumulator = 0;
let hintCleared = false;
let used = false;
let musicOn = true;
let soundsOn = true;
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
const currency = value => '$' + Math.floor(value+1e-6).toLocaleString('en-US');

function addLabel(label, pad = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'station-label' + (pad ? ' build' : '');
  button.hidden = true;
  button.textContent = label;
  button.addEventListener('click', () => {
    if (!button.point || stressed) return;
    startAudio();
    destination = button.point;
  });
  element('world-labels').append(button);
  return button;
}

function layoutLabel(button, point, y, text, target = point) {
  const screen = view.screen(point, y);
  button.hidden = screen.x < 4 || screen.x > canvas.clientWidth-4 || screen.y < 70 || screen.y > canvas.clientHeight-70;
  if (button.hidden) return;
  button.style.left = screen.x + 'px';
  button.style.top = screen.y + 'px';
  if (button.textContent !== text) button.textContent = text;
  button.point = target;
}

function resetPointer() {
  pointer = null;
  direction = { x: 0, y: 0 };
  joystick.hidden = true;
}

function startAudio() {
  if (!manifest || used) return;
  used = true;
  music = new Audio(asset(manifest.audio.music_bakery_sketch));
  music.loop = true;
  music.volume = .19;
  if (musicOn && !sheet.open) music.play().catch(() => {});
  mix = new Audio(asset(manifest.audio.mixer_loop));
  mix.loop = true;
  mix.volume = .065;
}

function playSound(name, pitch = 1) {
  if (!used || !soundsOn || !manifest.audio[name]) return;
  if (!sounds.has(name)) sounds.set(name, new Audio(asset(manifest.audio[name])));
  const voice = sounds.get(name);
  voice.currentTime = 0;
  voice.volume = name.startsWith('step') ? .065 : name.startsWith('pop') || name.startsWith('drop') ? .16 : .25;
  voice.playbackRate = pitch;
  voice.play().catch(() => {});
}

function react(events, t) {
  for (const event of events) {
    soundIndex = (soundIndex + 1) % 12;
    const variant = soundIndex % 3 + 1;
    if (event.kind === 'pickup' || event.kind === 'drop') {
      playSound((event.kind === 'pickup' ? 'pop_' : 'drop_') + variant, 1 + Math.min(event.count ?? 0, 16)*.03);
      if (navigator.vibrate && event.kind === 'pickup' && event.count % 2 === 0) navigator.vibrate(12);
    } else if (event.kind === 'cash_sweep') {
      playSound('cash_sweep_' + variant);
    } else {
      playSound(event.kind);
    }
    if (event.kind === 'pad_build' && state.paid === 8) {
      element('notice').textContent = 'All eight improvements built. The Bakery stays open.';
      element('notice').hidden = false;
    }
  }
  if (state.player.moving && t - lastStep > .29) {
    lastStep = t;
    playSound('step_' + (Math.floor(t*10)%4+1));
  }
  if (mix && soundsOn && state.stations.mixer.cycleAt) {
    if (mix.paused) mix.play().catch(() => {});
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
  if (stressed) return ['Stress test running', '30 shoppers and a 40-loaf stack'];
  const { player, stations, till, paid } = state;
  const pad = order(paid);
  if (pad && state.wallet + state.padSpend + .001 >= pad.cost) return ['Build ' + pad.title.toLowerCase(), 'Walk onto the green pad and stay while it fills.'];
  if (player.item === 'flour') return ['Take flour to the mixer', 'The mixer turns flour into dough.'];
  if (player.item === 'dough') return ['Take dough to an oven', 'Come back for the finished bread.'];
  if (player.item === 'bread') return ['Stock a bread shelf', 'Shoppers pay for loaves at the counter.'];
  if (till) return ['Collect your cash', 'Walk over the notes near the register.'];
  if ([stations.oven, stations.oven2, stations.oven3].some(station => station.ready)) return ['Pick up the bread', 'Finished loaves are waiting at an oven.'];
  if (stations.mixer.ready) return ['Pick up dough', 'The mixer has a batch ready.'];
  if (paid >= 7) return ['Keep the bread coming', 'Your stocker feeds the mixer. Check for finished dough.'];
  if (!hintCleared) return ['Start at the flour crate', 'Drag on the floor or tap Flour to move.'];
  return ['Pick up more flour', 'Keep the mixer working while shoppers browse.'];
}

function hud() {
  element('cash').textContent = currency(state.wallet);
  element('stack').textContent = state.player.count + ' / ' + capacity(state);
  element('progress').value = state.paid;
  element('progress-label').textContent = state.paid + ' / 8 built';
  const [title, detail] = nextInstruction();
  if (element('instruction').textContent !== title) {
    element('instruction').textContent = title;
    element('detail').textContent = detail;
  }
  for (const [stationId, label] of Object.entries(labels)) {
    const station = state.stations[stationId];
    label.hidden = !activeStation(state, station);
    if (label.hidden) continue;
    const shelf = station.id.startsWith('shelf');
    const stock = shelf ? ' · ' + station.stock : station.ready ? ' · ' + station.ready + ' ready' : '';
    const full = !shelf && station.ready >= 8 ? ' · Full' : stock;
    label.classList.toggle('suggested', !hintCleared && station.id === 'flour');
    layoutLabel(label, station, shelf ? 1.34 : 1.38, stationNames[stationId]+full, approach(station));
  }
  const pad = order(state.paid);
  padElement.hidden = !pad;
  if (pad) {
    const amount = pad.cost - state.padSpend;
    padElement.classList.toggle('ready', state.wallet + .001 >= amount);
    layoutLabel(padElement, pad, .35, pad.title + ' · ' + currency(Math.ceil(amount - 1e-6)));
  }
  cashElement.hidden = !state.till;
  if (state.till) layoutLabel(cashElement, bakery.cash, .52, 'Collect ' + currency(state.till));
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
  if (document.hidden || sheet.open) {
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
  react(events, seconds);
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
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    music?.pause();
    mix?.pause();
    previous = 0;
    if (stressed && !meterDone) { meterStart = performance.now(); samples = []; }
  } else if (musicOn && !sheet.open) music?.play().catch(() => {});
});

element('pause').onclick = () => {
  pressed.clear();
  resetPointer();
  music?.pause();
  mix?.pause();
  sheet.showModal();
};
element('resume').onclick = () => sheet.close();
element('restart').onclick = () => {
  const url = new URL(location.href);
  url.searchParams.delete('perf');
  location.href = url;
};
element('run-perf').onclick = () => {
  const url = new URL(location.href);
  url.search = '?perf=20';
  location.href = url;
};
sheet.addEventListener('close', () => {
  accumulator = 0;
  if (musicOn) music?.play().catch(() => {});
  if (stressed && !meterDone) { meterStart = performance.now(); samples = []; }
});
for (const [id, label] of [['music', 'Music'], ['sounds', 'Sounds']]) {
  element(id).onclick = () => {
    const isOn = id === 'music' ? (musicOn = !musicOn) : (soundsOn = !soundsOn);
    element(id).textContent = label + (isOn ? ' on' : ' off');
    element(id).setAttribute('aria-pressed', String(isOn));
  };
}

try {
  const response = await fetch(asset('manifest.json'));
  if (!response.ok) throw new Error('Manifest unavailable');
  manifest = await response.json();
  const entries = await Promise.all(Object.entries(manifest.models).map(async ([key, entry]) => [key, await loadModel(entry)]));
  view = new BakeryView(canvas, manifest, Object.fromEntries(entries), { manager });
  view.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (stressed) {
    element('meter').hidden = false;
    element('meter').textContent = 'Warming up the stress test…';
    meterStart = performance.now();
  }
  requestAnimationFrame(frame);
} catch (error) {
  console.error(error);
  element('instruction').textContent = 'The Bakery could not open';
  element('detail').textContent = 'Reload, or try a browser with WebGL enabled.';
}
