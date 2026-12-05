// Development-only scenery wiring for the Batch B proofs.
import * as THREE from "../vendor/three.module.min.js";
import { GLTFLoader } from "../vendor/loaders/GLTFLoader.js";

export async function loadWorld(manifest) {
  const loader = new GLTFLoader();
  const urls = { ...manifest.world1, counter_bakery: manifest.proof.counter_bakery };
  const entries = await Promise.all(Object.entries(urls).filter(([, file]) => file.endsWith(".glb"))
    .map(async ([id, file]) => [id, (await loader.loadAsync(new URL(`../${file}`, import.meta.url).href)).scene]));
  return Object.fromEntries(entries);
}

export function placeWorldAsset(parent, asset, x, y, z, yaw = 0) {
  const model = asset.clone(true);
  model.position.set(x,y,z);
  model.rotation.y = yaw;
  model.traverse(node => {
    if (!node.isMesh) return;
    node.castShadow = node.receiveShadow = true;
  });
  parent.add(model);
  return model;
}

const figurines = [
  ["figurine_corgi", -3.26, -8.62, .34],
  ["figurine_barkbq", 3.52, -8.24, -.46],
  ["figurine_waffle", -5.98, 2.89, .21],
  ["figurine_booklava", 5.96, 1.78, -.26],
];

export function placeMiniature(parent, assets) {
  const town = placeWorldAsset(parent,assets.town_bakery_hills,0,0,0);
  const shop = placeWorldAsset(parent,assets.bakery_shop,-7.02,0,1.36,.08);
  shop.scale.setScalar(.56);
  const counter = placeWorldAsset(shop,assets.counter_bakery,0,1.05,.45);
  counter.scale.setScalar(.63);
  for (const [id,x,z,yaw] of figurines) placeWorldAsset(parent, assets[id], x,0,z,yaw);
  return town;
}

export async function installPreview() {
  const TH = window.TabletopHole;
  const game = window.__th.game;
  const view = window.__th.view;
  const manifest = await fetch(new URL("../models.json",import.meta.url)).then(res => res.json());
  const assets = await loadWorld(manifest);
  const scenery = new THREE.Group();
  view.root.add(scenery);
  const { w,h } = game.level.table;
  const counter = placeWorldAsset(scenery,assets.counter_bakery,0,0,0);
  counter.scale.set(w/9,1,h/14);

  // Match the game's stencil state and transfer the prototype board planes'
  // job to the detailed board only when the town opens.
  if (game.level.town) {
    const townProps = new THREE.Group();
    scenery.add(townProps);
    const town = placeMiniature(townProps,assets);
    town.traverse(object => {
      if (!object.isMesh) return;
      object.castShadow = false;
      object.material = object.material.clone();
      Object.assign(object.material, {
        stencilWrite:true, stencilRef:1, stencilFunc:THREE.NotEqualStencilFunc,
        stencilFail:THREE.KeepStencilOp, stencilZFail:THREE.KeepStencilOp,
        stencilZPass:THREE.KeepStencilOp,
      });
    });
    const foundations = view.root.children.filter(mesh =>
      mesh.isMesh && ((mesh.geometry.type === "PlaneGeometry" && mesh.position.y < -0.01) ||
        (mesh.geometry.type === "PlaneGeometry" && mesh.position.y < -.9)));
    const refresh = () => {
      const opened = game.stage > 0;
      counter.visible = !opened;
      townProps.visible = opened;
      for (const mesh of foundations) mesh.visible = !opened;
    };
    const frame = view.frame.bind(view);
    view.frame = (current,dt) => {
      if (current === game) refresh();
      return frame(current,dt);
    };
    refresh();
  }
  // Confirm every existing gameplay type loaded. Fixtures are visual-only and
  // use no physics or campaign changes in this proof.
  const missing = Object.keys(TH.PROPS).filter(id => !view.models[id]);
  if (missing.length) throw new Error(`Missing game models: ${missing.join(", ")}`);
  return Object.keys(view.models).length;
}
