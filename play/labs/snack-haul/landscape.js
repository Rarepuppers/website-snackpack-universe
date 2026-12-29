import * as T from "./vendor/three.module.min.js";
import { texture } from "./assets.js";
const tau = Math.PI * 2;
function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
function finish(group, kit, params = {}) {
  const mesh = new T.Mesh(kit.build(), new T.MeshStandardMaterial({ vertexColors: true, ...params }));
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}
function scatter(world, geo, list, shadows) {
  if (!list.length) return;
  // Split scenery along the road so the camera can cull distant sections.
  const cells = new Map();
  for (const matrix of list) {
    const id = Math.floor(matrix.elements[12] / 24);
    if (!cells.has(id)) cells.set(id, []);
    cells.get(id).push(matrix);
  }
  for (const batch of cells.values()) {
    const mesh = new T.InstancedMesh(
      geo,
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.89, side: T.FrontSide }),
      batch.length,
    );
    batch.forEach((mat, i) => mesh.setMatrixAt(i, mat));
    mesh.castShadow = world.quality.shadows && shadows;
    mesh.receiveShadow = true;
    world.scene.add(mesh);
  }
}
// Bake warm tips and shaded undersides into the foliage vertices.
function shade(kit, floor, range) {
  for (let i = 0; i < kit.pos.length; i += 3) {
    const v = Math.min(1, Math.max(0, (kit.pos[i + 1] - floor) / range));
    const ao = 0.43 + 0.57 * v + 0.13 * kit.nor[i + 1];
    kit.colors[i] *= ao * (0.78 + 0.54 * v);
    kit.colors[i + 1] *= ao;
    kit.colors[i + 2] *= ao + 0.07;
  }
  return kit.build();
}
export function orchard(world, list, Kit, m) {
  // Vary spacing and bake a soft shadow into the grass below each crown.
  for (const t of list) {
    const p = t.elements;
    const shift = 1.8 * Math.sin(p[14] * 0.31 + p[12] * 0.27);
    p[12] += shift;
    p[13] += world.surface(p[12], p[14]) - world.surface(p[12] - shift, p[14]);
    world.orchardBases.push([p[12], p[14], Math.abs(p[5])]);
  }
  const rnd = random(418),
    leaf = new T.IcosahedronGeometry(1, 0),
    fruit = new T.IcosahedronGeometry(1, 0);
  for (let v = 0; v < 3; v++) {
    const kit = new Kit(),
      bark = new T.CylinderGeometry(0.117, 0.226, 3.17, 10);
    kit.add(bark, "#714127", m(0, 1.41, 0));
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4;
      kit.add(
        bark,
        "#804c2a",
        m(0.46 * Math.cos(a), 1.86 + i * 0.15, 0.46 * Math.sin(a), 0, -a, -0.79, 0.62, 0.54, 0.62),
      );
    }
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4,
        d = Math.sqrt(i / 18),
        x = d * 1.23 * Math.cos(a),
        z = d * 1.37 * Math.sin(a),
        y = 4.08 - 1.39 * d * d + rnd() * 0.55;
      const col = new T.Color(["#799f2c", "#acc43b", "#609135"][v]).multiplyScalar(0.61 + rnd() * 0.61);
      kit.add(leaf, col, m(x, y, z, rnd(), a, 0, 0.65 + rnd() * 0.21, 0.72, 0.69));
      for (let j = 0; j < 1; j++) {
        const b = rnd() * tau;
        kit.add(
          leaf,
          col,
          m(x + 0.72 * Math.cos(b), y + rnd() - 0.58, z + 0.72 * Math.sin(b), 0, a, 0, 0.24, 0.27, 0.24),
        );
      }
      if (i > 9 && v !== 2)
        for (let k = 0; k < 2; k++) {
          kit.add(
            fruit,
            k ? "#ffad26" : "#eb3c17",
            m(
              x + 0.63 * Math.cos(a + k * 0.37),
              y - 0.4 + rnd() * 0.3,
              z + 0.63 * Math.sin(a + k * 0.37),
              0,
              a,
              0,
              0.109,
            ),
          );
        }
    }
    scatter(
      world,
      shade(kit, 1.8, 2.56),
      list.filter((_, i) => i % 3 === v),
      true,
    );
  }
}
const maps = [];
function grain(road) {
  if (maps[+road]) return maps[+road];
  const canvas = document.createElement("canvas"),
    s = 384,
    r = random(91);
  canvas.width = canvas.height = s;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  c.fillStyle = road ? "#b57b4e" : "#689439";
  c.fillRect(0, 0, s, s);
  if (road) {
    const g = c.createLinearGradient(0, 0, 0, s);
    for (const [p, color] of [
      [0, "#83603e"],
      [0.08, "#dba464"],
      [0.265, "#ce9255"],
      [0.34, "#b7753e"],
      [0.5, "#db9c5e"],
      [0.66, "#b7753e"],
      [0.735, "#ce9255"],
      [0.92, "#dba464"],
      [1, "#83603e"],
    ])
      g.addColorStop(p, color);
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
  }
  for (let j = 0; j < 4500; j++) {
    const x = r() * s,
      y = r() * s,
      big = j < 240;
    const scale = big ? r() * 32 : r() ** 3 * 3.6 + 0.5;
    c.globalAlpha = big ? 0.038 : 0.09 + r() * 0.2;
    c.fillStyle = road
      ? ["#ffd799", "#713d21", "#ffdea7", "#b66638"][j % 4]
      : ["#ded739", "#ffeb85", "#2a592b", "#384e20"][j % 4];
    c.beginPath();
    c.ellipse(x, y, scale * (road ? 1.85 : 0.54), scale * 0.76, road ? 0 : r() * 3, 0, tau);
    c.fill();
  }
  if (road) {
    for (const y of [127, 257]) {
      for (let i = 0; i < 780; i++) {
        c.fillStyle = i % 5 ? "#602e16" : "#f4cc87";
        c.globalAlpha = 0.032;
        c.fillRect(r() * s - 45, y + (r() + r() - 1) * 56, r() * 94 + 28, 1 + 4 * r());
      }
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 8;
  maps[+road] = map;
  return map;
}
function surfaceDetail(mesh, road, region = false) {
  const geo = mesh.geometry,
    { position: p, color: c, normal: n } = geo.attributes,
    uv = [],
    normals = new Map();
  const key = (i) => Math.round(p.getX(i) * 100) * 50000 + Math.round(p.getZ(i) * 100);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      k = key(i);
    if (!normals.has(k)) normals.set(k, new T.Vector3());
    normals.get(k).add(new T.Vector3().fromBufferAttribute(n, i));
    uv.push(x / (road ? 7 : 6), road ? z / 4.9 + 0.5 : z / 6);
    if (region) {
      const tone =
        0.91 +
        0.086 * Math.cos(0.67 * z + 0.38 * Math.sin(x)) * Math.sin(x * 0.89 + z * 0.33) -
        0.23 * Math.exp(-((Math.abs(z) - 2.88) ** 2) / 0.19);
      c.setXYZ(i, c.getX(i) * tone, c.getY(i) * tone, c.getZ(i) * tone);
      continue;
    }
    const patch =
      Math.sin(x * 0.39 + Math.sin(z * 0.51)) * Math.cos(z * 0.35 + x * 0.15) +
      0.58 * Math.sin(z * 1.15 + x * 0.21);
    const edge = Math.min(1, Math.max(0, (Math.abs(z) - 2.44) * 2.4));
    const shade = (0.98 + 0.1 * patch) * (1 - 0.26 * Math.exp(-((Math.abs(z) - 2.87) ** 2) / 0.13));
    // Strips of grain above the orchard, following the roll of the hillside.
    const field = Math.sin(0.062 * x + 0.27 * Math.sin(z * 0.09) + z * 0.054);
    const wheat = Math.max(0, Math.min(1, (-z - 12) / 16)) * Math.min(1, Math.max(0, field * 6 + 0.21));
    const row = 0.94 + 0.06 * Math.cos(2.4 * x + 0.2 * z);
    if (wheat > 0) {
      c.setXYZ(i, (1.23 + 2.65 * wheat) * shade * row, (1.06 + 0.36 * wheat) * shade * row, 0.73 * shade);
      continue;
    }
    if (road) c.setXYZ(i, 1, 0.96, 0.94);
    else
      c.setXYZ(
        i,
        shade * (1.41 + 0.37 * patch),
        shade * (1.09 + 0.09 * patch) * (0.65 + 0.35 * edge),
        shade * 0.82,
      );
  }
  for (let i = 0; i < p.count; i++) {
    const v = normals.get(key(i)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  if (region) {
    const tex = detailTexture();
    mesh.material.flatShading = false;
    mesh.material.map = tex;
    return;
  }
  const tex = grain(road);
  Object.assign(mesh.material, {
    flatShading: false,
    map: tex,
    bumpMap: tex,
    bumpScale: road ? 0.019 : 0.036,
  });
}
function canopyShade(meadow, trees, start, end) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 2048, 512);
  ctx.scale(1024 / (end - start), 256 / 108);
  for (const [x, z, r] of trees) {
    const u = x - start,
      v = z + 90;
    const shadow = ctx.createRadialGradient(u, v, 0, u, v, 2.5 * r);
    shadow.addColorStop(0, "#393428");
    shadow.addColorStop(0.22, "#766f5e");
    shadow.addColorStop(1, "#ffffff00");
    ctx.fillStyle = shadow;
    ctx.fillRect(u - 3 * r, v - 3 * r, 6 * r, 6 * r);
  }
  const positions = meadow.geometry.attributes.position,
    uv = [];
  for (let i = 0; i < positions.count; i++)
    uv.push((positions.getX(i) - start) / (end - start), 1 - (positions.getZ(i) + 90) / 108);
  meadow.geometry.setAttribute("uv1", new T.Float32BufferAttribute(uv, 2));
  const map = new T.CanvasTexture(canvas);
  map.channel = 1;
  meadow.material.aoMap = map;
  meadow.material.aoMapIntensity = 1.13;
}
export function landscape(world, meadow, road, surface, x0, x1, Kit, m, terrain) {
  canopyShade(meadow, world.orchardBases, x0, x1);
  surfaceDetail(meadow, false);
  surfaceDetail(road, true);
  world.scene.fog = new T.Fog(world.theme.light === "golden" ? "#ffe1ad" : "#cde1d9", 12, 122);
  world.sun.shadow.radius = 3;
  world.sun.color.set(world.theme.light === "golden" ? "#ffcb84" : "#ffe4ba");
  world.sun.intensity *= 1.03;
  const rnd = random(142),
    box = new T.BoxGeometry(),
    bud = new T.OctahedronGeometry(1);
  const fence = new Kit();
  for (const y of [0.375, 0.78]) {
    fence.add(box, "#d5904c", m(0, y, 0, 0, 0, 0, 3.04, 0.123, 0.09));
    fence.add(box, "#ffdd90", m(0, y + 0.064, 0, 0, 0, 0, 3.04, 0.012, 0.092));
  }
  fence.add(box, "#924b26", m(-1.5, 0.43, 0.081, 0, 0, 0, 0.16, 1.37, 0.16));
  fence.add(box, "#ffd998", m(-1.5, 1.055, 0.081, 0, 0, 0, 0.181, 0.1, 0.183));
  for (const y of [0.375, 0.78]) fence.add(bud, "#42372b", m(-1.5, y, 0.17, 0, 0, 0, 0.031));
  const rails = [],
    ends = new Kit();
  const post = (x, y) => {
    ends.add(box, "#904820", m(x, y + 0.44, -3.92, 0, 0, 0, 0.16, 1.37, 0.16));
    ends.add(box, "#ffdf9c", m(x, y + 1.06, -3.92, 0, 0, 0, 0.18, 0.1, 0.18));
  };
  let last;

  for (let x = x0; x < x1; x += 3) {
    if (Math.abs(x - terrain.total) < 6 || world.wetAt(x, -4).k || Math.sin(x * 0.196) < -0.68) continue;
    const a = surface(x, -4),
      b = surface(x + 3, -4);
    if (last !== undefined && x !== last) post(last, surface(last, -4));
    last = x + 3;
    rails.push(m(x + 1.5, (a + b) / 2, -4, 0, 0, Math.atan2(b - a, 3), Math.hypot(b - a, 3) / 3, 1, 1));
  }
  if (last !== undefined) {
    post(last, surface(last, -4));
    finish(world.scene, ends);
  }
  scatter(world, fence.build(), rails, true);
  for (let j = 0; j < 4; j++) {
    const clump = new Kit(),
      instances = [];
    for (let i = 0; i < 7; i++) {
      const x = rnd() - 0.5,
        z = rnd() * 0.53 - 0.25,
        h = 0.13 + 0.24 * rnd();
      clump.add(
        new T.ConeGeometry(0.037, h + 0.15, 3),
        ["#6fa632", "#91b82b", "#c8cd46"][i % 3],
        m(x, h * 0.42, z, 0, rnd(), rnd() - 0.5),
      );
      if (j && i < 2) {
        const y = h + 0.111;
        clump.add(box, "#668824", m(x, y / 2, z, 0, 0, 0, 0.012, y, 0.012));
        for (let k = 0; k < 5; k++)
          clump.add(
            bud,
            ["", "#fff7ce", "#ff5620", "#ffcb12"][j],
            m(x + 0.044 * Math.sin((k * tau) / 5), y + 0.038 * Math.cos((k * tau) / 5), z, 0, 0, 0, 0.037),
          );
        clump.add(bud, "#fc9e17", m(x, y, z + 0.024, 0, 0, 0, 0.032));
      }
    }
    for (let x = x0; x < x1; x += (0.46 + rnd() * 0.66) / world.quality.density) {
      for (const side of [-1, 1]) {
        const z = side * (2.82 + rnd() ** 2 * (side === 1 ? 2.4 : 4));
        if (
          world.wetAt(x, z).k ||
          Math.abs(x - terrain.total) < 5 ||
          (j && (rnd() > 0.4 || Math.cos(x * 0.83 + side + j * 1.7) < 0))
        )
          continue;
        instances.push(
          m(
            x,
            surface(x, z) - 0.02,
            z,
            0,
            rnd() * 0.7 - 0.35,
            0,
            (0.59 + rnd() * 0.75) * (side > 0 ? 0.76 : 1.16),
          ),
        );
      }
    }
    scatter(world, shade(clump, -0.11, 0.43), instances, false);
  }
}

export function lightStage(world, meadow, road, start, end, id, ready) {
  if (world.theme.id !== "bakery" || world.theme.snowy || world.theme.night)
    surfaceDetail(meadow, false, true);
  const prefix =
    world.theme.snowy && world.theme.id === "bakery" && !id.startsWith("winter-") ? "winter-" : "";
  const baked = world.quality.level === 2 && texture("art/finish/" + prefix + id + ".webp", false);
  if (!baked) return;
  baked.colorSpace = T.NoColorSpace;
  baked.flipY = false;
  for (const mesh of [meadow, road]) {
    const p = mesh.geometry.attributes.position,
      uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      uv[i * 2] = (p.getX(i) - start) / (end - start);
      uv[i * 2 + 1] = (p.getZ(i) + 91) / 104;
    }
    mesh.geometry.setAttribute("uv2", new T.BufferAttribute(uv, 2));
    baked.channel = 2;
    ready(baked, () => {
      if (mesh.parent !== world.scene) return;
      mesh.material.aoMap?.dispose();
      mesh.material.aoMap = baked;
      mesh.material.aoMapIntensity = 1.16;
      mesh.material.needsUpdate = true;
    });
  }
}

let detail;
function detailTexture() {
  if (detail) return detail;
  const r = random(17),
    canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fafafa";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3700; i++) {
    ctx.fillStyle = i % 2 ? "#5127102a" : "#2530411d";
    ctx.fillRect(r() * 256, r() * 256, 1 + r() * 2, r() * 1.82);
  }
  detail = new T.CanvasTexture(canvas);
  detail.colorSpace = T.SRGBColorSpace;
  detail.wrapT = detail.wrapS = T.RepeatWrapping;
  return detail;
}
