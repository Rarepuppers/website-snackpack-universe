/**
 * art.js -- the contract between the game and Codex's art.
 *
 * Every entry in assets/manifest.json is optional. A missing model, texture
 * or sound falls back to the code-built placeholder, so art can land one
 * piece at a time and the game always runs. docs/ART-CONTRACT.md (in the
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

/** Every model and world backdrop the manifest names, loaded up front (with a time limit). */
export async function preloadArt(limitMs = 6000) {
  const m = await manifest;
  const files = [
    ...Object.values(m.models),
    ...Object.values(m.worlds).map((w) => w?.backdrop).filter(Boolean),
  ];
  const all = Promise.all(files.map(loadGLB));
  await Promise.race([all, new Promise((r) => setTimeout(r, limitMs))]);
  const loaded = {};
  for (const [key, file] of Object.entries(m.models)) loaded[key] = await Promise.race([loadGLB(file), Promise.resolve(null)]);
  const worlds = {};
  for (const [id, w] of Object.entries(m.worlds)) worlds[id] = w?.backdrop ? await Promise.race([loadGLB(w.backdrop), Promise.resolve(null)]) : null;
  return { manifest: m, models: loaded, worlds };
}
