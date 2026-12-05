/* Run with Node 22+: node dev/check-assets.mjs [--batch a] */
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { Box3, Matrix4, Quaternion, Vector3 } from "../vendor/three.module.min.js";

const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== "--batch" || args[1] !== "a")) {
  console.error("Usage: node dev/check-assets.mjs [--batch a]");
  process.exit(1);
}

const require = createRequire(import.meta.url);
const TH = require("../engine.js");
globalThis.window = { TabletopHole: TH };
const { View } = await import("../render3d.js");
const fallback = { models: {}, geoms: new Map() };
const gameDir = new URL("../", import.meta.url);
const manifest = JSON.parse(await readFile(new URL("models.json", gameDir)));
const batchA = { crumb:150, strawberry:400, cookie:400, soda:400, mug:1200, toaster:2500 };
const tiers = {
  150: "sprinkle chip blueberry sugar raspberry",
  400: "egg macaron cupcake scone donut muffin croissant golden",
  1200: "jam cream butter teapot loaf cake bowl pin flowers barrel crate lamp hay bench bush fence",
  2500: "oak cottage windmill",
  6000: "tuktuk",
};
const budgets = new Map(Object.entries(batchA));
for (const [limit, ids] of Object.entries(tiers)) {
  for (const id of ids.split(" ")) budgets.set(id, Number(limit));
}
const legacy = new Map([
  ["cottage", "../snack-haul/assets/models/props/cottage.glb"],
  ["windmill", "../snack-haul/assets/models/props/windmill.glb"],
  ["oak", "../snack-haul/assets/models/props/oak.glb"],
  ["tuktuk", "../snack-haul/assets/models/trucks/truck_tuktuk.glb"],
]);
const errors = [];
const totals = new Map();
let dioramaTriangles = 0;

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function decodeGlb(data) {
  check(data.length >= 28 && data.toString("ascii",0,4) === "glTF" &&
    data.readUInt32LE(4) === 2 && data.readUInt32LE(8) === data.length, "invalid GLB 2.0 header");
  const jsonEnd = 20+data.readUInt32LE(12);
  check(jsonEnd+8 <= data.length && data.toString("ascii",16,20) === "JSON" &&
    data.toString("ascii",jsonEnd+4,jsonEnd+8) === "BIN\0" &&
    jsonEnd+8+data.readUInt32LE(jsonEnd) === data.length, "expected one JSON and one BIN chunk");
  const gltf = JSON.parse(data.toString("utf8",20,jsonEnd));
  check(gltf.asset?.version === "2.0", "expected glTF 2.0");
  check(gltf.buffers?.length === 1 && !gltf.buffers[0].uri &&
    gltf.buffers[0].byteLength <= data.length-jsonEnd-8, "expected an embedded binary buffer");
  for (const field of ["animations","skins","cameras","textures","images","samplers"]) {
    check(!gltf[field]?.length, `unexpected ${field}`);
  }
  const serialized = JSON.stringify(gltf);
  check(!/KHR_draco_mesh_compression|EXT_meshopt_compression|KHR_texture_basisu|KHR_lights_punctual|\.ktx2/i.test(serialized),
    "unsupported compression, texture format, or scene light");
  return { gltf, bin:data.subarray(jsonEnd+8) };
}

const component = {
  5120: { bytes:1, read:"readInt8", max:127 },
  5121: { bytes:1, read:"readUInt8", max:255 },
  5122: { bytes:2, read:"readInt16LE", max:32767 },
  5123: { bytes:2, read:"readUInt16LE", max:65535 },
  5125: { bytes:4, read:"readUInt32LE", max:4294967295 },
  5126: { bytes:4, read:"readFloatLE", max:1 },
};
const elements = { SCALAR:1,VEC2:2,VEC3:3,VEC4:4 };

function attribute({ gltf, bin }, index, allowed) {
  const accessor = gltf.accessors?.[index];
  check(accessor && allowed.includes(accessor.type) && !accessor.sparse &&
    Number.isInteger(accessor.count) && accessor.count > 0, "missing or invalid accessor");
  const view = gltf.bufferViews?.[accessor.bufferView];
  const format = component[accessor.componentType];
  check(view && view.buffer === 0 && format, "invalid accessor buffer");
  const size = format.bytes*elements[accessor.type];
  const stride = view.byteStride ?? size;
  const start = (view.byteOffset ?? 0)+(accessor.byteOffset ?? 0);
  const end = start+(accessor.count-1)*stride+size;
  check(start >= 0 && stride >= size && end <= bin.length &&
    end <= (view.byteOffset ?? 0)+view.byteLength, "accessor exceeds its binary buffer view");
  return {
    ...accessor,
    value(i, element = 0) {
      const value = bin[format.read](start+i*stride+element*format.bytes);
      return accessor.normalized ? Math.max(-1,value/format.max) : value;
    },
  };
}

function nodeMatrix(node) {
  if (node.matrix) return new Matrix4().fromArray(node.matrix);
  return new Matrix4().compose(
    new Vector3().fromArray(node.translation || [0,0,0]),
    new Quaternion().fromArray(node.rotation || [0,0,0,1]),
    new Vector3().fromArray(node.scale || [1,1,1]),
  );
}

function inspect(data, { keepClear = false, rotY = 0, tint = false } = {}) {
  const file = decodeGlb(data);
  const { gltf } = file;
  const scene = gltf.scenes?.[gltf.scene ?? 0];
  check(scene?.nodes?.length, "missing mesh scene");
  const bounds = new Box3();
  let triangles = 0;
  let neutralGlaze = false;
  function visit(index, parent, ancestors) {
    check(!ancestors.has(index), "cyclic node hierarchy");
    const node = gltf.nodes?.[index];
    check(node && node.camera === undefined && node.skin === undefined && !node.weights,
      "invalid scene node");
    const transform = parent.clone().multiply(nodeMatrix(node));
    if (node.mesh !== undefined) {
      const mesh = gltf.meshes?.[node.mesh];
      check(mesh?.primitives?.length && !mesh.weights, "missing mesh or unexpected morph weights");
      for (const primitive of mesh.primitives) {
        check((primitive.mode ?? 4) === 4 && !primitive.targets, "expected static triangles");
        const attrs = primitive.attributes;
        const pos = attribute(file, attrs.POSITION, ["VEC3"]);
        const normal = attribute(file, attrs.NORMAL, ["VEC3"]);
        const color = attribute(file, attrs.COLOR_0, ["VEC3","VEC4"]);
        check(pos.componentType === 5126 && normal.count === pos.count &&
          color.count === pos.count && (color.componentType === 5126 || color.normalized),
          "expected float positions, normals and a valid COLOR_0 on every vertex");
        const vertices = Array.from({length:pos.count}, (_,i) => {
          const vertex = new Vector3(pos.value(i,0),pos.value(i,1),pos.value(i,2)).applyMatrix4(transform);
          check(vertex.toArray().every(Number.isFinite), "invalid transformed position");
          bounds.expandByPoint(vertex);
          return vertex;
        });
        if (tint) {
          const factor = gltf.materials?.[primitive.material]?.pbrMetallicRoughness?.baseColorFactor || [1,1,1,1];
          for (let i=0; i<color.count; i++) {
            const rgb = [0,1,2].map(channel => color.value(i,channel)*factor[channel]);
            if (rgb.every(channel => channel >= .99)) neutralGlaze = true;
          }
        }
        const indices = primitive.indices === undefined ? null : attribute(file,primitive.indices,["SCALAR"]);
        check(!indices || ([5121,5123,5125].includes(indices.componentType) && !indices.normalized),
          "invalid triangle index type");
        const count = indices?.count ?? pos.count;
        check(count % 3 === 0, "non-triangular primitive");
        for (let i=0; i<count; i+=3) {
          const points = indices ? [0,1,2].map(offset => vertices[indices.value(i+offset)]) : vertices.slice(i,i+3);
          check(points.every(Boolean), "index outside POSITION accessor");
          if (keepClear) {
            // Each architectural part is laid out beyond one of the four table edges.
            check(points.every(p => p.x <= -4.5+.002) || points.every(p => p.x >= 4.5-.002) ||
              points.every(p => p.z <= -7+.002) || points.every(p => p.z >= 7-.002),
            "arch drawing intersects the 9 × 14 play rectangle");
          }
        }
        triangles += count/3;
      }
    }
    const next = new Set([...ancestors,index]);
    for (const child of node.children || []) visit(child,transform,next);
  }
  for (const index of scene.nodes) visit(index,new Matrix4().makeRotationY(rotY),new Set());
  check(triangles > 0, "empty mesh");
  if (tint) check(neutralGlaze, "no unoccluded pure-white glaze vertices for tinting");
  return { triangles,bounds };
}

function checkFootprint(id, bounds, entry) {
  const prop = TH.PROPS[id];
  const size = bounds.getSize(new Vector3());
  const expected = prop.shape === "circle" ? 1 : prop.w/prop.h;
  const ratio = size.x/size.z;
  check(Math.abs(ratio/expected-1) <= .15, `footprint ratio ${ratio.toFixed(3)} is outside ±15% of ${expected.toFixed(3)}`);
  const center = bounds.getCenter(new Vector3());
  check(Math.abs(center.x) <= size.x*.015 && Math.abs(center.z) <= size.z*.015 &&
    Math.abs(bounds.min.y) <= Math.max(.0002, size.y*.01) && (entry.groundY ?? 0) === 0,
    "pivot must be centered at the sole of the prop");
}

async function validated(id, file, verify) {
  try {
    check(typeof file === "string" && file.length, "missing path in models.json");
    const data = await readFile(new URL(file, gameDir));
    const info = await verify(data);
    console.log(`OK ${id.padEnd(16)} ${info} / ${data.length} bytes`);
  } catch (error) {
    errors.push(`${id} (${file ?? "unlisted"}): ${error.message}`);
  }
}

for (const id of Object.keys(batchA)) {
  if (manifest.models[id]?.file !== `assets/models/${id}.glb`) errors.push(`${id}: expected Batch A model in models.json`);
}
for (const [id,entry] of Object.entries(manifest.models)) {
  await validated(id,entry.file,(data) => {
    check(TH.PROPS[id] && budgets.has(id),"ID has no engine prop or triangle budget");
    const { triangles,bounds } = inspect(data,{ rotY:entry.rotY,tint:id === "mug" });
    totals.set(id,triangles);
    if (id === "crumb") check(triangles >= 40, "crumb must have at least 40 triangles");
    check(triangles <= budgets.get(id),`${triangles} triangles exceeds ${budgets.get(id)}`);
    let note = "";
    if (legacy.get(id) === entry.file) {
      try { checkFootprint(id,bounds,entry); } catch (error) { note = ` (inherited fitting: ${error.message})`; }
    } else checkFootprint(id,bounds,entry);
    return `${triangles}/${budgets.get(id)} triangles${note}`;
  });
}
for (const variant of ["crumb_b","crumb_c"]) {
  await validated(variant,manifest.proof?.[variant],data => {
    const { triangles,bounds } = inspect(data);
    check(triangles >= 40 && triangles <= batchA.crumb, "crumb variant must have 40 to 150 triangles");
    checkFootprint("crumb",bounds,{});
    return `${triangles}/${batchA.crumb} triangles`;
  });
}
await validated("counter_bakery",manifest.proof?.counter_bakery,data => {
  const { triangles } = inspect(data,{ keepClear:true });
  dioramaTriangles = triangles;
  check(triangles <= 12000,"exceeds 12,000 triangles");
  return `${triangles}/12000 triangles, play rectangle clear`;
});
await validated("hole_concepts",manifest.proof?.hole_concepts,data => {
  check(data.length >= 33 && data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) &&
    data.toString("ascii",12,16) === "IHDR", "invalid PNG header");
  const dimensions = [data.readUInt32BE(16),data.readUInt32BE(20)];
  check(dimensions.every(n => n >= 1000), "concept sheet is too small for the three reviews");
  return `${dimensions.join(" × ")} PNG`;
});

const fallbackTypes = Object.keys(TH.PROPS).filter(id => !manifest.models[id]);
console.log(`Code-built until Batch B (${fallbackTypes.length}): ${fallbackTypes.join(", ")}`);
for (const [index,level] of TH.LEVELS.entries()) {
  let triangles = 0;
  const { props } = TH.createGame({ level:index });
  for (const { type } of props) {
    const geometry = totals.has(type) ? null : View.prototype.geometry.call(fallback,type);
    triangles += totals.get(type) ?? (geometry.index?.count ?? geometry.attributes.position.count)/3;
  }
  const withBackdrop = triangles+dioramaTriangles;
  console.log(`${level.id}: ${props.length} props / ${triangles} triangles / ${withBackdrop} with proof diorama`);
  if (withBackdrop >= 150000) errors.push(`${level.id}: ${withBackdrop} triangles reaches the 150,000-triangle cap`);
}

if (errors.length) {
  console.error(`Batch A failed:\n- ${errors.join("\n- ")}`);
  process.exitCode = 1;
} else console.log("Batch A passed.");
