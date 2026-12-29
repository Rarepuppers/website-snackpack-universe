import * as T from "./vendor/three.module.min.js";
const pi = Math.PI;
// Project a subdivided box onto the surface of a smaller box swept by a sphere.
function panel(w, h, d, r) {
  const g = new T.BoxGeometry(w, h, d, 3, 3, 3);
  const { position: p, normal: n } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const q = new T.Vector3().fromBufferAttribute(p, i);
    const ext = [w, h, d].map((x) => x * 0.5 - r);
    const v = q.clone();
    for (const [k, axis] of ["x", "y", "z"].entries()) {
      const u = (q[axis] * 2) / [w, h, d][k],
        edge = Math.max(0, Math.abs(u) * 1.5 - 0.5);
      v[axis] = Math.sign(u) * (ext[k] + edge * r);
    }
    const a = new T.Vector3(...ext),
      base = v.clone().clamp(a.clone().negate(), a);
    const dir = v.sub(base).normalize();
    base.addScaledVector(dir, r);
    p.setXYZ(i, ...base);
    n.setXYZ(i, ...dir);
  }
  return g;
}
export function coach(root, Kit, m, probe, look, shadows) {
  const coats = new Kit(),
    bright = new Kit(),
    flat = new Kit(),
    glass = new Kit(),
    wood = new Kit();
  const red = look.paint?.[0] || "#bb1b16",
    deep = "#861013",
    ivory = look.paint?.[1] || "#ffedc1",
    steel = "#d5dbe0",
    ink = "#231f23";
  const ball = new T.SphereGeometry(1, 10, 6),
    cube = new T.BoxGeometry();
  function slab(k, c, x, y, z, w, h, d, r = 0, a = 0) {
    k.add(r ? panel(w, h, d, r) : cube, c, r ? m(x, y, z, 0, 0, a) : m(x, y, z, 0, 0, a, w, h, d));
  }
  function bead(k, c, pts, r) {
    const path = new T.CatmullRomCurve3(pts.map((v) => new T.Vector3(...v)));
    k.add(new T.TubeGeometry(path, pts.length * 4, r, 7), c);
  }
  // Steel frame and timber bed at the original floor height.
  slab(flat, ink, 0.13, -0.226, 0, 3.83, 0.19, 1.31, 0.06);
  slab(wood, "#845028", -0.55, 0.024, 0, 2.21, 0.17, 1.82, 0.026);
  for (let j = -4; j <= 4; j++)
    slab(wood, j % 2 ? "#c78541" : "#e2a661", -0.55, 0.125, 0.194 * j, 2.21, 0.042, 0.189, 0.008);

  slab(bright, steel, -1.84, -0.128, 0, 0.16, 0.135, 1.94, 0.06);
  // Rounded cab, split glass and a rolled visor lip.
  slab(coats, red, 1.117, 0.371, 0, 1.24, 0.844, 1.685, 0.149);
  slab(coats, red, 0.607, 1.044, 0, 0.21, 0.975, 1.654, 0.096);
  slab(flat, "#482919", 0.715, 0.875, 0, 0.15, 0.54, 1.39, 0.065);
  slab(flat, "#352629", 1.513, 0.811, 0, 0.246, 0.119, 1.547, 0.052);
  slab(coats, ivory, 1.072, 1.55, 0, 1.252, 0.244, 1.826, 0.119);
  slab(coats, ivory, 1.106, 1.466, 0, 1.337, 0.084, 1.826, 0.04);
  slab(bright, steel, 1.096, 1.429, 0, 1.28, 0.034, 1.8, 0.016);
  slab(glass, "#6293ae", 1.636, 1.094, 0, 0.045, 0.712, 1.552, 0.022, 0.225);
  slab(bright, steel, 1.662, 1.095, 0, 0.028, 0.681, 0.032, 0, 0.225);
  // Bullnose hood with an inset radiator and raised centre rib.
  slab(coats, red, 1.92, 0.43, 0, 0.867, 0.693, 1.462, 0.226);
  slab(coats, red, 1.978, 0.666, 0, 0.68, 0.262, 1.335, 0.124, -0.076);
  slab(bright, steel, 2.014, 0.796, 0, 0.616, 0.029, 0.048, 0.014, -0.077);
  slab(flat, ink, 2.346, 0.395, 0, 0.075, 0.515, 0.859, 0.036);
  for (const s of [-1, 1]) {
    const z = s * 0.851;
    slab(coats, red, 1.609, 1.081, s * 0.783, 0.127, 0.822, 0.139, 0.059, 0.225);
    slab(glass, "#74a2b2", 1.096, 1.097, s * 0.807, 0.823, 0.652, 0.024, 0.011);
    slab(bright, steel, 1.116, 0.764, z, 1.087, 0.041, 0.048, 0.02);
    slab(coats, ivory, 1.11, 0.696, z, 1.09, 0.057, 0.025, 0.012);
    slab(flat, deep, 0.647, 0.472, z, 0.012, 0.527, 0.01);
    slab(flat, deep, 1.525, 0.49, z, 0.012, 0.436, 0.01);
    slab(bright, steel, 0.664, 1.088, s * 0.827, 0.027, 0.637, 0.043);
    slab(bright, steel, 1.506, 1.082, s * 0.831, 0.029, 0.613, 0.021, 0, 0.206);
    slab(bright, steel, 1.469, 0.814, s * 0.849, 0.11, 0.027, 0.02);
    slab(flat, "#301e16", 0.804, 0.615, s * 0.854, 0.226, 0.066, 0.031, 0.015);
    slab(bright, steel, 0.246, -0.181, s * 0.949, 0.572, 0.016, 0.097);
    for (let j = 0; j < 5; j++)
      slab(wood, "#e0a861", -0.56, 0.27 + j * 0.009, s * 0.899, 2.146, 0.004, 0.006);

    slab(bright, steel, 0.803, 0.597, s * 0.883, 0.201, 0.046, 0.078, 0.022);
    slab(flat, ink, 0.11, -0.229, s * 0.906, 0.822, 0.096, 0.245, 0.047);
    slab(bright, steel, 0.11, -0.225, s * 1.03, 0.792, 0.041, 0.024, 0.01);
    slab(coats, red, -0.559, 0.012, s * 0.899, 2.284, 0.282, 0.113, 0.055);
    slab(coats, ivory, -0.581, 0.162, s * 0.91, 2.298, 0.066, 0.113, 0.032);

    for (const x of [-1.1, 1.2]) {
      // Sculpt the compound curve of each mudguard, tapering into the running boards.
      const arch = new T.TorusGeometry(0.704, 0.136, 8, 28, pi);
      const pos = arch.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const a = pos.getX(i),
          b = pos.getY(i),
          c = pos.getZ(i);
        pos.setXYZ(i, a, b * 0.98 + 0.039 * Math.sin(b * 3), c * 1.93);
      }
      arch.computeVertexNormals();
      coats.add(arch, red, m(x, -0.519, s * 0.862));
      bright.add(new T.TorusGeometry(0.626, 0.018, 4, 24, pi), steel, m(x, -0.519, s * 1.078));
      coats.add(new T.TorusGeometry(0.669, 0.022, 4, 24, pi), ivory, m(x, -0.519, s * 1.116));
      flat.add(new T.CircleGeometry(0.604, 42, 0, pi), ink, m(x, -0.519, s * 0.59, 0, s < 0 ? pi : 0));
      for (const dx of [-0.704, 0.704])
        coats.add(ball, red, m(x + dx, -0.519, s * 0.862, 0, 0, 0, 0.136, 0.055, 0.262));
    }
    // Recessed glass lenses, shoulder pods, wing mirrors and indicators.
    coats.add(ball, red, m(1.96, 0.259, s * 0.773, 0, 0, 0, 0.387, 0.251, 0.264));
    bright.add(new T.TorusGeometry(0.16, 0.034, 6, 18), steel, m(2.323, 0.32, s * 0.711, 0, pi / 2));
    flat.add(ball, "#fff1b5", m(2.342, 0.32, s * 0.711, 0, 0, 0, 0.063, 0.148, 0.148));
    flat.add(ball, "#ff8a19", m(2.228, 0.198, s * 0.942, 0, 0, 0, 0.063, 0.046, 0.05));
    bead(
      bright,
      steel,
      [
        [1.552, 0.842, z],
        [1.582, 0.862, 1.039 * s],
        [1.67, 0.945, 1.077 * s],
      ],
      0.019,
    );
    bright.add(ball, steel, m(1.672, 0.968, 1.074 * s, 0, 0, 0, 0.048, 0.11, 0.095));
    for (let i = 0; i < 5; i++)
      slab(flat, "#530f12", 1.794 + i * 0.079, 0.532, s * 0.737, 0.029, 0.148, 0.019, 0, -0.16);
    slab(bright, steel, 2.386, 0.383, 0.414 * s, 0.051, 0.51, 0.04, 0.019);
    slab(bright, steel, 2.452, 0.06, s * 0.59, 0.11, 0.296, 0.104, 0.048);
  }
  for (let j = -3; j <= 3; j++) slab(bright, steel, 2.398, 0.394 + j * 0.069, 0, 0.042, 0.03, 0.824, 0.014);
  bright.add(ball, steel, m(2.236, 0.799, 0, 0, 0, 0, 0.093, 0.048, 0.051));
  slab(bright, steel, 2.374, 0.021, 0, 0.199, 0.151, 1.984, 0.075);
  // Round bakery badge on the cab door.
  coats.add(new T.CircleGeometry(0.174, 24), ivory, m(1.138, 0.485, 0.857));
  coats.add(new T.TorusGeometry(0.159, 0.009, 4, 18), deep, m(1.138, 0.485, 0.864));
  flat.add(ball, "#a3350c", m(1.138, 0.486, 0.868, 0, 0, 0.4, 0.126, 0.068, 0.014));
  for (let j = -1; j <= 1; j++)
    slab(flat, ivory, 1.13 + j * 0.047, 0.498 + j * 0.019, 0.885, 0.013, 0.059, 0.006, 0, 0.71);
  for (const [kit, opts] of [
    [
      coats,
      {
        metalness: 0.29,
        roughness: 0.233,
        ...(probe ? { clearcoat: 0.93, clearcoatRoughness: 0.098 } : {}),
        envMap: probe,
        envMapIntensity: 0.81,
      },
    ],
    [bright, { metalness: 0.91, roughness: 0.174, envMap: probe, envMapIntensity: 1.39 }],
    [
      glass,
      {
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        envMap: probe,
        roughness: 0.08,
        envMapIntensity: 1.35,
      },
    ],
    [flat, { roughness: 0.65 }],
    [wood, { roughness: 0.7 }],
  ]) {
    const Material = probe ? T.MeshPhysicalMaterial : T.MeshStandardMaterial;
    const mesh = new T.Mesh(kit.build(), new Material({ vertexColors: true, ...opts }));
    mesh.castShadow = shadows && kit === coats;
    mesh.receiveShadow = shadows && kit === coats;
    root.add(mesh);
  }
}

import { texture } from "./assets.js";
const tau = Math.PI * 2;
function finish(group, kit, params = {}) {
  const mesh = new T.Mesh(kit.build(), new T.MeshStandardMaterial({ vertexColors: true, ...params }));
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}
function wheelsFor({ wheels }, Kit, m, probe, look, spec, q) {
  const chrome = { roughness: 0.21, metalness: 0.86, envMap: probe, envMapIntensity: 1.09 };
  const red = new T.Color(look.paint?.[0] || "#bd211c"),
    ivory = look.paint?.[1] || "#ffe7ac",
    silver = "#fff6df";
  const box = new T.BoxGeometry(),
    ball = new T.SphereGeometry(1, 7, 5);
  // Turned rims, vent holes, lug nuts and a continuous tyre shoulder.
  const rims = new Kit(),
    caps = new Kit(),
    tyre = new Kit();
  const scale = spec.wheelR * 2,
    offroad = ["buggy", "monster"].includes(spec.id);
  for (const group of wheels)
    for (const w of group.children) {
      if (group.children.length > 1) w.visible = false;
    }
  for (const side of [-1, 1]) {
    const z = (side * Math.abs(wheels[0].children[0].position.z)) / scale;
    tyre.add(new T.TorusGeometry(0.39, 0.113, 7, 28), "#24212a", m(0, 0, z, 0, 0, 0, 1, 1, 1.6));
    for (let k = 0; k < 26; k++) {
      const a = (k * tau) / 26;
      tyre.add(
        box,
        "#302a29",
        m(
          0.498 * Math.cos(a),
          0.498 * Math.sin(a),
          z,
          0,
          0.03,
          a,
          offroad ? 0.055 : 0.024,
          offroad ? 0.088 : 0.048,
          offroad ? 0.31 : 0.221,
        ),
      );
    }
    for (const r of [0.412])
      tyre.add(new T.TorusGeometry(r, 0.006, 3, 24), "#423937", m(0, 0, z + 0.177 * side));
    rims.add(new T.CylinderGeometry(0.336, 0.336, 0.34, 24), ivory, m(0, 0, z, Math.PI / 2));
    caps.add(new T.TorusGeometry(0.318, 0.019, 4, 24), silver, m(0, 0, z + 0.17 * side));
    rims.add(new T.TorusGeometry(0.19, 0.058, 5, 24), red, m(0, 0, z + 0.164 * side));
    caps.add(ball, silver, m(0, 0, z + 0.186 * side, 0, 0, 0, 0.139, 0.139, 0.086));
    for (let k = 0; k < 8; k++) {
      const a = (k * tau) / 8;
      tyre.add(
        ball,
        "#312733",
        m(0.266 * Math.cos(a), 0.266 * Math.sin(a), z + 0.172 * side, 0, 0, a, 0.023, 0.044, 0.011),
      );
      caps.add(ball, silver, m(0.18 * Math.cos(a), 0.18 * Math.sin(a), z + 0.224 * side, 0, 0, 0, 0.022));
    }
  }
  const parts = [
    finish(wheels[0], caps, chrome),
    finish(wheels[0], rims, { envMap: probe, roughness: 0.31 }),
    finish(wheels[0], tyre),
  ];
  for (const part of parts) {
    part.scale.setScalar(scale);
    part.castShadow = q.shadows;
    if (spec.id !== "tuktuk") wheels[1].add(part.clone());
  }
}

// Measurements follow the Blender cab outlines, in truck-local metres.
// Back of cab, nose, roof, half width, belt line.
const cabs = {
  tuktuk: [0.35, 1.7, 1.6, 0.56, 0.65],
  van: [0.6, 2.04, 1.88, 0.78, 0.75],
  buggy: [0.45, 1.89, 1.38, 0.715, 0.54],
  hauler: [1.1, 2.54, 1.72, 0.85, 0.93],
  monster: [0.75, 2.19, 1.62, 0.795, 0.72],
  rooute: [0.36, 2.1, 1.48, 0.84, 0.64],
};
function trimBody(root, spec, paint, Kit, m, probe, q) {
  const id = spec.id,
    [base, accent] = paint;
  const metal = new Kit(),
    lacquer = new Kit(),
    rubber = new Kit();
  const gold = "#ffc34a",
    rim = ["sleigh", "monster", "rooute"].includes(id) ? gold : "#fffaed";
  const dark = "#212333",
    bulb = "#fff4b7",
    ball = new T.SphereGeometry(1, 10, 6);
  function strip(k, c, x, y, z, w, h, d, a = 0) {
    k.add(panel(w, h, d, Math.min(0.05, w * 0.45, h * 0.45, d * 0.45)), c, m(x, y, z, 0, 0, a));
  }
  function lamp(x, y, z, r) {
    metal.add(ball, rim, m(x, y, z, 0, 0, 0, r * 0.94, r, r));
    lacquer.add(ball, bulb, m(x + r * 0.56, y, z, 0, 0, 0, r * 0.62, r * 0.82, r * 0.82));
  }
  for (const side of [-1, 1]) {
    if (id === "sleigh") {
      for (const [x, y, r] of [
        [1.47, 0.67, 0.31],
        [1.07, 0.44, 0.14],
        [1.81, 0.91, 0.1],
      ]) {
        metal.add(new T.TorusGeometry(r, 0.021, 5, 24), rim, m(x, y, side * 0.895));
        metal.add(ball, gold, m(x, y, side * 0.9, 0, 0, 0, r * 0.3));
      }
      strip(metal, rim, -0.25, -0.16, side * 0.875, 2.92, 0.046, 0.042);
      for (let i = 0; i < 7; i++)
        metal.add(ball, gold, m(-1.48 + i * 0.38, -0.055, side * 0.89, 0, 0, 0, 0.04));
      lamp(1.89, 1.06, side * 0.65, 0.115);
      continue;
    }
    const [back, nose, roof, half, sill] = cabs[id],
      z = side * (half + 0.032),
      cab = back + 0.47;
    const rally = id === "buggy" || id === "rooute";
    if (!rally) {
      strip(lacquer, base, cab, sill * 0.54, z, 0.82, sill * 0.81, 0.086);
      strip(metal, rim, cab, sill * 0.91, z + side * 0.05, 0.84, 0.026, 0.018);
      strip(lacquer, accent, cab, sill * 0.23, z + side * 0.045, 0.81, 0.06, 0.018);
      strip(rubber, dark, back + 0.24, sill * 0.72, z + side * 0.055, 0.21, 0.056, 0.04);
      strip(metal, rim, back + 0.24, sill * 0.74, z + side * 0.081, 0.177, 0.033, 0.031);
      const ring = new T.TorusGeometry(0.127, 0.018, 5, 22);
      metal.add(ring, rim, m(cab + 0.05, sill * 0.54, z + side * 0.05));
      lacquer.add(ball, accent, m(cab + 0.05, sill * 0.54, z + side * 0.05, 0, 0, 0, 0.114, 0.114, 0.022));
      for (let j = -1; j <= 1; j++)
        strip(metal, rim, cab + 0.05 + j * 0.054, sill * 0.54, z + side * 0.075, 0.022, 0.087, 0.015, -0.34);
    }
    strip(metal, rim, cab + 0.32, sill + 0.24, z + side * 0.105, 0.047, 0.041, 0.27);
    strip(rubber, dark, cab + 0.32, sill + 0.31, z + side * 0.24, 0.084, 0.225, 0.15);
    strip(metal, rim, cab + 0.36, sill + 0.31, z + side * 0.24, 0.034, 0.19, 0.126);
    lamp(nose - 0.032, sill * 0.52, side * half * 0.78, 0.116);
    strip(metal, rim, nose - 0.038, 0.031, side * 0.41, 0.108, 0.099, 0.82);
    strip(metal, rim, -0.54, 0.068, side * (half + 0.115), 1.93, 0.046, 0.051);
    if (rally || id === "monster") {
      for (const offset of [0.16, 0.48]) lamp(cab + 0.055, roof + 0.089, side * offset, 0.127);
      strip(rubber, dark, cab, roof + 0.032, side * 0.32, 0.109, 0.088, 0.68);
      for (const x of [spec.frontX, spec.rearX]) {
        for (let j = 0; j < 6; j++)
          metal.add(
            new T.TorusGeometry(0.103, 0.024, 4, 10),
            gold,
            m(x - 0.31, -0.17 - j * 0.071, side * 0.59, pi / 2),
          );
      }
      strip(metal, rim, cab, 0.04, z, 0.98, 0.097, 0.128);
    } else if (id === "hauler") {
      strip(metal, rim, 0.39, -0.19, side * 0.93, 0.93, 0.32, 0.31);
      for (const x of [0.12, 0.66]) strip(rubber, dark, x, -0.19, side * 0.94, 0.065, 0.335, 0.32);
      for (let i = 0; i < 6; i++) strip(metal, rim, 0.93, 0.81 + i * 0.086, side * 0.96, 0.197, 0.036, 0.194);
      for (let j = 0; j < 3; j++)
        lacquer.add(
          ball,
          "#ff9b22",
          m(1.99, roof + 0.023, side * (0.15 + j * 0.265), 0, 0, 0, 0.074, 0.054, 0.09),
        );
    } else {
      const length = id === "van" ? 1.32 : 1.13;
      strip(metal, rim, cab, roof - 0.052, side * half, length, 0.064, 0.091);
      for (let i = 0; i < 9; i++)
        strip(
          lacquer,
          i % 2 ? accent : id === "van" ? "#bd5b27" : base,
          cab + (length * (i - 4)) / 9,
          roof - 0.118,
          side * (half + 0.025),
          length / 9,
          0.126,
          0.087,
        );
    }
  }
  if (id !== "sleigh") {
    const [, nose, , , sill] = cabs[id];
    strip(rubber, dark, nose, 0.49 * sill, 0, 0.065, sill * 0.62, 0.795);
    for (let i = 0; i < 6; i++)
      strip(metal, rim, nose + 0.038, (0.24 + i * 0.1) * sill, 0, 0.045, 0.026, 0.801);
  }
  for (const part of [
    finish(root, metal, { metalness: 0.87, roughness: 0.19, envMap: probe, envMapIntensity: 1.36 }),
    finish(root, lacquer, { metalness: 0.24, roughness: 0.25, envMap: probe }),
    finish(root, rubber),
  ])
    part.castShadow = q.shadows;
}
export function finishTruck(model, spec, look, q, Kit, m, theme, palette, software) {
  const { root } = model,
    body = root.children[0],
    id = spec.id;
  if (!body?.getObjectByName("seat")) return;
  const region = theme.id === "bakery" ? (theme.snowy ? "frost" : "orchard") : theme.id;
  const probe = software ? null : texture("art/finish/" + region + ".webp");
  if (probe) probe.mapping = T.EquirectangularReflectionMapping;
  body.traverse((o) => {
    if (!o.isMesh) return;
    for (let parent = o; parent && parent !== body; parent = parent.parent) {
      if (parent.name === "lights_brake" || parent.name.startsWith("up_")) return;
    }
    if (id === "pickup") {
      o.visible = false;
      return;
    }
    const mat = o.material;
    if (mat.name === "paint" || mat.name === "trim" || mat.transparent) {
      if (mat.transparent) o.material = mat.clone();
      Object.assign(o.material, {
        envMap: probe,
        roughness: mat.transparent ? 0.11 : 0.27,
        metalness: mat.name === "trim" ? 0.52 : 0.26,
        envMapIntensity: mat.transparent ? 1.49 : 0.92,
      });
    }
  });
  const paint = look.paint || palette[id];
  if (id === "pickup") coach(root, Kit, m, probe, look, q.shadows);
  else trimBody(root, spec, paint, Kit, m, probe, q);
  if (!spec.runners && id !== "rooute" && (q.level > 0 || id === "pickup"))
    wheelsFor(model, Kit, m, probe, id === "pickup" ? look : { paint }, spec, q);
}
