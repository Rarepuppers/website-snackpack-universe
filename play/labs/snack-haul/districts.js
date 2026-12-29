// Small building clusters share geometry within a region. All sit behind the playable road.
import * as T from "./vendor/three.module.min.js";
const palette = {
  dunes: ["#f5ca8e", "#bd6836", "#247574", "#f8e1ae"],
  harbour: ["#fcdb98", "#27677a", "#d94329", "#f7f2d2"],
  frost: ["#905233", "#5a3025", "#ffac38", "#f0f7ff"],
  northpole: ["#9b3023", "#19624f", "#ffcb55", "#eaf6ff"],
  chilli: ["#905136", "#573343", "#e54719", "#ffb743"],
  market: ["#87344e", "#30305a", "#ff5254", "#ffd26b"],
  bakery: ["#e5ac69", "#743324", "#ba3b27", "#fff0de"],
};
function shop(id, Kit, m) {
  const [wall, roof, trim, light] = palette[id],
    kit = new Kit(),
    glow = new Kit(),
    cube = new T.BoxGeometry(),
    bowl = new T.IcosahedronGeometry(1, 1);
  const wood = "#5e382a",
    window = "#204253",
    snow = id === "frost" || id === "northpole",
    night = id === "market" || id === "northpole",
    desert = id === "dunes",
    port = id === "harbour";
  const box = (c, x, y, z, w, h, d, rx = 0, rz = 0, target = kit) =>
    target.add(cube, c, m(x, y, z, rx, 0, rz, w, h, d));
  const lamp = (x, y, z, r, c = light) => glow.add(bowl, c, m(x, y, z, 0, 0, 0, r, 1.25 * r, r));
  const H = night ? 4.1 : 3;
  box(wall, 0, H / 2 - 0.38, 0, 5, H + 0.76, 3.6);
  box(wood, 0, 0.15, 0, 5.14, 0.46, 3.77);
  for (const s of [-1, 1]) {
    box(wood, s * 2.46, H / 2, 1.81, 0.14, H, 0.16);
    box(wood, s * 2.46, H / 2, -1.8, 0.14, H, 0.16);
    if (!desert) {
      const pitch = snow ? 0.78 : 0.51;
      for (let j = 0; j < 8; j++) {
        const d = 0.133 + j * 0.286;
        box(snow ? light : roof, 0, H + (1.96 - d) * pitch, d * s, 5.76, 0.188, 0.39, s * Math.atan(pitch));
        box(wall, 0, H + j * 0.236 * pitch, 0, 5, 0.25 * pitch, 3.65 - j * 0.45);
      }
      box(wood, 0, H - 0.29, s * 2.27, 5.8, 0.22, 0.145);
    }
    for (let floor = 0; floor < (night ? 2 : 1); floor++) {
      const x = 1.43 * s,
        y = 1.39 + floor * 1.7;
      box(wood, x, y, 1.851, 1.38, 1.36, 0.1);
      box(night || snow ? light : window, x, y, 1.93, 1.167, 1.141, 0.07, 0, 0, night ? glow : kit);
      box(wood, x, y, 1.988, 0.055, 1.17, 0.04);
      box(wood, x, y, 1.988, 1.17, 0.05, 0.04);
      box(trim, x, y - 0.68, 2, 1.49, 0.156, 0.35);
    }
    box(wood, 2.51 * s, 1.53, 0, 0.12, 1.47, 1.29);
    box(night ? light : window, 2.588 * s, 1.53, 0, 0.046, 1.22, 1.06, 0, 0, night ? glow : kit);
    box(trim, 2.62 * s, 1.53, 0, 0.08, 1.25, 0.08);
  }
  box(wood, 0, 1.01, 1.886, 1.22, 2.1, 0.168);
  box(trim, 0, 0.986, 1.992, 0.979, 1.894, 0.081);
  box(window, 0, 1.43, 2.048, 0.65, 0.676, 0.064);
  if (desert) {
    box(roof, 0, H, 0, 5.36, 0.264, 3.87);
    box(wall, 0, H + 0.23, 0, 5.12, 0.289, 3.72);
    for (let j = -4; j <= 4; j++) box(wood, j * 0.551, H - 0.339, 1.962, 0.187, 0.213, 0.73);
    kit.add(new T.SphereGeometry(1, 12, 6), trim, m(-1.19, H + 0.32, 0, 0, 0, 0, 1.05, 1, 1.05));
    box(wall, 1.44, H + 0.74, -0.5, 0.66, 1.438, 0.64);
  } else if (port) {
    // Circular loft window and a dock with mooring piles.
    kit.add(new T.TorusGeometry(0.39, 0.074, 6, 16), light, m(0, 3.31, 1.88));
    kit.add(new T.CircleGeometry(0.39, 16), window, m(0, 3.31, 1.839));
    for (let i = 0; i < 7; i++) box(i % 2 ? "#bf844c" : "#d2985b", 0, 0.16, 2 + i * 0.224, 6.1, 0.137, 0.206);
    for (const x of [-2.83, 2.83]) {
      box(wood, x, 0.24, 3.21, 0.244, 1.84, 0.244);
      box(light, x, 1.14, 3.21, 0.293, 0.167, 0.293);
      kit.add(new T.TorusGeometry(0.362, 0.109, 6, 19), trim, m(x, 0.715, 3.432));
    }
  } else if (snow) {
    box(roof, 1.73, H + 1, -0.49, 0.61, 2.787, 0.67);
    box(light, 1.73, H + 2.41, -0.49, 0.843, 0.194, 0.88);
    for (let j = 0; j < 11; j++) box(wood, 0, 0.38 + j * 0.217, 1.817, 4.97, 0.03, 0.03);
    for (let j = -7; j <= 7; j++) lamp(j * 0.367, H - 0.416, 2.36, 0.067, j % 2 ? "#ff9837" : "#ffe49b");
    for (const side of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const x = side * 3.44,
          r = 1.36 - 0.269 * j;
        kit.add(new T.ConeGeometry(r, 2.434, 9), "#28554b", m(x, 1.02 + j, 0));
        kit.add(new T.ConeGeometry(r * 0.89, 2.184, 9), light, m(x, 1.33 + j, 0));
      }
  }
  if (!snow) {
    for (let j = -6; j <= 6; j++) {
      const c = j % 2 ? trim : light;
      box(c, j * 0.38, 2.361, 2.344, 0.383, 0.106, 1.173, 0.328);
      box(c, j * 0.38, 2.082, 2.856, 0.384, 0.233, 0.112);
    }
    if (night || id === "chilli")
      for (let j = -3; j <= 3; j++) {
        box(wood, j * 0.68, 1.856, 2.776, 0.035, 0.456, 0.04);
        lamp(j * 0.68, 1.691, 2.776, 0.162, j % 2 ? "#ff5939" : "#ffcf56");
      }
  }
  // Bake soft eave and foundation shading into the shared wall vertices.
  for (let i = 0; i < kit.pos.length; i += 3) {
    const y = kit.pos[i + 1],
      z = kit.pos[i + 2];
    const shade = y < 0.28 ? 0.54 : y > H - 0.34 && y < H + 0.04 && Math.abs(z) < 2 ? 0.68 : 1;
    for (let k = i; k < i + 3; k++) kit.colors[k] *= shade;
  }
  return [kit.build(), glow.pos.length ? glow.build() : null];
}
function plant(id, Kit, m) {
  const kit = new Kit(),
    rock = new T.IcosahedronGeometry(1, 0),
    box = new T.BoxGeometry();
  if (id === "harbour") {
    kit.add(new T.CylinderGeometry(0.1, 0.257, 4.203, 7), "#875031", m(0, 1.93, 0, 0, 0, -0.156));
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      kit.add(
        rock,
        i % 2 ? "#588c34" : "#7fa437",
        m(
          0.31 + Math.cos(a) * 0.94,
          4.024,
          Math.sin(a) * 0.94,
          0,
          -a,
          0.27 * Math.sin(i),
          1.47,
          0.193,
          0.455,
        ),
      );
    }
  } else if (id === "chilli") {
    for (let i = -1; i <= 1; i++) {
      const h = 4.719 - 1.331 * Math.abs(i);
      kit.add(new T.CylinderGeometry(0.61, 0.94, h, 6), "#67414a", m(i, h / 2 - 0.36, 0));
      kit.add(new T.CylinderGeometry(0.74, 0.77, 0.172, 6), "#de7741", m(i, h - 0.55, 0));
    }
  } else if (id === "market" || id === "northpole") {
    kit.add(box, "#452235", m(0, 1.29, 0, 0, 0, 0, 0.16, 2.86, 0.16));
    kit.add(box, "#cf9049", m(0, 2.561, 0, 0, 0, 0, 1.63, 0.115, 0.114));
    for (const s of [-1, 1]) {
      kit.add(new T.SphereGeometry(0.31, 9, 6), "#ff7226", m(0.524 * s, 2.137, 0, 0, 0, 0, 1, 1.35, 1));
      kit.add(box, "#faaf39", m(0.524 * s, 1.685, 0, 0, 0, 0, 0.187, 0.153, 0.187));
    }
  } else if (id === "dunes") {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.404;
      kit.add(
        rock,
        i % 2 ? "#499776" : "#2a7461",
        m(Math.sin(a) * 0.257, 0.31, Math.cos(a) * 0.257, -0.72, a, 0, 0.19, 0.672, 0.14),
      );
    }
    for (const x of [-0.21, 0, 0.22]) kit.add(rock, "#f86128", m(x, 0.823, 0, 0, 0, 0, 0.133));
  } else
    for (let i = 0; i < 3; i++) {
      kit.add(new T.ConeGeometry(1.19 - i * 0.218, 2.18, 8), "#27574d", m(0, 0.824 + i, 0));
      kit.add(new T.ConeGeometry(1 - i * 0.218, 2, 8), "#e3f4ff", m(0, 1.09 + i, 0));
    }
  return kit.build();
}
function verge(id, Kit, m) {
  const k = new Kit(),
    stone = new T.IcosahedronGeometry(1, 0);
  const snow = id === "frost" || id === "northpole",
    port = id === "harbour",
    lava = id === "chilli";
  const green = snow ? "#336057" : lava ? "#963727" : port ? "#6e972d" : "#6b853e";
  for (let j = 0; j < 6; j++) {
    const a = j * 2.4;
    k.add(
      stone,
      snow ? "#e0f4ff" : lava ? "#572935" : port ? "#bb9460" : "#be8246",
      m(Math.cos(a) * 0.69, 0.035, Math.sin(a) * 0.42, 0, a, 0, 0.24, 0.098 + j * 0.021, 0.23),
    );
    k.add(stone, green, m(0.16 * Math.sin(a), 0.207, 0.16 * Math.cos(a), 0.73, a, 0, 0.066, 0.36, 0.071));
  }
  for (let j = -1; j <= 1; j++) {
    k.add(
      stone,
      snow ? "#cb3031" : port ? "#ffeaca" : "#ffaf28",
      m(j * 0.14, 0.49 - 0.106 * Math.abs(j), 0, 0, 0, 0, 0.082),
    );
  }
  return k.build();
}
export function district(world, road, start, end, Kit, m) {
  const theme = world.theme,
    id = theme.snowy && theme.id === "bakery" ? "frost" : theme.id;
  const winter = id === "northpole" || id === "frost",
    low = world.quality.level === 0;
  world.scene.fog = new T.Fog(theme.fog, 15, theme.night ? 101 : 129);
  const [house, lamps] = shop(id, Kit, m),
    flora = plant(id, Kit, m);
  const surface = world.surface;
  const wall = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const bulb = new T.MeshBasicMaterial({ vertexColors: true });
  const plantMat = wall.clone();
  if (theme.night) {
    plantMat.emissive.set("#672309");
    plantMat.emissiveIntensity = 0.49;
  }
  const clumps = [],
    houses = [],
    banks = [],
    edges = low ? null : verge(id, Kit, m);
  const add = (geometry, material, matrices, cast) => {
    if (!geometry || !matrices.length) return;
    const mesh = new T.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((t, i) => mesh.setMatrixAt(i, t));
    if (geometry === house)
      matrices.forEach((t, i) => {
        const u = 0.5 + 0.5 * Math.sin(t.elements[12] * 5.123);
        mesh.setColorAt(i, new T.Color(0.71 + 0.29 * u, 0.94 - 0.18 * u, 1 - 0.44 * u));
      });
    mesh.castShadow = cast && world.quality.shadows;
    mesh.receiveShadow = true;
    world.scene.add(mesh);
  };
  for (let a = start; a < end; a += 44) {
    for (let j = 0; j < (low ? 1 : 3); j++) {
      const x = a + 10 + j * 13,
        z = -14 - 16 * j + 3 * Math.sin(x);
      if (world.wetAt(x, z).k || Math.abs(x - world.lastBuild?.game?.terrain.total) < 7) continue;
      const y = Math.min(...[-2, 0, 2].map((dx) => surface(x + dx, z)));
      houses.push(m(x, y, z, 0, Math.sin(a + j) * 0.47, 0, j ? 0.86 : 1));
    }
    for (let i = 0; i < (low ? 5 : 11); i++) {
      const x = a + 4 * i,
        z = -6 - 6 * (1 + Math.cos(x * 0.56));
      if (world.wetAt(x, z).k || (world.keepClear && x > 37 && x < 65)) continue;
      clumps.push(m(x, surface(x, z) - 0.12, z, 0, Math.cos(x), 0, 0.726 + 0.196 * Math.sin(x * 2)));
    }
    if (edges)
      for (let i = 0; i < 18; i++) {
        const x = a + i * 2.42 + Math.cos(i),
          z = -3.57 - 1.84 * (1 + Math.sin(x * 0.96));
        if (world.wetAt(x, z).k || (world.keepClear && x > 37 && x < 65)) continue;
        banks.push(m(x, surface(x, z) - 0.038, z, 0, x, 0, 0.86 + 0.34 * Math.cos(x * 0.74)));
      }
    add(edges, plantMat, banks, false);
    banks.length = 0;
    add(house, wall, houses, true);
    add(lamps, bulb, houses, false);
    add(flora, plantMat, clumps, true);
    clumps.length = houses.length = 0;
  }
  road.material.roughness = winter ? 0.38 : id === "market" ? 0.58 : 0.87;
}
