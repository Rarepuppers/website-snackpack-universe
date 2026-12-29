import * as T from "../vendor/three.module.min.js";
// Rasterize the static meshes in ground and sun space. Keep both depths,
// so bridges of foliage cast shade without filling the gap below the crown.
export function bake(world, meadow, road, start, end, seed) {
  const W = 1024,
    H = 256,
    DX = W / (end - start),
    DZ = H / 104;
  const ground = new Float32Array(W * H).fill(-99),
    top = ground.slice(),
    sun = ground.slice();
  function raster(pos, index, matrix, isTerrain) {
    const e = matrix.elements,
      points = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      points[3 * i] = (e[0] * x + e[4] * y + e[8] * z + e[12] - start) * DX;
      points[3 * i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      points[3 * i + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14] + 91) * DZ;
    }
    for (let pass = 0; pass < 2; pass++) {
      const buffer = pass ? sun : isTerrain ? ground : top;
      if (pass)
        for (let i = 0; i < points.length; i += 3) {
          points[i] += (points[i + 1] * DX * 19) / 26;
          points[i + 2] -= (points[i + 1] * DZ * 20) / 26;
        }
      for (let i = 0; i < (index ? index.count : pos.count); i += 3) {
        const a = index ? 3 * index.getX(i) : i * 3,
          b = index ? 3 * index.getX(i + 1) : a + 3,
          c = index ? 3 * index.getX(i + 2) : a + 6;
        const x = points[a],
          z = points[a + 2],
          u = points[b] - x,
          v = points[b + 2] - z,
          s = points[c] - x,
          t = points[c + 2] - z;
        const det = u * t - s * v;
        if (Math.abs(det) < 0.001) continue;
        const x0 = Math.max(0, Math.ceil(x + Math.min(0, u, s))),
          x1 = Math.min(W - 1, Math.floor(x + Math.max(0, u, s)));
        const y0 = Math.max(0, Math.ceil(z + Math.min(0, v, t))),
          y1 = Math.min(H - 1, Math.floor(z + Math.max(0, v, t)));
        for (let j = y0; j <= y1; j++)
          for (let k = x0; k <= x1; k++) {
            const f = ((k - x) * t - (j - z) * s) / det,
              g = ((j - z) * u - (k - x) * v) / det;
            if (f < 0 || g < 0 || f + g > 1) continue;
            const h =
              points[a + 1] + f * (points[b + 1] - points[a + 1]) + g * (points[c + 1] - points[a + 1]);
            const ix = j * W + k;
            if (h > buffer[ix]) buffer[ix] = h;
          }
      }
    }
  }
  world.scene.updateMatrixWorld(true);
  const movable = new Set(world.landmarkMovers.map((x) => x.pivot));
  world.scene.traverse((o) => {
    if (!o.isMesh || !o.visible || movable.has(o)) return;
    const land = o === meadow || o === road;
    if (!land && !o.castShadow) return;
    const geo = o.geometry;
    if (o.isInstancedMesh) {
      const tmp = new T.Matrix4();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, tmp);
        raster(geo.attributes.position, geo.index, tmp.premultiply(o.matrixWorld), false);
      }
    } else raster(geo.attributes.position, geo.index, o.matrixWorld, land);
  });
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d"),
    pixels = ctx.createImageData(W, H);
  const offsets = [];
  for (const radius of [0.25, 0.62, 1.36, 2.72]) {
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4 + radius;
      offsets.push(Math.round(radius * DX * Math.cos(a)) + W * Math.round(radius * DZ * Math.sin(a)));
    }
  }
  const taps = [0, 1, -1, W, -W, W + 1, -W + 1, W - 1, -W - 1];
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const k = j * W + i,
        y = ground[k],
        a = Math.round(i + (y * DX * 19) / 26) + W * Math.round(j - (y * DZ * 20) / 26);
      let shade = 0,
        blocked = 0;
      for (let l = 0; l < offsets.length; l++) {
        const h = top[k + offsets[l]] - y;
        if (h > 0.125) blocked += Math.min(1, h * 0.83) / (1 + (l >> 3));
      }
      for (let l = 0; l < 9; l++) if (sun[a + taps[l]] - y > 0.22) shade++;
      const ao = Math.min(0.54, blocked * 0.048),
        light = shade / 9;
      pixels.data[4 * k] = 255 * (1 - ao - 0.39 * light);
      pixels.data[4 * k + 1] = 255 * (1 - ao * 0.94 - 0.33 * light);
      pixels.data[4 * k + 2] = 255 * (1 - ao * 0.77 - 0.189 * light);
      pixels.data[4 * k + 3] = 255;
    }
  ctx.putImageData(pixels, 0, 0);
  const blurred = document.createElement("canvas");
  blurred.width = W;
  blurred.height = H;
  const b = blurred.getContext("2d");
  b.filter = "blur(.8px)";
  b.drawImage(canvas, 0, 0);
  const out = document.createElement("canvas");
  out.width = 512;
  out.height = 128;
  out.getContext("2d").drawImage(blurred, 0, 0, 512, 128);
  return out.toDataURL("image/webp", 0.71).split(",")[1];
}
