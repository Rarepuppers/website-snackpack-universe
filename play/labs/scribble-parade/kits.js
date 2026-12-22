// Loads a pal once: its page, region map and both 3D models.
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { image, json, bytes } from "./assets.js";
import { readRegions } from "./paint.js";
import { prepare } from "./toy.js";
const gl = new GLTFLoader(), kits = {};
export const model = async (folder, file) => gl.parseAsync(await bytes(folder, file), "");
export const kit = id => (kits[id] ||= load(id).catch(e => { delete kits[id]; throw e; }));
async function load(id) {
  const folder = "pals/" + id, [ink, map, meta, toy, lite] = await Promise.all([image(folder, "ink.png"), image(folder, "map.png"), json(folder, "meta.json"), model(folder, "toy.glb"), model(folder, "toy-lite.glb")]);
  return { id, ink, meta, ids: readRegions(map), masks: {}, toy: prepare(toy, meta, map), lite: prepare(lite, meta, map) };
}
