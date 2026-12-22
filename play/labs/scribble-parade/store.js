// Pictures stay on this device, in IndexedDB.
const open = () => new Promise((ok, no) => { const r = indexedDB.open("scribble-parade", 1); r.onupgradeneeded = () => r.result.createObjectStore("art"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let db; const run = async (mode, f) => { db ||= open(); const t = (await db).transaction("art", mode), q = f(t.objectStore("art")); return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
export const get = k => run("readonly", s => s.get(k)).catch(() => null);
export const put = (k, v) => run("readwrite", s => s.put(v, k)).then(() => true, e => { console.warn("Picture not saved", e); return false; });
export const blob = (c, type = "image/png") => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error("no image")), type, .9));
export const picture = b => createImageBitmap(b);
