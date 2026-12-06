import { assetURL, loadAsset } from './assets.js';
import { botInput } from './ai.js';
import { CUP_POINTS, TRACK_IDS, TROPHIES, cupStandings } from './data/cup.js';
import { DT, makeRace, standings, stepRace } from './engine.js';
import { ITEMS } from './items.js';
import { createView } from './render3d.js';
import { loadSave, writeSave } from './save.js';
import { createSound } from './sound.js';
import { clamp, makeTrack } from './track.js';

const params = new URLSearchParams(location.search || globalThis.snackKartsQuery || '');
const $ = id => document.getElementById(id);
const canvas = $('race');
const save = loadSave();
const sound = createSound();
const settings = {
  racer: save.settings.racer === 1 ? 1 : 0,
  control: save.settings.control === 'buttons' ? 'buttons' : 'slide',
  quality: params.get('quality') === 'low' || save.settings.quality === 'low' ? 'low' : 'high',
  assist: save.settings.assist === true,
  steeringAssist: save.settings.steeringAssist === true,
  sound: save.settings.sound !== false,
  music: save.settings.music !== false,
  motion: save.settings.motion ?? matchMedia('(prefers-reduced-motion: reduce)').matches,
  bigText: save.settings.bigText === true,
  haptics: save.settings.haptics !== false,
};
const labels = {
  assist: 'assist', 'steering-assist': 'steeringAssist', sound: 'sound', music: 'music', motion: 'motion',
  'big-text': 'bigText', haptics: 'haptics',
};
const controls = { anchor: null, pedals: new Map(), keys: new Set(), fire: false };
const keyboard = new Set(['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Space', 'KeyF']);
const perf = params.has('perf') ? { duration: clamp(Number(params.get('perf')) || 20, 2, 30),
  frames: [], triangles: 0, calls: 0, start: null } : null;
const previous = [];
let tracks;
let race;
let view;
let mode = 'loading';
let raceKind = 'practice';
let previousFrame = null;
let accumulator = 0;
let action = [];
let introFlags = null;
let announcement = '';
let announceUntil = 0;
let saveFailed = false;

function bridge(message) {
  window.ReactNativeWebView?.postMessage(JSON.stringify(message));
}

function setText(id, value) {
  const target = $(id);
  if (target.textContent !== value) target.textContent = value;
}

function persist() {
  save.settings = { ...settings };
  saveFailed = !writeSave(save);
}

function clearInput() {
  controls.anchor = null;
  controls.pedals.clear();
  controls.keys.clear();
  controls.fire = false;
}

function readSettings() {
  settings.racer = Number($('racer').value);
  settings.control = $('controls').value;
  settings.quality = $('graphics').value;
  for (const [id, field] of Object.entries(labels)) settings[field] = $(id).checked;
  sound.mute(!settings.sound, !settings.music);
  document.documentElement.classList.toggle('big-text', settings.bigText);
  $('pedals').hidden = settings.control !== 'buttons' || !!perf;
}

function guide() {
  setText('guide', $('controls').value === 'buttons'
    ? 'Hold to turn and drift. Release to boost. Drive through the glowing tins, then tap to use the item.'
    : 'Slide to steer. Hold a turn to drift, then lift to boost. Drive through glowing tins to collect items.');
}

function takeSnapshot() {
  for (const kart of race.karts) {
    previous[kart.id] ??= {};
    const snapshot = previous[kart.id];
    snapshot.x = kart.x;
    snapshot.y = kart.y;
    snapshot.z = kart.z;
    snapshot.heading = kart.heading;
  }
}

function formatTime(tick) {
  const hundredths = Math.max(0, Math.floor(tick * 100 / 60));
  return `${Math.floor(hundredths / 6000)}:${((hundredths % 6000) / 100).toFixed(2).padStart(5, '0')}`;
}

function driverName(id) {
  return id === 0 ? 'You' : race.karts[id].name;
}

function showRows(rows) {
  const list = $('results');
  list.replaceChildren();
  for (const [position, { id, value }] of rows.entries()) {
    const item = document.createElement('li');
    if (id === 0) item.dataset.player = '';
    for (const text of [String(position + 1), driverName(id), value]) {
      const field = document.createElement('span');
      field.textContent = text;
      item.append(field);
    }
    list.append(item);
  }
  list.hidden = rows.length === 0;
}

function showActions(entries) {
  action = entries.map(([, run]) => run);
  $('actions').hidden = entries.length === 0;
  for (const [i, id] of ['primary', 'secondary', 'tertiary'].entries()) {
    $(id).hidden = !entries[i];
    if (entries[i]) setText(id, entries[i][0]);
  }
}

function panel(state, heading, details, entries, rows = [], status = '') {
  mode = state;
  $('overlay').hidden = state === 'race';
  $('hud').hidden = state !== 'race';
  $('drive').hidden = state !== 'race' || !!perf;
  $('setup').hidden = state !== 'menu' && state !== 'pause';
  $('practice-setting').hidden = state !== 'menu';
  $('racer').disabled = state === 'pause';
  $('host').hidden = state !== 'menu' && state !== 'podium';
  $('loading').hidden = state !== 'loading';
  $('perf-report').hidden = !perf || state !== 'race';
  $('wrong').hidden = true;
  $('overlay').scrollTop = 0;
  clearInput();
  accumulator = 0;
  setText('race-message', '');
  setText('panel-title', heading);
  setText('intro', details);
  $('status').hidden = !(status || saveFailed);
  setText('status', status || (saveFailed ? 'Progress could not be saved on this device.' : ''));
  showRows(rows);
  showActions(entries);
  sound.play(state === 'race' && !perf && race.tick >= 0);
}

function menu() {
  const active = save.cup && save.cup.results.length < TRACK_IDS.length;
  const finished = save.cup && save.cup.results.length === TRACK_IDS.length;
  const details = active ? `Cup saved · Race ${save.cup.results.length + 1} of ${TRACK_IDS.length} next.`
    : 'Four races on Mabel Crumb’s kitchen counter.';
  const best = save.best === null ? '' : `Cup best · ${TROPHIES[save.best]}`;
  const entries = active ? [['Resume Cup', playNext], ['Practice', practice]]
    : [['Start Cup', startCup], ['Practice', practice]];
  if (finished) entries.push(['Results', completedCup]);
  panel('menu', 'Kitchen Counter Cup', details, entries, [], best);
}

function announce(text, ticks = 155) {
  announcement = text;
  announceUntil = race.tick + ticks;
}

function hud() {
  const player = race.player;
  const place = standings(race).indexOf(player) + 1;
  setText('place', `${place} / ${race.karts.length}`);
  setText('lap', `${Math.min(race.track.laps, player.lap + 1)} / ${race.track.laps}`);
  setText('time', formatTime(race.tick));
  $('wrong').hidden = player.wrongWay < 1.5 || mode !== 'race';
  const tier = player.tier || (player.boost > 0 ? player.boostTier : 0);
  $('drift-meter').dataset.tier = tier;
  setText('drift-label', player.boost > 0 ? 'Boost' : (['Drift', 'Blue drift', 'Orange drift', 'Purple drift'][tier]));
  const item = ITEMS[player.item];
  const icon = $('item-icon');
  if (icon.dataset.item !== (player.item ?? '')) {
    icon.dataset.item = player.item ?? '';
    if (item) icon.src = assetURL(`assets/icons/item_${player.item}.png`);
  }
  icon.hidden = !item;
  $('fire').disabled = !item;
  setText('item-name', item?.name ?? 'No item');
  $('fire').setAttribute('aria-label', item ? `Use ${item.name}` : 'No item');
  const hint = settings.control === 'buttons' ? 'Hold to turn and drift' : 'Slide to steer · Lift to boost';
  setText('control-tip', race.tick < announceUntil ? announcement : hint);
  if (perf) return;
  setText('race-message', race.tick < 0 ? String(Math.ceil(-race.tick / 60)) : race.tick < 34 ? 'Go!' : '');
}

function currentInput() {
  const { keys, pedals, anchor } = controls;
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  let steer = Number(left) - Number(right);
  for (const pedal of pedals.values()) steer += pedal;
  if (anchor && settings.control === 'slide') steer -= anchor.dx / clamp(canvas.clientWidth * 0.115, 38, 80);
  const fire = controls.fire;
  controls.fire = false;
  return { steer: clamp(steer, -1, 1), autoDrift: settings.assist, steeringAssist: settings.steeringAssist,
    drift: keys.has('Space') && Math.abs(steer) > 0.1, fire };
}

function raceEvents(events) {
  for (const event of events) {
    sound.cue(event);
    if (event.type === 'tier') {
      if (settings.haptics) bridge({ type: 'haptic', tier: event.tier });
      if (introFlags && !introFlags.drift) {
        introFlags.drift = true;
        announce('Lift or straighten to boost');
      }
    }
    if (event.type === 'boost' && introFlags && !introFlags.boost) {
      introFlags.boost = true;
      announce('Nice boost! Hold a longer drift for a stronger one.');
    }
    if (event.type === 'item') {
      const first = introFlags && !introFlags.item;
      if (introFlags) introFlags.item = true;
      announce(first ? 'Item ready · Tap to use it' : `${ITEMS[event.item].name} ready`, 112);
    }
    if (event.type === 'bump' && settings.haptics) bridge({ type: 'haptic', tier: 1 });
    if (event.type === 'hit') announce('Spun out · Steer back onto your line', 95);
  }
}

function startRace(track, kind, options = {}) {
  readSettings();
  sound.prepare();
  view.setQuality(settings.quality === 'low');
  race = makeRace(track, options);
  raceKind = kind;
  introFlags = options.tutorial ? { turn: false, drift: false, boost: false, item: false } : null;
  announcement = '';
  announceUntil = 0;
  view.reset(race, 'chase');
  takeSnapshot();
  panel('race', '', '', []);
  hud();
}

function startCup() {
  readSettings();
  const previousSeed = save.cup?.seed ?? 0;
  save.cup = { seed: (Math.max(Date.now() % 2147483647, previousSeed + 1)) | 0, racer: settings.racer, results: [] };
  persist();
  playNext();
}

function playNext() {
  const cup = save.cup;
  const round = cup.results.length;
  if (round >= TRACK_IDS.length) { completedCup(); return; }
  startRace(tracks[round], 'cup', { seed: cup.seed + round * 173, racer: cup.racer,
    gridSlot: round % 3, tutorial: round === 0 && !save.tutorial });
}

function practice() {
  readSettings();
  persist();
  const track = tracks[Number($('practice-track').value)] ?? tracks[0];
  startRace(track, 'practice', { seed: 187, racer: settings.racer });
}

function completedCup() {
  const table = cupStandings(save.cup.results);
  const finish = table.findIndex(entry => entry.id === 0);
  panel('podium', finish < 3 ? `${TROPHIES[finish]} trophy` : 'Cup complete',
    'Kitchen Counter Cup · Final standings', [['Race Cup again', startCup], ['Menu', menu]],
    table.map(entry => ({ id: entry.id, value: `${entry.points} pts` })));
}

function raceFinished() {
  if (raceKind === 'benchmark') { menu(); return; }
  const order = standings(race);
  const position = order.indexOf(race.player);
  if (raceKind === 'practice') {
    panel('result', race.track.name, `Place ${position + 1} of 6 · ${formatTime(race.tick)}`,
      [['Race again', practice], ['Menu', menu]], order.map((kart, index) => ({ id: kart.id, value: `+${CUP_POINTS[index]} pts` })));
    return;
  }
  const cup = save.cup;
  cup.results.push(order.map(kart => kart.id));
  if (introFlags) save.tutorial = true;
  const last = cup.results.length === TRACK_IDS.length;
  if (last) {
    const rank = cupStandings(cup.results).findIndex(entry => entry.id === 0);
    if (rank < 3 && (save.best === null || rank < save.best)) save.best = rank;
  }
  persist();
  panel('result', race.track.name, `Race ${cup.results.length} of ${TRACK_IDS.length} · ${formatTime(race.tick)}`,
    [[last ? 'Podium' : 'Next race', last ? completedCup : playNext], ['Menu', menu]],
    order.map((kart, index) => ({ id: kart.id, value: `+${CUP_POINTS[index]} pts` })),
    last ? 'All four results saved.' : `Next · ${tracks[cup.results.length].name}`);
  sound.cue({ type: 'podium' });
}

function pause() {
  if (mode !== 'race' || perf) return;
  panel('pause', 'Paused', race.track.name, [['Resume', resume], ['Menu', () => { readSettings(); persist(); menu(); }]]);
}

function resume() {
  readSettings();
  persist();
  sound.prepare();
  view.setQuality(settings.quality === 'low');
  view.reset(race, 'chase');
  takeSnapshot();
  panel('race', '', '', []);
}

function samplePerformance(timestamp, ms) {
  if (!perf || perf.complete || race.tick < 180) return;
  if (perf.start === null) perf.start = timestamp;
  const elapsed = (timestamp - perf.start) / 1000;
  if (elapsed >= perf.duration) {
    perf.complete = true;
    const values = perf.frames.sort((a, b) => a - b);
    const report = {
      medianMs: values[Math.floor(values.length * 0.5)], p95Ms: values[Math.floor(values.length * 0.95)],
      stalls: values.filter(value => value > 50).length, frames: values.length,
      maxTriangles: perf.triangles, maxDrawCalls: perf.calls, track: race.track.id, quality: settings.quality,
    };
    window.snackKartsPerf = report;
    setText('perf-report', `Median ${report.medianMs.toFixed(1)} ms · p95 ${report.p95Ms.toFixed(1)} ms`);
    bridge({ type: 'perf', report });
    return;
  }
  if (ms > 0) perf.frames.push(ms);
  const { triangles, calls } = view.counts();
  perf.triangles = Math.max(perf.triangles, triangles);
  perf.calls = Math.max(perf.calls, calls);
  setText('perf-report', `Performance · ${Math.floor(elapsed)} / ${perf.duration} s`);
}

function frame(timestamp) {
  requestAnimationFrame(frame);
  if (document.hidden || !view || !race) { previousFrame = null; return; }
  const ms = previousFrame === null ? 0 : timestamp - previousFrame;
  previousFrame = timestamp;
  const delta = Math.min(0.12, ms / 1000);
  if (mode === 'race') {
    accumulator += delta;
    while (accumulator >= DT && !race.done) {
      takeSnapshot();
      stepRace(race, perf ? botInput(race.track, race.player, race.tick) : currentInput());
      raceEvents(race.events);
      if (introFlags && !introFlags.turn && race.tick === 135 && !introFlags.drift && !introFlags.item) {
        announce('Hold your turn to start a drift');
        introFlags.turn = true;
      }
      if (race.player.lap === race.track.laps - 1 && race.player.lap !== race.lastLapAnnounced) {
        race.lastLapAnnounced = race.player.lap;
        announce('Final lap');
      }
      if (race.tick === 1 && !perf) sound.play(true);
      accumulator -= DT;
    }
    sound.tick(race.player);
    hud();
    if (race.done) raceFinished();
  }
  const blend = mode === 'race' && !race.done ? clamp(accumulator / DT, 0, 1) : 1;
  view.render(race, previous, blend, delta, 'chase', settings.motion);
  if (mode === 'race') samplePerformance(timestamp, ms);
}

function pointerEnd(event, released) {
  const pointer = controls.anchor;
  if (pointer?.id === event.pointerId) {
    if (released && pointer.movement < 10 && performance.now() - pointer.started < 260) controls.fire = true;
    controls.anchor = null;
  }
  controls.pedals.delete(event.pointerId);
}

canvas.addEventListener('pointerdown', event => {
  if (mode !== 'race' || settings.control !== 'slide' || controls.anchor || perf) return;
  canvas.setPointerCapture(event.pointerId);
  controls.anchor = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, movement: 0, started: performance.now() };
});
canvas.addEventListener('pointermove', event => {
  const pointer = controls.anchor;
  if (pointer?.id !== event.pointerId) return;
  pointer.dx = event.clientX - pointer.x;
  pointer.movement = Math.max(pointer.movement, Math.hypot(pointer.dx, event.clientY - pointer.y));
});
canvas.addEventListener('pointerup', event => pointerEnd(event, true));
for (const name of ['pointercancel', 'lostpointercapture']) canvas.addEventListener(name, event => pointerEnd(event, false));
for (const button of document.querySelectorAll('[data-steer]')) {
  button.addEventListener('pointerdown', event => {
    button.setPointerCapture(event.pointerId);
    controls.pedals.set(event.pointerId, Number(button.dataset.steer));
  });
  for (const name of ['pointercancel', 'pointerup', 'lostpointercapture']) {
    button.addEventListener(name, event => pointerEnd(event, false));
  }
}
window.addEventListener('keydown', event => {
  if (event.code === 'Escape') pause();
  if (mode !== 'race' || !keyboard.has(event.code)) return;
  event.preventDefault();
  controls.keys.add(event.code);
  if (event.code === 'KeyF' && !event.repeat) controls.fire = true;
});
window.addEventListener('keyup', event => controls.keys.delete(event.code));
window.addEventListener('blur', clearInput);
window.addEventListener('pagehide', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.snackKartsVisibility = visible => { if (!visible) pause(); };
for (const control of document.querySelectorAll('#setup input, #setup select')) {
  if (control.id === 'practice-track') continue;
  control.addEventListener('change', () => {
    readSettings();
    guide();
    persist();
  });
}
$('pause').addEventListener('click', pause);
$('fire').addEventListener('click', () => { controls.fire = true; });
for (const [index, id] of ['primary', 'secondary', 'tertiary'].entries()) {
  $(id).addEventListener('click', () => action[index]?.());
}

async function boot() {
  for (const [id, field] of Object.entries(labels)) $(id).checked = settings[field];
  $('racer').value = settings.racer;
  $('controls').value = settings.control;
  $('graphics').value = settings.quality;
  $('host').src = assetURL('assets/icons/mabel-crumb.webp');
  guide();
  readSettings();
  try {
    tracks = await Promise.all(TRACK_IDS.map(id => loadAsset(`data/tracks/${id}.json`, 'json').then(makeTrack)));
    for (const [i, track] of tracks.entries()) $('practice-track').add(new Option(track.name, i));
    const setupTrack = tracks.find(track => track.id === params.get('track')) ?? tracks[0];
    view = await createView(canvas, setupTrack, settings.quality === 'low');
    race = makeRace(setupTrack, { racer: settings.racer });
    view.reset(race, 'chase');
    takeSnapshot();
    requestAnimationFrame(frame);
    menu();
    if (perf) startRace(setupTrack, 'benchmark');
    bridge({ type: 'ready' });
  } catch (error) {
    setText('loading', `The cup could not open. ${error.message}`);
    bridge({ type: 'error', message: error.message });
    throw error;
  }
}

void boot();
