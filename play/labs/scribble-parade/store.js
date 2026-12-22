// Pictures stay on this device: in IndexedDB on the web, in the app's own files on a phone.
import { isApp, ask } from "./host.js";
import { unpack } from "./assets.js";
const open = () => new Promise((ok, no) => { const r = indexedDB.open("scribble-parade-2", 1); r.onupgradeneeded = () => r.result.createObjectStore("art"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let db;
const run = async (mode, f) => { db ||= open(); const t = (await db).transaction("art", mode), q = f(t.objectStore("art")); return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };

const dataURL = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); });
async function pack(v) { const out = {}; for (const k in v) out[k] = v[k] instanceof Blob ? { blob: await dataURL(v[k]) } : v[k]; return JSON.stringify(out); }
function open_(text) { const v = JSON.parse(text); for (const k in v) if (v[k]?.blob) v[k] = unpack(v[k].blob); return v; }

const failed = e => { console.warn("Picture not saved", e); return false; };
export const get = async k => { try { if (!isApp) return await run("readonly", s => s.get(k)); const text = await ask("load", { key: k }); return text ? open_(text) : null; } catch (e) { console.warn("Picture not read", e); return null; } };
export const put = async (k, v) => { try { if (!isApp) { await run("readwrite", s => s.put(v, k)); return true; } return await ask("save", { key: k, value: await pack(v) }) === true; } catch (e) { return failed(e); } };
export const drop = async k => { try { if (!isApp) await run("readwrite", s => s.delete(k)); else await ask("drop", { key: k }); } catch (e) { failed(e); } };
export const blob = (c, type = "image/png") => new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error("no image"))), type, .9));
export const picture = b => createImageBitmap(b);
