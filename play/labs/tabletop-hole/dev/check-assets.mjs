/* Run with Node 22+: node dev/check-assets.mjs [--batch a|b|c|d|e] */
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { Box3, Matrix4, Quaternion, Vector3 } from "../vendor/three.module.min.js";

const args = process.argv.slice(2);
const batch = args[1] ?? "e";
if (args.length && (args.length !== 2 || args[0] !== "--batch" || !["a","b","c","d","e"].includes(batch))) {
  console.error("Usage: node dev/check-assets.mjs [--batch a|b|c|d|e]");
  process.exit(1);
}

const require = createRequire(import.meta.url);
const TH = require("../engine.js");
const orderItems = new Set([...TH.LEVELS,...Object.values(TH.PAID_LEVELS).flat()].flatMap(level => Object.keys(level.order || {})));
globalThis.window = { TabletopHole: TH };
const gameDir = new URL("../",import.meta.url);
const manifest = JSON.parse(await readFile(new URL("models.json",gameDir)));
globalThis.TabletopHoleBundle = { manifest, files:{} };
const { View } = await import("../render3d.js");
const fallback = { models:{},geoms:new Map() };
const batchA = { crumb:150, strawberry:400, cookie:400, soda:400, mug:1200, toaster:2500 };
const tiers = {
  150: "sprinkle chip blueberry sugar raspberry popcorn",
  400: "egg macaron cupcake scone donut muffin croissant golden lime pretzel",
  1200: "jam cream butter teapot loaf cake bowl pin flowers barrel crate lamp hay bench bush fence boat lighthouse float_crate honeypot chilli pepper_crate tea_case",
  2500: "oak cottage windmill grill pepper_stall",
  6000: "tuktuk van monster",
};
const budgets = new Map(Object.entries(batchA));
for (const [limit, ids] of Object.entries(tiers)) {
  for (const id of ids.split(" ")) budgets.set(id, Number(limit));
}
for (const id of ["corgi","barkbq","waffle","booklava"]) budgets.set("figurine_"+id,4500);
const fittedProps = {
  wooden_spoon:400, saucepan:1200, flour_sack:1200, stool:1200, bread_basket:1200,
  kitchen_table:1200, oven:2500, fridge:2500, cookie:400, scone:400, muffin:400,
  bait_bucket:400, bollard:400, fish_crate:1200, lobster_pot:1200, deckchair:1200,
  parasol:1200, ice_cream_cart:2500, ticket_hut:2500, melon:400, market_stool:400,
  spice_sack:400, cafe_table:1200, lantern_post:1200, hand_cart:1200, scooter:1200, noodle_stall:2500,
  shell:150, lemon:150, oyster:400, fish_chips:400, ships_bell:400, buoy:400, rope_coil:400, lifebuoy:1200,
  nacho:150, hot_sauce:400, spice_jar:400, taco:400, corn:400, paper_lantern:400, skewer:400, pepper_wreath:1200,
  pickup_whisk:400, pickup_syrup:400, toy_ant:400, toy_crab:1200, toy_truck:2500,
};
const christmasProps = {
  gingerbread:250, candy_cane:200, carrot:400, milk:400, bauble:250, gift_small:200,
  gift_large:500, toy_train:2500, armchair:1200, xmas_tree:4000,
};
budgets.set("cake_board",2500);
for (const [id,limit] of Object.entries(christmasProps)) budgets.set(id,limit);
for (const [id,limit] of Object.entries(fittedProps)) budgets.set(id,limit);
const places = {
  layer_supper_tray: { width:6, depth:8, bottom:-.35, top:.10, limit:2500, seasonal:true },
  place_christmas: { width:16, depth:22, bottom:-.32, top:3, limit:8000, seasonal:true, room:true },
  layer_cake_board: { width:6, depth:6, bottom:-.35, top:.10, limit:2500 },
  layer_tray: { width:6, depth:8, bottom:-.35, top:.10, limit:2500 },
  layer_tea_table: { width:6, depth:8, bottom:-.35, top:.10, limit:2500 },
  layer_popcorn_cart: { width:6, depth:8, bottom:-.35, top:.10, limit:2500 },
  place_kitchen: { width:16, depth:22, bottom:-.243, top:2.65, limit:8000, edge:[-7.7,-9.20] },
  place_pier: { width:16, depth:22, bottom:-.725, top:.87, limit:8000, edge:[-6.34,-10.42] },
  place_market: { width:16, depth:22, bottom:-.368, top:2.38, limit:8000, edge:[-7.61,-9.33] },
};
let updateBytes = 0;
let christmasBytes = 0;
const legacy = new Map([
  ["cottage", "../snack-haul/assets/models/props/cottage.glb"],
  ["windmill", "../snack-haul/assets/models/props/windmill.glb"],
  ["oak", "../snack-haul/assets/models/props/oak.glb"],
  ["tuktuk", "../snack-haul/assets/models/trucks/truck_tuktuk.glb"],
  ["van", "assets/models/truck_van.glb"],
  ["monster", "assets/models/truck_monster.glb"],
  ["boat", "assets/models/boat.glb"],
]);
const errors = [];
const totals = new Map();
let dioramaTriangles = 0;
let worldTriangles = 0;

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

function inspect(data, { keepClear = false, rotY = 0, tint = false, separateSails = false, rimModel, checkVertex } = {}) {
  const file = decodeGlb(data);
  const { gltf } = file;
  const scene = gltf.scenes?.[gltf.scene ?? 0];
  check(scene?.nodes?.length, "missing mesh scene");
  const bounds = new Box3();
  let triangles = 0;
  let neutralGlaze = false;
  let sails = false;
  const rimNodes = new Set();
  let aperture = Infinity;
  let outside = 0;
  let sole = Infinity;
  function visit(index, parent, ancestors, sailPart = false) {
    check(!ancestors.has(index), "cyclic node hierarchy");
    const node = gltf.nodes?.[index];
    check(node && node.camera === undefined && node.skin === undefined && !node.weights,
      "invalid scene node");
    const transform = parent.clone().multiply(nodeMatrix(node));
    if (separateSails && node.name === "sails") {
      check(!sails && node.children?.length, "sails must have a dedicated pivot node");
      const pivot = new Vector3().setFromMatrixPosition(transform);
      check(Math.abs(pivot.x) < .01 && pivot.y > 2 && pivot.y < 4 && pivot.z > 1, "sail pivot is off the hub");
      sails = true;
      sailPart = true;
    }
    if (rimModel && ["eye_l","eye_r","brow_l","brow_r","lip"].includes(node.name)) {
      check(!rimNodes.has(node.name) && node.children?.some(child => gltf.nodes[child]?.mesh !== undefined),
        `${node.name} must have a dedicated pivot and child geometry`);
      rimNodes.add(node.name);
    }
    if (node.mesh !== undefined) {
      const mesh = gltf.meshes?.[node.mesh];
      check(mesh?.primitives?.length && !mesh.weights, "missing mesh or unexpected morph weights");
      for (const primitive of mesh.primitives) {
        check((primitive.mode ?? 4) === 4 && !primitive.targets, "expected static triangles");
        const attrs = primitive.attributes;
        const pos = attribute(file, attrs.POSITION, ["VEC3"]);
        const normal = attribute(file, attrs.NORMAL, ["VEC3"]);
        const color = attribute(file, attrs.COLOR_0, ["VEC3","VEC4"]);
        check(pos.componentType === 5126 && normal.componentType === 5126 && normal.count === pos.count &&
          color.count === pos.count && (color.componentType === 5126 || color.normalized),
          "expected float positions, normals and a valid COLOR_0 on every vertex");
        const vertices = Array.from({length:pos.count}, (_,i) => {
          const vertex = new Vector3(pos.value(i,0),pos.value(i,1),pos.value(i,2)).applyMatrix4(transform);
          check(vertex.toArray().every(Number.isFinite), "invalid transformed position");
          if (!sailPart) bounds.expandByPoint(vertex);
          checkVertex?.(vertex);
          if (rimModel && node.name === rimModel) {
            const radius = Math.hypot(vertex.x,vertex.z);
            if (vertex.y < .13) aperture = Math.min(aperture,radius);
            outside = Math.max(outside,radius);
            sole = Math.min(sole,vertex.y);
          }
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
    for (const child of node.children || []) visit(child,transform,next,sailPart);
  }
  for (const index of scene.nodes) visit(index,new Matrix4().makeRotationY(rotY),new Set());
  check(triangles > 0, "empty mesh");
  if (tint) check(neutralGlaze, "no unoccluded pure-white vertices for tinting");
  if (separateSails) check(sails, "windmill has no separate sails node");
  if (rimModel) {
    check(rimNodes.size === 5, "expected separate eye, brow and lip nodes");
    check(Math.abs(aperture-1) <= .0001 && Math.abs(outside-1.12) <= .025 && Math.abs(sole) <= .0002,
      `rim dimensions out of range (${aperture.toFixed(4)} inner / ${outside.toFixed(4)} outer / ${sole.toFixed(4)} y)`);
  }
  return { triangles,bounds };
}

function checkFootprint(id, bounds, entry) {
  const prop = TH.PROPS[id];
  const size = bounds.getSize(new Vector3());
  const expected = prop.shape === "circle" ? 1 : prop.w/prop.h;
  const ratio = size.x/size.z;
  check(Math.abs(ratio/expected-1) <= .15, `footprint ratio ${ratio.toFixed(3)} is outside ±15% of ${expected.toFixed(3)}`);
  const center = bounds.getCenter(new Vector3());
  const sole = id === "cake_board" ? -.35 : 0;
  check(Math.abs(center.x) <= size.x*.015 && Math.abs(center.z) <= size.z*.015 &&
    Math.abs(bounds.min.y - sole) <= Math.max(.0002, size.y*.01) && (entry.groundY ?? 0) === sole,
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
const tinted = new Set(["mug","sprinkle","macaron","cupcake","teapot","bowl","flowers","cottage","bauble","gift_small","gift_large"]);
if (batch !== "a") {
  for (const id of Object.keys(TH.PROPS)) {
    if (id !== "cake_board" && TH.PROPS[id].special === "model") continue; // Layer scenery renders the miniature.
    let expected = `assets/models/${id}.glb`;
    if (id === "cake_board") expected = manifest.places?.layer_cake_board;
    else if (id === "lighthouse") expected = "assets/models/lighthouse_harbour.glb";
    else if (legacy.has(id) && (id === "tuktuk" || manifest.models[id]?.paidWorld)) expected = legacy.get(id);
    if (manifest.models[id]?.file !== expected) errors.push(`${id}: expected manifest entry ${expected}`);
  }
}
for (const [id,entry] of Object.entries(manifest.models)) {
  await validated(id,entry.file,(data) => {
    check(TH.PROPS[id] && budgets.has(id),"ID has no engine prop or triangle budget");
    const { triangles,bounds } = inspect(data,{
      rotY:entry.rotY, tint:tinted.has(id) && legacy.get(id) !== entry.file,
      separateSails:id === "windmill" && entry.file !== legacy.get(id),
    });
    totals.set(id,triangles);
    const seasonal = Object.hasOwn(christmasProps,id);
    if (seasonal || Object.hasOwn(fittedProps,id)) {
      if (seasonal) christmasBytes += data.length;
      else updateBytes += data.length;
      const prop = TH.PROPS[id];
      const width = prop.shape === "circle" ? prop.r * 2 : prop.w;
      const depth = prop.shape === "circle" ? prop.r * 2 : prop.h;
      const size = bounds.getSize(new Vector3());
      check(Math.abs(size.x - width) < .002 && Math.abs(size.z - depth) < .002 &&
        Math.abs(size.y - prop.height) < .002,"dimensions must match the engine prop");
      check(Math.abs(bounds.min.y) < .0002,"sole must be at y = 0");
    }
    if (budgets.get(id) === 150) check(triangles >= 40, "tiny prop must have at least 40 triangles");
    check(triangles <= budgets.get(id),`${triangles} triangles exceeds ${budgets.get(id)}`);
    let note = "";
    if (legacy.get(id) === entry.file) {
      try { checkFootprint(id,bounds,entry); } catch (error) { note = ` (inherited fitting: ${error.message})`; }
    } else checkFootprint(id,bounds,entry);
    return `${triangles}/${budgets.get(id)} triangles${note}`;
  });
}
for (const [id,{ width,depth,bottom,top,limit,edge,seasonal,room }] of Object.entries(places)) {
  const file = manifest.places?.[id];
  if (file !== `assets/models/${id}.glb`) errors.push(`${id}: expected the named runtime model`);
  await validated(id,file,data => {
    const floor = new Box3();
    const { triangles,bounds } = inspect(data,{
      checkVertex({x,y,z}) {
        if (room) {
          if (Math.abs(y) <= .0002 && x >= -8-.002 && x <= 8+.002 &&
              z >= -11-.002 && z <= 11+.002) floor.expandByPoint(new Vector3(x,y,z));
          if (y > .015+.002) check(x <= -8+.002 || z <= -11+.002,
            "tall Christmas scenery must stay behind the back or left floor edge");
        }
        if (edge && y > .01) {
          check(x <= edge[0]+.002 || z <= edge[1]+.002,"tall scenery must stay on the −x and −z edges");
        }
      },
    });
    const footprint = room ? floor : bounds;
    const size = footprint.getSize(new Vector3());
    const center = footprint.getCenter(new Vector3());
    if (room) check(bounds.min.x >= -8.8-.002 && bounds.min.z >= -12.2-.002 &&
      bounds.max.x <= 8+.002 && bounds.max.z <= 11+.002,"Christmas room exceeds its wall envelope");
    check(Math.abs(size.x - width) < .002 && Math.abs(size.z - depth) < .002 &&
      Math.abs(center.x) < .002 && Math.abs(center.z) < .002,
      "place footprint must be centered at its authored size");
    check(Math.abs(bounds.min.y - bottom) < .002 && bounds.max.y <= top+.002,
      "place exceeds its vertical envelope");
    check(triangles <= limit,`exceeds ${limit} triangles`);
    totals.set(id,triangles);
    if (seasonal) christmasBytes += data.length;
    else updateBytes += data.length;
    return `${triangles}/${limit} triangles, ${width} × ${depth}`;
  });
}
const ovenMouth = "scenery_oven_mouth";
if (manifest.places?.[ovenMouth] !== `assets/models/${ovenMouth}.glb`) errors.push(`${ovenMouth}: expected the named runtime model`);
await validated(ovenMouth,manifest.places?.[ovenMouth],data => {
  const { triangles,bounds } = inspect(data);
  check(triangles <= 1500,"exceeds 1500 triangles");
  check(bounds.min.x >= -4.5 && bounds.max.x <= 4.5 &&
    Math.abs(bounds.min.x + bounds.max.x) < .002 &&
    Math.abs(bounds.min.y) < .002 && bounds.max.z <= .10 && bounds.min.z >= -2,
    "must be centered along the far edge at counter height");
  totals.set(ovenMouth,triangles);
  updateBytes += data.length;
  return `${triangles}/1500 triangles, far counter edge`;
});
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
let bakeryFinish = 0, bakeryDelivery = 0;
for (const id of ["maple","prep","wedding","delivery"]) {
  await validated(`bakery_${id}_finish`,manifest.world1?.[`bakery_${id}_finish`],data => {
    const { triangles } = inspect(data);
    const limit = id === "delivery" ? 2500 : 700;
    check(triangles <= limit,`exceeds ${limit} triangles`);
    if (id === "delivery") bakeryDelivery = triangles;
    else bakeryFinish = Math.max(bakeryFinish,triangles);
    return `${triangles}/${limit} triangles`;
  });
}
await validated("hole_concepts",manifest.proof?.hole_concepts,data => {
  check(data.length >= 33 && data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) &&
    data.toString("ascii",12,16) === "IHDR", "invalid PNG header");
  const dimensions = [data.readUInt32BE(16),data.readUInt32BE(20)];
  check(dimensions.every(n => n >= 1000), "concept sheet is too small for the three reviews");
  return `${dimensions.join(" × ")} PNG`;
});

function webp(data, width, height, limit, transparent = false) {
  check(data.length < limit && data.length >= 30 && data.toString("ascii",0,4) === "RIFF" &&
    data.toString("ascii",8,12) === "WEBP" && data.readUInt32LE(4)+8 === data.length,
    "expected a WebP within its byte budget");
  const format = data.toString("ascii",12,16);
  let actualWidth, actualHeight, alpha = false;
  if (format === "VP8X") {
    actualWidth = data.readUIntLE(24,3)+1;
    actualHeight = data.readUIntLE(27,3)+1;
    alpha = Boolean(data[20] & 0x10);
    check(!(data[20] & 0x02), "animated WebP is outside the Batch B contract");
  } else if (format === "VP8 ") {
    check(data.subarray(23,26).equals(Buffer.from([0x9d,0x01,0x2a])), "invalid VP8 frame");
    actualWidth = data.readUInt16LE(26) & 0x3fff;
    actualHeight = data.readUInt16LE(28) & 0x3fff;
  } else {
    check(format === "VP8L" && data[20] === 0x2f, "unknown WebP encoding");
    const bits = data.readUInt32LE(21);
    actualWidth = (bits & 0x3fff)+1;
    actualHeight = ((bits >>> 14) & 0x3fff)+1;
    alpha = Boolean(bits & 0x10000000);
  }
  check(actualWidth === width && actualHeight === height && (!transparent || alpha),
    `expected ${width} × ${height}${transparent ? " with alpha" : ""}`);
  return `${width} × ${height} WebP${alpha ? " with alpha" : ""}`;
}

if (batch !== "a") {
  for (const [id, budget, dimensions, tolerance] of [
    ["town_bakery_hills",8000,[26,38],.015], ["bakery_shop",6000,[8,12],.08],
    ...["corgi","barkbq","waffle","booklava"].map(name => [`figurine_${name}`,4500,[.72,.66],.02]),
  ]) {
    await validated(id,manifest.world1?.[id],data => {
      const { triangles,bounds } = inspect(data);
      const size = bounds.getSize(new Vector3());
      check(triangles <= budget, `${triangles} triangles exceeds ${budget}`);
      check([size.x,size.z].every((n,i) => Math.abs(n/dimensions[i]-1) <= tolerance),
        "footprint is outside tolerance");
      if (id.startsWith("figurine_")) check(Math.abs(size.y-1.2)<.02 && Math.abs(bounds.min.y)<.002,
        "expected a grounded 1.2-unit figurine");
      if (id === "town_bakery_hills") check(Math.abs(bounds.max.y)<.012, "play surface must sit at y = 0");
      if (!manifest.models[id]) worldTriangles += triangles;
      return `${triangles}/${budget} triangles`;
    });
  }
  await validated("host_mabel",manifest.world1?.host_mabel,data => webp(data,512,512,60000,true));
  await validated("crumb_cellar",manifest.world1?.crumb_cellar,data => webp(data,1024,768,150000));
}

if (["c","d","e"].includes(batch)) {
  const ui = manifest.interface;
  await validated("ui/christmas",ui?.christmas,data => {
    check(ui.christmas === "assets/ui/christmas.webp","unexpected Christmas icon path");
    christmasBytes += data.length;
    return webp(data,128,128,16000,true);
  });
  const icons = ("star_on star_off pause play restart home settings sound_on sound_off vibe_on vibe_off " +
    "graphics lock clock golden size frenzy soda target back next skins stickers daily blitz zen full_game " +
    "world_bakery world_harbour world_chilli").split(" ");
  let iconBytes = 0;
  for (const id of icons) {
    await validated(`ui/${id}`,ui?.icons && `${ui.icons}${id}.webp`,data => {
      iconBytes += data.length;
      return webp(data,128,128,16000,true);
    });
  }
  if (iconBytes >= 1000000) errors.push(`Interface icons total ${iconBytes} bytes, limit 1 MB`);
  console.log(`Interface icons: ${icons.length} / ${iconBytes} bytes`);
  for (const id of orderItems) {
    await validated(`ingredient_${id}`,`assets/ui/ingredient_${id}.webp`,data => webp(data,72,72,6000,true));
  }
  await validated("title_logo",ui?.title_logo,data => webp(data,1200,600,120000,true));
  await validated("menu_bg",ui?.menu_bg,data => webp(data,1080,1920,200000));
  await validated("world_bakery_map",ui?.world_bakery_map,data => webp(data,900,300,120000));
}

if (["c","d","e"].includes(batch)) {
  for (const [id,width,height,limit,alpha] of [
    ...["whisk","syrup","gold_plate","map_pin","map_pin_done"].map(id => [id,128,128,16000,true]),
    ["full_game",1200,600,120000,false], ["eat_it_all",900,440,120000,false],
  ]) {
    const path = manifest.interface?.[id];
    await validated(id,path,data => {
      check(path === `assets/${alpha ? "ui" : "art"}/${id}.webp`,"unexpected image path");
      updateBytes += data.length;
      return webp(data,width,height,limit,alpha);
    });
  }
}

if (batch === "d" || batch === "e") {
  const legacyIds = "classic crumb berry mint choc sprinkle honey chilli night frost toast picnic golden".split(" ");
  const rewardIds = "waffle jam rope lime lantern pie feast patchwork".split(" ");
  const seasonalIds = ["candy_cane","santa","elf"];
  const ids = [...legacyIds,...rewardIds,...seasonalIds];
  if (Object.keys(manifest.skins || {}).length !== ids.length) errors.push(`expected ${ids.length} skin entries`);
  for (const id of ids) {
    const seasonal = seasonalIds.includes(id);
    const limit = seasonal ? 1300 : 1500;
    const item = manifest.skins?.[id];
    const stem = `rim_${id}`;
    await validated(stem,item?.model,data => {
      check(item.model === `assets/models/${stem}.glb`,"unexpected skin model path");
      const { triangles } = inspect(data,{rimModel:stem});
      check(triangles <= limit,`${triangles} triangles exceeds ${limit}`);
      if (seasonal) christmasBytes += data.length;
      if (rewardIds.includes(id)) updateBytes += data.length;
      return `${triangles}/${limit} triangles, 1-unit aperture, five rig nodes`;
    });
    await validated(`skin_${id}`,item?.icon,data => {
      check(item.icon === `assets/ui/skin_${id}.webp`,"unexpected skin icon path");
      if (seasonal) christmasBytes += data.length;
      if (rewardIds.includes(id)) updateBytes += data.length;
      return webp(data,128,128,16000,true);
    });
  }
}

if (batch === "e") {
  const { verifyAudio } = await import("./check-audio.mjs");
  const audioBytes = await verifyAudio(manifest.audio,validated,errors,gameDir);
  updateBytes += audioBytes.updateBytes;
  christmasBytes += audioBytes.christmasBytes;
  console.log(`Christmas assets: ${christmasBytes} / 600,000 bytes`);
  if (christmasBytes > 600000) errors.push(`Christmas assets use ${christmasBytes} bytes of the 600,000-byte budget`);
  console.log(`Version 1.2 assets: ${updateBytes} / 2,500,000 bytes`);
  if (updateBytes > 2500000) errors.push(`Version 1.2 assets use ${updateBytes} bytes of the 2,500,000-byte budget`);
}

const paidScenery = {};
for (const world of Object.keys(TH.PAID_LEVELS)) {
  const counts = paidScenery[world] = {};
  for (const [kind,limit] of [["counter",12000],["board",8000]]) {
    await validated(`${world}_${kind}`,manifest.worlds?.[world]?.[kind],data => {
      const { triangles } = inspect(data);
      counts[kind] = triangles;
      check(triangles <= limit,`exceeds ${limit} triangles`);
      return `${triangles}/${limit} triangles`;
    });
  }
  await validated(`host_${world}`,`assets/art/host_${world}.webp`,data => webp(data,384,384,45000));
  await validated(`map_${world}`,`assets/art/world_${world}_map.webp`,data => webp(data,900,440,150000));
}
await validated("ridge_counter_night",manifest.worlds?.ridge?.counter_night,data => {
  const { triangles } = inspect(data);
  check(triangles <= 12000,"exceeds 12,000 triangles");
  paidScenery.ridge.night = triangles;
  return `${triangles}/12000 triangles`;
});
for (const id of ["honeypot","float_crate","tea_case","lighthouse_harbour","popcorn","chilli","pepper_crate","grill"]) {
  await validated(`sticker_${id}`,`assets/art/sticker_${id}.webp`,data => webp(data,256,256,20000,true));
}

const fallbackTypes = Object.keys(TH.PROPS).filter(id => !manifest.models[id]);
if (fallbackTypes.length) console.log(`Code-built props (${fallbackTypes.length}): ${fallbackTypes.join(", ")}`);
const layeredScenery = {
  "bakery-counter":dioramaTriangles+bakeryFinish,
  "bakery-town":worldTriangles+bakeryDelivery,
  "harbour-town":paidScenery.harbour.board,
  "ridge-town":paidScenery.ridge.board,
};
for (const level of [...TH.LEVELS,...Object.values(TH.PAID_LEVELS).flat(),...Object.values(TH.BLITZ),TH.EAT_IT_ALL,TH.CHRISTMAS]) {
  let triangles = 0;
  const { props } = TH.createGame({ level });
  for (const { type } of props) {
    if (level.layers && TH.PROPS[type].special === "model") continue;
    const geometry = totals.has(type) ? null : View.prototype.geometry.call(fallback,type);
    triangles += totals.get(type) ?? (geometry.index?.count ?? geometry.attributes.position.count)/3;
  }
  const scenery = paidScenery[level.world];
  const counter = (level.night ? scenery?.night : scenery?.counter) ?? dioramaTriangles + bakeryFinish;
  const board = scenery?.board ?? worldTriangles + bakeryDelivery;
  const sceneryTriangles = level.layers ? [level,...level.layers].reduce((total,place) =>
    total + (layeredScenery[place.art] ?? totals.get(place.art) ?? 0) + (place.oven ? totals.get(ovenMouth) : 0),0)
    : counter + (level.town ? board : 0);
  // The edible miniature draws a second copy of the tray mesh after the reveal.
  const miniatureTriangles = level.christmas ? (totals.get("layer_supper_tray") ?? 0) : 0;
  const withBackdrop = triangles + sceneryTriangles + miniatureTriangles;
  console.log(`${level.id}: ${props.length} props / ${triangles} triangles / ${withBackdrop} with scenery allowance`);
  if (withBackdrop >= 150000) errors.push(`${level.id}: ${withBackdrop} triangles reaches the 150,000-triangle cap`);
}

if (errors.length) {
  console.error(`Batch ${batch.toUpperCase()} failed:\n- ${errors.join("\n- ")}`);
  process.exitCode = 1;
} else console.log(`Batch ${batch.toUpperCase()} passed.`);
