// Scene rebuilds must keep the GLB cache alive, including clones and instanced meshes.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Assets, instanceGeometry, model, parseGlb } from "../assets.js";
import { BoxGeometry, InstancedMesh, Mesh, MeshStandardMaterial, Scene } from "../vendor/three.module.min.js";

globalThis.window = { SnackHaul: {} };
const { World3D } = await import("../render3d.js");
const file = await readFile(new URL("../assets/models/wheels/wheel_pickup.glb", import.meta.url));
const root = parseGlb(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
Assets.models["wheels/wheel_pickup"] = { root };

const disposed = new Set();
function watch(resource) {
  resource.addEventListener("dispose", () => disposed.add(resource));
}
const wheel = model("wheels/wheel_pickup");
const shared = instanceGeometry("wheels/wheel_pickup");
wheel.traverse((part) => {
  if (part.isMesh) {
    watch(part.geometry);
    watch(part.material);
  }
});
watch(shared);
const localGeometry = new BoxGeometry();
const localMaterial = new MeshStandardMaterial();
const instanceMaterial = new MeshStandardMaterial();
const instance = new InstancedMesh(shared, instanceMaterial, 1);
for (const resource of [instance, localGeometry, localMaterial, instanceMaterial]) watch(resource);

const scene = new Scene();
scene.add(wheel, instance, new Mesh(localGeometry, localMaterial));
World3D.prototype.clear.call({ scene });
assert.deepEqual(disposed, new Set([instance, localGeometry, localMaterial, instanceMaterial]));
assert.equal(scene.children.length, 0);
assert.equal(instanceGeometry("wheels/wheel_pickup"), shared);
console.log("Scene rebuild keeps shared models and releases scene-owned resources.");
