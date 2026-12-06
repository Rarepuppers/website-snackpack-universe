import { loadAsset } from './assets.js';
import { botInput } from './ai.js';
import { DT, fixtureState, makeRace, standings, stepRace } from './engine.js';
import { createView } from './render3d.js';
import { createSound } from './sound.js';
import { angleDelta, clamp, makeTrack } from './track.js';

const params = new URLSearchParams(location.search || globalThis.snackKartsQuery || '');
const $ = id => document.getElementById(id);
const canvas = $('race');
const input = { anchor: null, pedals: new Map(), keys: new Set() };
const sound = createSound();
const raceOptions = {
  seed: 187,
  racer: params.get('racer') === 'waffle' ? 1 : 0,
  cc: params.get('cc') === '150' ? 150 : 100,
};
const settings = {
  scheme: params.get('cam') === 'fixed' ? 'fixed' : 'chase',
  control: params.get('controls') === 'buttons' ? 'buttons' : 'slide',
  low: params.get('quality') === 'low',
  assist: params.get('assist') === '1',
  mute: false,
  motion: matchMedia('(prefers-reduced-motion: reduce)').matches,
};
function makeBenchmark(seconds) {
  return { duration: seconds, frames: [], triangles: 0, calls: 0, start: null };
}
let perf = params.has('perf') ? makeBenchmark(clamp(Number(params.get('perf')) || 20, 2, 30)) : null;
const prototypeInput = new Set(['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Space']);
let track;
let race;
let view;
let previous = [];
let mode = 'loading';
let accumulator = 0;
let lastFrame = null;
let lastMessage = '';
let loading = false;

function bridge(message) {
  window.ReactNativeWebView?.postMessage(JSON.stringify(message));
}

function write(id, value) {
  const element = $(id);
  if (element.textContent !== value) element.textContent = value;
}

function renderMessage(value) {
  if (lastMessage !== value) {
    lastMessage = value;
    write('race-message', value);
  }
}

function snapshot() {
  for (const kart of race.karts) {
    previous[kart.id] ??= {};
    const pose = previous[kart.id];
    pose.x = kart.x;
    pose.y = kart.y;
    pose.z = kart.z;
    pose.heading = kart.heading;
  }
}

function clearInput() {
  input.anchor = null;
  input.pedals.clear();
  input.keys.clear();
}

function keyboardSteer() {
  const left = input.keys.has('ArrowLeft') || input.keys.has('KeyA');
  const right = input.keys.has('ArrowRight') || input.keys.has('KeyD');
  return Number(left) - Number(right);
}

function playerInput() {
  let steer = keyboardSteer();
  for (const pedal of input.pedals.values()) steer += pedal;
  if (input.anchor && settings.control === 'slide') {
    const { dx, dy } = input.anchor;
    const length = Math.hypot(dx, dy);
    const sensitivity = clamp(canvas.clientWidth * 0.115, 38, 80);
    if (settings.scheme === 'chase') steer += -dx / sensitivity;
    if (settings.scheme === 'fixed' && length > 9) {
      const target = view.screenDirection(dx, dy);
      const error = angleDelta(target, race.player.heading);
      steer += clamp(error * 1.62, -1, 1) * clamp(length / sensitivity, 0.32, 1);
    }
  }
  return {
    steer: clamp(steer, -1, 1),
    autoDrift: settings.assist,
    drift: input.keys.has('Space') && Math.abs(steer) > 0.1,
  };
}

function guide() {
  const scheme = $('camera').value;
  const method = $('controls').value;
  const steering = method === 'buttons'
    ? 'Hold a button to turn.'
    : scheme === 'chase' ? 'Slide left or right to turn.' : 'Drag toward the direction you want to drive.';
  write('guide', `${steering} Hold a turn to drift. Straighten or lift to boost.`);
  write('control-tip', method === 'buttons' ? 'Hold to turn and drift'
    : scheme === 'chase' ? 'Slide to steer · Lift to boost' : 'Drag toward your line · Lift to boost');
}

function applyControls() {
  $('pedals').hidden = settings.control !== 'buttons' || !!perf;
  guide();
}

function overlay(state) {
  mode = state;
  $('overlay').hidden = state === 'race';
  $('hud').hidden = state === 'menu' || state === 'loading';
  $('drive').hidden = state !== 'race' || !!perf;
  $('perf-report').hidden = !perf || state !== 'race';
  $('resume').hidden = state !== 'pause';
  $('benchmark').hidden = state === 'pause';
  $('loading').hidden = state !== 'loading';
  $('setup').hidden = state === 'loading';
  sound.play(state === 'race' && !perf && race.tick >= 0);
  clearInput();
  accumulator = 0;
  renderMessage('');
  if (state === 'menu' || state === 'loading') {
    write('panel-title', 'Breakfast Dash');
    write('intro', 'Pick a kart and compare the two steering schemes on the same starting grid.');
    write('start', 'Race');
  } else if (state === 'pause') {
    write('panel-title', 'Paused');
    write('intro', 'Change controls and resume, or restart from the same grid.');
    write('start', 'Restart');
  } else if (state === 'finish') {
    const place = standings(race).indexOf(race.player) + 1;
    write('panel-title', race.player.finish === null ? 'Time’s up' : 'Race complete');
    write('intro', `Place ${place} of 6 · ${formatTime(race.tick)} · ${race.player.purples} purple boosts`);
    write('start', 'Race again');
  }
}

function readSettings() {
  settings.scheme = $('camera').value;
  settings.control = $('controls').value;
  settings.low = $('graphics').value === 'low';
  settings.assist = $('assist').checked;
  settings.mute = !$('sound').checked;
  settings.motion = $('motion').checked;
  sound.mute(settings.mute);
  applyControls();
}

function formatTime(tick) {
  const centiseconds = Math.max(0, Math.floor(tick * 100 / 60));
  const minutes = Math.floor(centiseconds / 6000);
  return `${minutes}:${((centiseconds % 6000) / 100).toFixed(2).padStart(5, '0')}`;
}

function hud() {
  const player = race.player;
  const place = standings(race).indexOf(player) + 1;
  write('place', `${place} / ${race.karts.length}`);
  write('lap', `${Math.min(track.laps, player.lap + 1)} / ${track.laps}`);
  write('time', formatTime(race.tick));
  $('wrong').hidden = player.wrongWay < 1.5 || mode !== 'race';
  const tier = player.tier || (player.boost > 0 ? player.boostTier : 0);
  $('drift-meter').dataset.tier = tier;
  write('drift-label', player.boost > 0 ? 'Boost' : (['Drift', 'Blue drift', 'Orange drift', 'Purple drift'][tier]));
  if (mode !== 'race' || perf) return;
  renderMessage(race.tick < 0 ? String(Math.ceil(-race.tick / 60)) : (race.tick < 38 ? 'Go!' : ''));
}

function perfSample(timestamp, ms, steps) {
  if (race.tick < 180) return;
  if (perf.start === null) perf.start = timestamp;
  const elapsed = (timestamp - perf.start) / 1000;
  if (perf.complete) return;
  if (elapsed > perf.duration) {
    perf.complete = true;
    const sorted = perf.frames.sort((a, b) => a - b);
    const percentile = fraction => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))];
    const report = {
      frames: sorted.length, medianMs: percentile(0.5), p95Ms: percentile(0.95),
      stalls: sorted.filter(ms => ms > 50).length,
      maxTriangles: perf.triangles, maxDrawCalls: perf.calls, longSimulationFrames: perf.longSimulationFrames || 0,
      scene: 'Breakfast Dash, 6 karts, 150 prop placements', quality: settings.low ? 'low' : 'high',
      camera: settings.scheme, width: canvas.clientWidth, height: canvas.clientHeight, dpr: devicePixelRatio,
    };
    window.snackKartsPerf = report;
    write('perf-report', `Median ${report.medianMs.toFixed(1)} ms · p95 ${report.p95Ms.toFixed(1)} ms · ${report.maxTriangles.toLocaleString()} tris · ${report.maxDrawCalls} draws`);
    bridge({ type: 'perf', report });
    return;
  }
  if (ms > 0) perf.frames.push(ms);
  const counts = view.counts();
  perf.triangles = Math.max(perf.triangles, counts.triangles);
  perf.calls = Math.max(perf.calls, counts.calls);
  if (steps > 3) perf.longSimulationFrames = (perf.longSimulationFrames || 0) + 1;
  write('perf-report', `Performance · ${Math.floor(elapsed)} / ${perf.duration} s`);
}

function frame(timestamp) {
  requestAnimationFrame(frame);
  if (!view || !race || document.hidden || loading) {
    lastFrame = null;
    return;
  }
  const ms = lastFrame === null ? 0 : timestamp - lastFrame;
  lastFrame = timestamp;
  const dt = Math.min(0.12, ms / 1000);
  let steps = 0;
  if (mode === 'race') {
    accumulator += dt;
    const control = perf ? null : playerInput();
    while (accumulator >= DT && !race.done) {
      snapshot();
      stepRace(race, control ?? botInput(track, race.player, race.tick));
      for (const event of race.events) {
        sound.cue(event);
        if (event.type === 'tier') bridge({ type: 'haptic', tier: event.tier });
      }
      accumulator -= DT;
      steps++;
      if (race.tick === 1) sound.play(!perf);
    }
    sound.tick(race.player);
    hud();
    if (race.done) overlay('finish');
  }
  const blend = mode === 'race' && !race.done ? clamp(accumulator / DT, 0, 1) : 1;
  view.render(race, previous, blend, dt, settings.scheme, settings.motion);
  if (perf && mode === 'race') perfSample(timestamp, ms, steps);
}

async function start(reset) {
  if (loading || !track) return;
  loading = true;
  readSettings();
  if (!settings.mute && !perf) sound.prepare();
  try {
    view.setQuality(settings.low);
    if (reset || !race) {
      raceOptions.racer = Number($('racer').value);
      race = makeRace(track, raceOptions);
    }
    view.reset(race, settings.scheme);
    snapshot();
    hud();
    overlay('race');
    if (perf) $('perf-report').hidden = false;
  } catch (error) {
    overlay('loading');
    write('loading', error.message);
  } finally {
    loading = false;
  }
}

function pointerEnd(event) {
  if (input.anchor?.id === event.pointerId) input.anchor = null;
  input.pedals.delete(event.pointerId);
}

canvas.addEventListener('pointerdown', event => {
  if (mode !== 'race' || settings.control !== 'slide' || input.anchor || perf) return;
  canvas.setPointerCapture(event.pointerId);
  input.anchor = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0 };
});
canvas.addEventListener('pointermove', event => {
  if (input.anchor?.id !== event.pointerId) return;
  input.anchor.dx = event.clientX - input.anchor.x;
  input.anchor.dy = event.clientY - input.anchor.y;
});
for (const name of ['pointercancel', 'pointerup', 'lostpointercapture']) canvas.addEventListener(name, pointerEnd);
for (const button of document.querySelectorAll('[data-steer]')) {
  button.addEventListener('pointerdown', event => {
    button.setPointerCapture(event.pointerId);
    input.pedals.set(event.pointerId, Number(button.dataset.steer));
  });
  for (const name of ['pointercancel', 'pointerup', 'lostpointercapture']) button.addEventListener(name, pointerEnd);
}
window.addEventListener('keydown', event => {
  if (event.code === 'Escape' && mode === 'race') overlay('pause');
  if (mode !== 'race' || !prototypeInput.has(event.code)) return;
  event.preventDefault();
  input.keys.add(event.code);
});
window.addEventListener('keyup', event => input.keys.delete(event.code));
function pauseWhenHidden() {
  if (mode !== 'race') return;
  if (perf && perf.start !== null && !perf.complete) {
    perf.frames.length = 0;
    perf.start = null;
    perf.triangles = 0;
    perf.calls = 0;
    perf.longSimulationFrames = 0;
  }
  overlay('pause');
}
window.addEventListener('blur', clearInput);
window.addEventListener('pagehide', pauseWhenHidden);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseWhenHidden();
});
window.snackKartsVisibility = visible => {
  if (!visible) pauseWhenHidden();
};
$('camera').addEventListener('change', guide);
$('controls').addEventListener('change', guide);
$('start').addEventListener('click', () => {
  perf = null;
  void start(true);
});
$('benchmark').addEventListener('click', () => {
  perf = makeBenchmark(20);
  window.snackKartsPerf = null;
  write('perf-report', 'Warming up…');
  void start(true);
});
$('resume').addEventListener('click', () => start(false));
$('pause').addEventListener('click', () => overlay('pause'));

async function boot() {
  $('camera').value = settings.scheme;
  $('controls').value = settings.control;
  $('graphics').value = settings.low ? 'low' : 'high';
  $('racer').value = raceOptions.racer;
  $('assist').checked = settings.assist;
  $('motion').checked = settings.motion;
  guide();
  try {
    track = makeTrack(await loadAsset('data/tracks/breakfast-dash.json', 'json'));
    if (params.has('fixture')) {
      const reference = makeRace(track, { solo: false });
      const states = [];
      while (!reference.done) {
        stepRace(reference, botInput(track, reference.player, reference.tick, 'expert'));
        if (reference.tick % 60 === 0) states.push(fixtureState(reference));
      }
      window.snackKartsFixture = { states, finish: reference.player.finish };
      bridge({ type: 'fixture', finish: reference.player.finish });
    }
    view = await createView(canvas, track, settings.low);
    race = makeRace(track, raceOptions);
    view.reset(race, settings.scheme);
    snapshot();
    requestAnimationFrame(frame);
    overlay('menu');
    if (perf) await start(true);
    bridge({ type: 'ready' });
  } catch (error) {
    write('loading', `The track could not open. ${error.message}`);
    bridge({ type: 'error', message: error.message });
    throw error;
  }
}

void boot();
