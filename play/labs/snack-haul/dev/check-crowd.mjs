// Validate the actual cloned figures without a GPU or a running delivery.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Scene } from "../vendor/three.module.min.js";
import { Assets, parseGlb } from "../assets.js";

globalThis.window = { SnackHaul: { heightAt: () => 0 } };
const { World3D } = await import("../render3d.js");
for (const id of [..."abcdef", "duncan"]) {
  const file = await readFile(new URL("../assets/models/props/crowd_" + id + ".glb", import.meta.url));
  const root = parseGlb(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
  root.name = id;
  Assets.models["props/crowd_" + id] = { root };
}

function cast(game, customer, level, reduceMotion = false) {
  const world = { reduceMotion, quality: { level }, scene: new Scene(), crowd: [], surface: () => .2 };
  World3D.prototype.buildCrowd.call(world, game, { x: 0, z: 0 }, customer);
  assert.equal(world.crowd.length, level + 1);
  for (const { figure, guide, x, z } of world.crowd) {
    const still = reduceMotion && guide;
    assert.equal(figure.position.x, still ? x - 1.65 : x);
    assert.equal(figure.position.z, still ? z + 0.9 : z);
  }
  return world.crowd.map(({ figure }) => {
    const original = Assets.models["props/crowd_" + figure.name].root;
    assert.equal(figure.children.length, original.children.length + Number(figure.name !== "duncan"));
    return figure.name;
  });
}

const shops = ["mabel", "dot", "comb", "yolanda", "pepper", "nora", "crust", "brie", "mabel"];
for (const [index, id] of [...shops, null].entries()) {
  const game = { delivery: { customer: index, shop: index === 8 ? 0 : undefined } };
  const customer = id && { id };
  const crew = cast(game, customer, 2);
  assert.equal(new Set(crew).size, 3);
  assert.equal(crew[0], id ? "abcdef"[(game.delivery.shop ?? index) % 6] : "duncan");
  for (const level of [0, 1, 2]) {
    for (const reduced of [false, true]) assert.deepEqual(cast(game, customer, level, reduced), crew.slice(0, level + 1));
  }
}
console.log("Distinct crews, stable guides and uniforms across quality changes.");
