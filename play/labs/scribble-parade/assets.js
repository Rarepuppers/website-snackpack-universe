// Finds art by folder. On the web the files are fetched. In the app each file is a small
// script of embedded data, because a file:// page cannot fetch or read back its own images.
const packs = globalThis.ScribblePacks || null;
const script = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = () => { s.remove(); ok(); }; s.onerror = () => { s.remove(); no(new Error("Could not load " + src)); }; document.head.append(s); });
async function pack(path) { if (!packs[path]) await script("packs/" + path.replaceAll("/", "-") + ".js"); return packs[path]; }

export function unpack(url) {
  const cut = url.indexOf(","), text = atob(url.slice(cut + 1)), out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return new Blob([out], { type: url.slice(5, url.indexOf(";")) });
}
async function get(folder, file) {
  const path = `${folder}/${file}`; if (packs) { const b = unpack(await pack(path)); delete packs[path]; return b; }
  const r = await fetch(path); if (!r.ok) throw new Error("Could not load " + path); return r.blob();
}
export const url = async (folder, file) => (packs ? pack(`${folder}/${file}`) : `${folder}/${file}`);
export const json = async (folder, file) => JSON.parse(await (await get(folder, file)).text());
export const bytes = async (folder, file) => (await get(folder, file)).arrayBuffer();
export async function image(folder, file) { const i = new Image(); i.src = await url(folder, file); await i.decode(); return i; }
