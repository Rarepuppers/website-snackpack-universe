/**
 * art.js -- the contract between the game and Codex's art.
 *
 * Every entry in assets/manifest.json is optional. A missing model, texture
 * or sound falls back to the code-built placeholder, so art can land one
 * piece at a time and the game always runs. docs/ART_CONTRACT.md (in the
 * app folder) lists every key, its units and its origin.
 *
 * The app bundle embeds files as data URLs (Android WebViews cannot fetch
 * file:// URLs), so all paths go through assetURL().
 */

import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';

const EMPTY = { version: 1, models: {}, worlds: {}, textures: {}, audio: { sfx: {}, music: {} }, ui: {} };
const bundled = globalThis.PegPopBundle;

export const assetURL = (file) => bundled?.files?.[file] || new URL(file, import.meta.url).href;

function normalise(m) {
  return {
    ...EMPTY, ...m,
    models: { ...(m?.models || {}) },
    worlds: { ...(m?.worlds || {}) },
    textures: { ...(m?.textures || {}) },
    audio: { sfx: { ...(m?.audio?.sfx || {}) }, music: { ...(m?.audio?.music || {}) } },
    ui: { ...(m?.ui || {}) },
  };
}

// QA on the web: ?art=assets/_review/manifest.json previews a candidate manifest
// (paths inside it stay relative to this folder). Ignored inside the app.
const override = !bundled && typeof location !== 'undefined' ? new URLSearchParams(location.search).get('art') : null;
const manifestPath = override && /^assets\/[\w./-]+\.json$/.test(override) && !override.includes('..') ? override : 'assets/manifest.json';

export const manifest = (bundled
  ? Promise.resolve(bundled.manifest)
  : fetch(new URL(manifestPath, import.meta.url)).then((r) => (r.ok ? r.json() : EMPTY)).catch(() => EMPTY)
).then(normalise);

const loader = new GLTFLoader();
const cache = new Map();

/** Load a GLB by manifest path. Resolves to its scene, or null if it fails. */
export function loadGLB(file) {
  if (!file) return Promise.resolve(null);
  if (!cache.has(file)) {
    cache.set(file, loader.loadAsync(assetURL(file)).then((g) => g.scene).catch((err) => {
      console.warn('Peg Pop art: could not load', file, err?.message || err);
      return null;
    }));
  }
  return cache.get(file);
}

/** Keep completed scenes after the startup deadline. Only the next board
 * build adopts late arrivals, so the ball never crosses a changing surface. */
export async function preloadArt(limitMs = 6000) {
  const m = await manifest;
  const models = {}, worlds = {};
  const load = async (dest, key, file) => { dest[key] = await loadGLB(file); };
  // Issue the first board and shared hardware requests before optional props.
  const pending = [
    load(worlds, 'bakery', m.worlds.bakery?.backdrop),
    ...Object.entries(m.models).map(([key, file]) => load(models, key, file)),
    ...Object.entries(m.worlds).filter(([key]) => key !== 'bakery')
      .map(([key, w]) => load(worlds, key, w?.backdrop)),
  ];
  let timer;
  const timeout = new Promise(resolve => { timer = setTimeout(resolve, limitMs); });
  await Promise.race([Promise.all(pending), timeout]);
  clearTimeout(timer);
  return { manifest: m, models, worlds };
}
