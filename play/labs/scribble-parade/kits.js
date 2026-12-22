// Loads a pal once: its page, region map and both 3D models.
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { image, json, bytes } from "./assets.js";
import { readRegions } from "./paint.js";
import { prepare } from "./toy.js";
const gl = new GLTFLoader(), kits = {};
export const model = async (folder, file) => gl.parseAsync(await bytes(folder, file), "");
export const kit = (id, legacy = false) => {
  const folder = (legacy === 2 ? "legacy/v2/" : legacy ? "legacy/" : "") + "pals/" + id;
  return kits[folder] ||= load(id, folder).catch(e => { delete kits[folder]; throw e; });
};
async function load(id, folder) {
  const [ink, map, meta, toy, lite] = await Promise.all([image(folder, "ink.png"), image(folder, "map.png"), json(folder, "meta.json"), model(folder, "toy.glb"), model(folder, "toy-lite.glb")]);
  const ids = readRegions(map);
  // Printed trim sits under paint. Erasing reveals the trim again.
  let accents;
  if (meta.accents) {
    accents = Object.assign(document.createElement("canvas"), { width: meta.page, height: meta.page });
    const ctx = accents.getContext("2d"), pixels = ctx.createImageData(meta.page, meta.page);
    const colours = Object.fromEntries(Object.entries(meta.accents).map(([id, hex]) =>
      [id, [...hex.slice(1).match(/../g).map(x => parseInt(x, 16)), 255]]));
    ids.forEach((id, i) => { if (colours[id] && id > 9 && id !== 11) pixels.data.set(colours[id], i * 4); });
    ctx.putImageData(pixels, 0, 0);
  }
  return { id, ink, meta, ids, accents, masks: {}, toy: prepare(toy, meta, map), lite: prepare(lite, meta, map) };
}
