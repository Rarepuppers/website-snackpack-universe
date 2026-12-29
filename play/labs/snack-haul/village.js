import * as T from "./vendor/three.module.min.js";
const pi = Math.PI;
function draw(world, kit, matrix) {
  const mesh = new T.Mesh(kit.build(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 }));
  mesh.userData.staticVillage = true;
  mesh.applyMatrix4(matrix);
  mesh.castShadow = mesh.receiveShadow = true;
  world.scene.add(mesh);
  return mesh;
}
export function landmark(world, kind, list, Kit, m) {
  const box = new T.BoxGeometry(),
    fruit = new T.IcosahedronGeometry(1, 0);
  for (const matrix of list) {
    const k = new Kit(),
      wood = "#613b29",
      white = "#ffe4af",
      tile = "#a9311a",
      blue = "#20595b";
    const block = (color, x, y, z, w, h, d, a = 0, b = 0, c = 0) =>
      k.add(box, color, m(x, y, z, a, b, c, w, h, d));
    const mill = kind === "windmill";
    if (mill) {
      k.add(new T.CylinderGeometry(1.06, 1.65, 5.9, 32), "#f6d7a5", m(0, 2.19, 0));
      for (let j = 0; j < 9; j++) {
        k.add(
          new T.CylinderGeometry(1.31 - j * 0.137, 1.48 - j * 0.137, 0.193, 32),
          j % 2 ? tile : "#ba4628",
          m(0, 5.14 + j * 0.177, 0),
        );
      }
      for (const y of [0.32, 2.08, 4.93])
        k.add(new T.CylinderGeometry(1.64 - y * 0.096, 1.66 - y * 0.096, 0.151, 32), wood, m(0, y, 0));
      for (let i = 0; i < 16; i++) {
        const a = (i * pi) / 8;
        block(wood, 1.62 * Math.sin(a), 2.47, 1.62 * Math.cos(a), 0.082, 0.85, 0.08, 0, a);
        block("#98643c", 1.61 * Math.sin(a), 2.88, 1.61 * Math.cos(a), 0.664, 0.078, 0.09, 0, a);
      }
      k.add(new T.CylinderGeometry(1.78, 1.77, 0.13, 26), "#845138", m(0, 2.109, 0));
      for (const y of [1.1, 3.45]) {
        const z = 1.6 - 0.098 * y;
        block(wood, 0, y, z, 0.719, 1.047, 0.1);
        block(blue, 0, y, z + 0.06, 0.569, 0.9, 0.068);
        block(white, 0, y, z + 0.108, 0.054, 0.898, 0.058);
        block(white, 0, y, z + 0.11, 0.58, 0.054, 0.058);
      }
      const sails = new Kit();
      for (let i = 0; i < 4; i++) {
        const arm = new Kit();
        arm.add(box, wood, m(0, 1.786, 0, 0, 0, 0, 0.146, 3.82, 0.144));
        for (let j = 0; j < 8; j++) {
          arm.add(
            box,
            j % 2 ? "#ffedca" : "#f7d79d",
            m(0.358, 1.11 + j * 0.329, 0, 0, 0, 0, 0.611, 0.32, 0.057),
          );
          arm.add(box, "#af6c31", m(0.361, 1.26 + j * 0.329, 0.04, 0, 0, 0, 0.677, 0.033, 0.059));
        }
        arm.add(box, "#83502d", m(0.686, 2.265, 0.04, 0, 0, 0, 0.041, 2.716, 0.056));
        sails.add(arm.build(), white, m(0, 0, 0, 0, 0, (pi / 2) * i), false, true);
      }
      sails.add(new T.CylinderGeometry(0.216, 0.3, 0.573, 16), "#b16d29", m(0, 0, 0.1, pi / 2));
      const pivot = draw(world, sails, matrix.clone().multiply(m(0, 4.313, 1.929)));
      world.landmarkMovers.push({ pivot, axis: "z", rate: 0.82 });
    } else {
      block("#f6d49a", 0, 1.27, 0, 4.74, 3.08, 3.48);
      block("#78503e", 0, 0.075, 0, 4.83, 0.52, 3.558);
      for (const s of [-1, 1]) {
        for (const z of [-0.83, 0.83]) {
          block(wood, 2.39 * s, 1.454, z, 0.089, 1.34, 1.064);
          block(blue, 2.442 * s, 1.45, z, 0.044, 1.19, 0.885);
          block(white, 2.47 * s, 1.45, z, 0.035, 1.202, 0.062);
          block(white, 2.47 * s, 1.45, z, 0.035, 0.05, 0.893);
          block(wood, 2.51 * s, 0.759, z, 0.272, 0.137, 1.196);
          for (const dz of [-0.61, 0.61]) block("#296361", 2.426 * s, 1.45, z + dz, 0.082, 1.338, 0.207);
        }
        block(wood, s * 2.378, 2.726, 0, 0.13, 0.121, 3.86);
        block(wood, s * 2.386, 3.34, 0, 0.117, 1.209, 0.104);
        for (const z of [-1.73, 1.73]) block(wood, 2.337 * s, 1.41, z, 0.15, 2.85, 0.146);
        for (let j = 0; j < 13; j++) {
          const d = 0.089 + 0.18 * j;
          block(j % 2 ? "#b03921" : "#c44927", 0, 4.2 - d * 0.68, d * s, 5.37, 0.139, 0.279, s * 0.595);
          block("#91321e", 0, 4.145 - d * 0.68, (d + 0.085) * s, 5.4, 0.061, 0.127, s * 0.595);
          block("#efc487", 0, 2.8 + j * 0.098, 0, 4.74, 0.103, 3.53 - j * 0.26);
        }
        block(wood, 0, 2.609, s * 2.258, 5.426, 0.175, 0.152);
        for (let j = -8; j < 9; j++)
          block("#cf532a", 0.309 * j, 3.39, s * 1.166, 0.047, 0.095, 2.765, s * 0.595);
      }
      block("#ff944b", 0, 4.246, 0, 5.453, 0.157, 0.203);
      for (const x of [-1.461, 1.461]) {
        block(wood, x, 1.468, 1.81, 1.26, 1.513, 0.133);
        block("#285259", x, 1.468, 1.887, 1.114, 1.367, 0.086);
        for (const dx of [-0.38, 0, 0.38]) block(white, x + dx, 1.48, 1.951, 0.048, 1.369, 0.057);
        for (const y of [1.237, 1.72]) block(white, x, y, 1.951, 1.15, 0.041, 0.062);
        block("#945230", x, 0.811, 2.061, 1.354, 0.23, 0.348);
        for (let j = 0; j < 12; j++)
          k.add(
            fruit,
            ["#59901e", "#f14921", "#ffd72f"][j % 3],
            m(x - 0.594 + j * 0.104, 0.985 + Math.sin(j) * 0.065, 2.103, 0, 0, 0, 0.112),
          );
      }
      for (const sign of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const x = sign * (2.59 + j * 0.41);
          k.add(
            new T.IcosahedronGeometry(1, 1),
            j % 2 ? "#829224" : "#68832a",
            m(x, 0.22, 1.78, 0, j, 0, 0.477, 0.53, 0.55),
          );
          for (let i = 0; i < 6; i++)
            k.add(
              fruit,
              i % 2 ? "#ffb512" : "#fff3c1",
              m(
                x + 0.21 * Math.sin(i * 4),
                0.586 + 0.13 * Math.cos(i * 6),
                2.026 + 0.17 * Math.cos(i),
                0,
                0,
                0,
                0.078,
              ),
            );
        }
      }
      block(wood, 0, 1.088, 1.803, 1.088, 2.184, 0.152);
      block(blue, 0, 1.061, 1.897, 0.893, 2.015, 0.105);
      for (let j = 0; j < 5; j++) block("#167171", -0.354 + j * 0.177, 0.96, 1.963, 0.16, 1.851, 0.043);
      block(white, 0, 1.452, 1.996, 0.6, 0.752, 0.041);
      block("#314543", 0, 1.452, 2.023, 0.505, 0.669, 0.045);
      for (let j = -8; j <= 8; j++) {
        const c = j % 2 ? "#fcdbab" : "#d52f18";
        block(c, j * 0.269, 2.297, 2.152, 0.271, 0.095, 0.989, 0.31);
        block(c, j * 0.269, 2.058, 2.612, 0.271, 0.233, 0.086);
      }
      for (let i = 0; i < 9; i++)
        block(i % 2 ? "#953f2b" : "#b05131", 1.56, 3.54 + i * 0.168, -0.656, 0.506, 0.16, 0.52);
      block(wood, 1.56, 4.986, -0.656, 0.691, 0.201, 0.717);
      block("#583422", 0, 3.1, 1.824, 2.075, 0.555, 0.1);
      k.add(new T.SphereGeometry(1, 12, 8), "#ef9827", m(0, 3.102, 1.928, 0, 0, 0.1, 0.658, 0.218, 0.147));
      for (const x of [-0.29, 0, 0.29]) block(white, x, 3.13, 2.064, 0.05, 0.23, 0.071, 0, 0, 0.45);
    }
    draw(world, k, matrix);
  }
}

// Distant farm clusters and planted field boundaries follow the actual route heights.
export function valley(world, surface, start, end, Kit, m) {
  let seed = 32892;
  const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const box = new T.BoxGeometry(),
    crown = new T.IcosahedronGeometry(1, 0),
    pine = new T.IcosahedronGeometry(1, 0);
  for (let a = start; a < end; a += 43) {
    const kit = new Kit();
    const block = (color, x, y, z, w, h, d, rx = 0) => kit.add(box, color, m(x, y, z, rx, 0, 0, w, h, d));
    const tree = (x, z, r) => {
      const y = surface(x, z);
      block("#583b28", x, y + 0.96 * r, z, 0.32 * r, 3.25 * r, 0.32 * r);
      const tone = rnd() < 0.5 ? "#466630" : "#365a33";
      for (let j = 0; j < 4; j++) {
        kit.add(
          crown,
          tone,
          m(
            x + 0.1 * Math.sin(j * 4),
            y + (1.36 + 0.74 * j) * r,
            z,
            0,
            rnd(),
            0,
            (0.83 - j * 0.127) * r,
            1.39 * r,
            (0.83 - j * 0.128) * r,
          ),
        );
      }
    };
    for (let j = 0; j < 3; j++) {
      const z = -41 - 17 * j - rnd() * 7,
        b = a + 4 + rnd() * 20;
      if (j === 1 || (j === 0 && rnd() < 0.32)) continue;
      for (let i = 0; i < 2 + j; i++) {
        const x = b + i * 5.32,
          zz = z + rnd() * 5,
          y = surface(x, zz),
          h = 1.97 + rnd() * 1.65;
        block(["#e9b47c", "#faf1ce", "#f6ca8c"][i % 3], x, y + h * 0.5 - 0.65, zz, 4.41, h + 1.3, 3.87);
        for (const s of [-1, 1])
          block(
            ["#ad4229", "#994226", "#744132"][i % 3],
            x,
            y + h + 0.51,
            zz + s,
            4.8,
            0.298,
            2.603,
            s * 0.545,
          );
        for (let k = -1; k <= 1; k++)
          block("#274145", x + k * 1.25, y + h - 0.85, zz + 1.95, 0.558, 1.1, 0.093);
        block("#a95d3b", x + 1.21, y + h + 0.48, zz - 0.614, 0.426, 2.48, 0.516);
        if (i === 1 && j === 2 && rnd() < 0.56) {
          block("#ffe0aa", x, y + 3.79, zz, 2.14, 9.7, 2.14);
          kit.add(new T.ConeGeometry(1.925, 3.2, 4), "#7e3423", m(x, y + 10, zz, 0, pi / 4));
          block("#56352e", x, y + 7.58, zz + 1.08, 0.76, 1.362, 0.095);
        }
      }
      for (let i = 0; i < 5; i++) tree(b - 1 + i * 4.8, z + 6.6 + rnd(), 0.54 + rnd() * 0.54);
    }
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 22; i++) {
        const x = a + 1.95 * i,
          z = -24 - j * 16 + 3.11 * Math.sin(x * 0.107 + j * 3),
          y = surface(x, z);
        if (Math.sin(x * 0.18 + j) < -0.49) continue;
        kit.add(
          crown,
          ["#74812a", "#627325", "#53662f"][i % 3],
          m(x, y + 0.232, z, 0, i, 0, 1.27, 0.573 + rnd() * 0.538, 1.04),
        );
        kit.add(pine, "#879933", m(x + 0.39, y + 0.57, z + 0.28, 0, i, 0, 0.65, 0.44, 0.51));
        if (i % 11 === 4) tree(x, z, 0.743 + rnd() * 0.388);
      }
    }
    draw(world, kit, m()).castShadow = false;
  }
}
