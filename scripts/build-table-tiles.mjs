// Draws the seamless table backgrounds in play/table-art/tiles, plus a small
// swatch of each for the settings panel. All of it is painted here in code.
//   node scripts/build-table-tiles.mjs [name …]
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const OUT = 'play/table-art/tiles/';

function paint() {
  const N = 720;
  const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // Smooth noise that repeats every gx by gy cells, so tiles join cleanly.
  const noise = (seed, gx, gy) => {
    const r = rng(seed), v = Float32Array.from({ length: gx * gy }, r), s = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const fx = x / N * gx, fy = y / N * gy, i = Math.floor(fx), j = Math.floor(fy), u = s(fx - i), w = s(fy - j);
      const at = (a, b) => v[((b % gy + gy) % gy) * gx + (a % gx + gx) % gx];
      return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w;
    };
  };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => a.map((c, i) => c + (b[i] - c) * t);
  function canvas() { const c = document.createElement('canvas'); c.width = c.height = N; return [c, c.getContext('2d')]; }
  function pixels(g, colour) {
    const image = g.getImageData(0, 0, N, N), d = image.data;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const c = colour(x, y), i = (y * N + x) * 4;
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
    g.putImageData(image, 0, 0);
  }
  // Draw something at every wrapped copy, so shapes may cross the edge.
  const wrap = (g, x, y, turn, size, draw) => {
    for (const a of [-N, 0, N]) for (const b of [-N, 0, N]) { g.save(); g.translate(x + a, y + b); g.rotate(turn); g.scale(size, size); draw(g); g.restore(); }
  };
  const dot = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const oval = (g, x, y, a, b, turn, fill) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, 7); g.fill(); };
  const shape = (g, d, fill, line, width) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (line) { g.strokeStyle = line; g.lineWidth = width || 2; g.lineCap = g.lineJoin = 'round'; g.stroke(p); } };

  /* ── Wood ── boards run across; each has its own tone and grain, and one end
     joint where it meets itself as the tile repeats. */
  function wood(g, { light, dark, gap, rows, seed, tone = .5, paint: coat, wear = 0 }) {
    const h = N / rows, r = rng(seed), L = hex(light), D = hex(dark), G = hex(gap), P = coat && hex(coat);
    const boards = Array.from({ length: rows }, (_, i) => ({ tone: r() * tone, joint: (r() * .22 + (i % 2 ? .62 : .14)) * N, a: noise(seed + i * 9 + 1, 5, 90), b: noise(seed + i * 9 + 2, 12, 300), c: noise(seed + i * 9 + 3, 3, 14) }));
    const rub = noise(seed + 77, 7, 24), fleck = noise(seed + 78, 60, 160);
    pixels(g, (x, y) => {
      const i = Math.floor(y / h), p = boards[i], v = y - i * h;
      const sway = p.c(x, y) * 26;
      const grain = Math.sin((v + sway * 2.4 + p.a(x, y) * 10) * .34 + i) * .5 + .5;
      let t = p.tone * .55 + grain * .16 + p.a(x, y) * .34 + p.b(x, y) * .2;
      let c = mix(L, D, Math.min(1, t));
      if (P) { // painted boards, rubbed back a little near the edges
        const edge = Math.max(0, 1 - Math.min(v, h - v) / 15);
        const bare = rub(x, y) * .55 + fleck(x, y) * .35 + edge * .34;
        const show = Math.max(0, Math.min(1, (bare - (1 - wear)) * 9));
        c = mix(mix(P, [255, 255, 255], .1 + p.tone * .16 - t * .22), c, show);
      }
      const seam = Math.min(v, h - v, Math.abs(x - p.joint));
      if (seam < 3.2) c = mix(c, G, (1 - seam / 3.2) * .85);
      else if (v < 6) c = mix(c, [255, 255, 255], .1);
      return c;
    });
  }
  /* ── Cloth ── */
  function weave(g, base, amount, seed, step = 4) {
    const B = hex(base), a = noise(seed, 180, 6), b = noise(seed + 1, 6, 180), c = noise(seed + 2, 180, 180);
    pixels(g, (x, y) => {
      const over = ((Math.floor(x / step) + Math.floor(y / step)) & 1) ? a(x, y) : b(x, y);
      const k = (over - .5) * amount + (c(x, y) - .5) * amount * .7 + (((x % step) === 0 || (y % step) === 0) ? -amount * .2 : 0);
      return B.map((v) => v + k);
    });
  }
  const snacks = {
    popcorn: (g) => {
      for (const [x, y, r] of [[-15, -20, 13], [0, -27, 14], [15, -20, 13], [-6, -14, 12], [8, -13, 12]]) dot(g, x, y, r, '#fff3cf');
      for (const [x, y] of [[-15, -19], [1, -27], [14, -18]]) dot(g, x, y, 4, '#f0c667');
      shape(g, 'M-24-10H24L17 32H-17Z', '#fffaf0'); shape(g, 'M-24-10H-13L-9 32H-17ZM-4-10H5L4 32H-3ZM14-10H24L17 32H10Z', '#d5533f');
    },
    strawberry: (g) => { shape(g, 'M0 30C-26 14-28-8-18-14-8-20 8-20 18-14 28-8 26 14 0 30Z', '#d8514c'); shape(g, 'M-17-16Q-6-14 0-25 6-14 17-16 9-4 0-9-9-4-17-16Z', '#4f8a52'); for (const [x, y] of [[-10, 0], [0, 4], [10, 0], [-5, 13], [6, 14]]) oval(g, x, y, 1.6, 2.8, 0, '#ffe6b0'); },
    cookie: (g) => { dot(g, 0, 0, 25, '#cf9a5b'); dot(g, 0, -1, 22, '#dfb074'); for (const [x, y] of [[-9, -9], [7, -11], [12, 5], [-3, 3], [-13, 8], [3, 14]]) dot(g, x, y, 3.8, '#6d4126'); },
    pretzel: (g) => { shape(g, 'M-9 21C-36 4-26-24-9-18 8-10 2 8 13 22M9 21C36 4 26-24 9-18-8-10-2 8-13 22', '', '#9a5b2b', 8.5); for (const [x, y] of [[-20, -4], [20, -4], [-9, -18], [9, -18], [0, 0]]) dot(g, x, y, 1.6, '#fff5dc'); },
    donut: (g) => { dot(g, 0, 0, 25, '#d9a566'); dot(g, 0, 0, 21.5, '#e88ba0'); for (let i = 0; i < 9; i++) { g.save(); g.rotate(i * .7); g.fillStyle = ['#fff6dd', '#7cc5b5', '#f6cf5c'][i % 3]; g.fillRect(13, -1.4, 6, 2.8); g.restore(); } dot(g, 0, 0, 8, '#d9a566'); }
  };
  // Even, non-overlapping places for the motifs of a theme.
  const spots = (seed, n, near) => {
    const r = rng(seed), out = [];
    for (let k = 0; out.length < n && k < 9000; k++) {
      const x = r() * N, y = r() * N, d = (p) => Math.hypot(Math.min(Math.abs(p[0] - x), N - Math.abs(p[0] - x)), Math.min(Math.abs(p[1] - y), N - Math.abs(p[1] - y)));
      if (out.every((p) => d(p) > near)) out.push([x, y, r()]);
    }
    return out;
  };
  const scatter = (g, seed, n, near, motifs, size = 1, lean = 1) => spots(seed, n, near).forEach(([x, y, t], i) => wrap(g, x, y, (t - .5) * lean, size * (.88 + t * .24), motifs[i % motifs.length]));
  const flat = (g, colour) => { g.fillStyle = colour; g.fillRect(0, 0, N, N); };

  const TILES = {
    'kitchen-oak': (g) => wood(g, { light: '#dcb27a', dark: '#b07f48', gap: '#7a5228', rows: 5, seed: 11, tone: .55 }),
    'coffee-table': (g) => {
      wood(g, { light: '#7d5233', dark: '#472a18', gap: '#24140b', rows: 4, seed: 42, tone: .45 });
      for (const [x, y, r] of [[176, 214, 58], [548, 520, 54]]) wrap(g, x, y, 0, 1, (c) => { // where a cup has been
        c.lineWidth = 6; c.strokeStyle = '#2010086b'; c.beginPath(); c.arc(0, 0, r, .5, 5.6); c.stroke(); c.lineWidth = 2; c.strokeStyle = '#1a0d0670'; c.beginPath(); c.arc(1, 1, r + 4, 1.1, 5.1); c.stroke(); });
    },
    'seaside-blue': (g) => wood(g, { light: '#c9b69a', dark: '#8f7a5e', gap: '#5b7486', rows: 5, seed: 5, paint: '#a5c3d6', wear: .335 }),
    'lace-linen': (g) => {
      weave(g, '#ece2cf', 30, 21, 4);
      const doily = (c) => {
        c.globalAlpha = .82; c.strokeStyle = '#fffdf7'; c.fillStyle = '#fffdf7';
        for (let i = 0; i < 16; i++) { c.save(); c.rotate(i * Math.PI / 8); c.lineWidth = 5; c.beginPath(); c.arc(0, -98, 17, Math.PI * .95, Math.PI * 2.05); c.stroke(); dot(c, 0, -98, 6, '#fffdf7'); c.lineWidth = 3; c.beginPath(); c.ellipse(0, -62, 8, 20, 0, 0, 7); c.stroke(); dot(c, 0, -36, 3.6, '#fffdf7'); c.restore(); }
        for (const [r, w] of [[86, 4], [80, 1.5], [40, 3], [28, 3]]) { c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
        for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * Math.PI / 4); oval(c, 0, -14, 4.5, 10, 0, '#fffdf7'); c.restore(); }
      };
      wrap(g, 180, 180, 0, 1.25, doily); wrap(g, 540, 540, 0, 1.25, doily);
      wrap(g, 540, 180, 0, .5, doily); wrap(g, 180, 540, 0, .5, doily);
    },
    'snack-quilt': (g) => {
      const s = N / 4, r = rng(8), cloth = ['#f3d9b1', '#bcd6c6', '#f0bfae', '#cfdcea', '#f5e3a8', '#e3cfe0'];
      const pick = [0, 1, 2, 3, 4, 3, 0, 5, 1, 2, 5, 0, 3, 4, 1, 2], show = ['popcorn', '', 'dots', '', '', 'strawberry', '', 'check', 'stripe', '', 'cookie', '', '', 'dots', '', 'donut'];
      const threads = noise(3, 180, 180);
      pick.forEach((c, i) => {
        const x = i % 4 * s, y = (i >> 2) * s; g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip(); g.fillStyle = cloth[c]; g.fillRect(x, y, s, s); g.translate(x, y);
        const ink = '#ffffff8c', kind = show[i] || ['stripe', 'dots', 'check', 'plain'][Math.floor(r() * 4)];
        g.fillStyle = ink;
        if (kind === 'stripe') for (let k = 9; k < s; k += 27) g.fillRect(k, 0, 12, s);
        if (kind === 'check') for (let k = 0; k < s; k += 36) { g.fillRect(k, 0, 18, s); g.fillRect(0, k, s, 18); }
        if (kind === 'dots') for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) dot(g, 15 + a * 30 + (b & 1 ? 0 : 0), 15 + b * 30, 6, ink);
        if (snacks[kind]) { g.translate(s / 2, s / 2); g.scale(1.75, 1.75); g.globalAlpha = .9; snacks[kind](g); }
        g.restore();
      });
      const d = g.getImageData(0, 0, N, N); // cloth texture, and soft folds at the seams
      for (let i = 0; i < N * N; i++) { const x = i % N, y = i / N | 0, e = Math.min(x % s, s - x % s, y % s, s - y % s), k = (threads(x, y) - .5) * 22 + (((x >> 1) + (y >> 1)) & 1 ? 3 : -3) - Math.max(0, 9 - e) * 3.4; for (let q = 0; q < 3; q++) d.data[i * 4 + q] += k; }
      g.putImageData(d, 0, 0);
      g.strokeStyle = '#fffaf0'; g.lineWidth = 2.4; g.setLineDash([9, 9]);
      for (let i = 0; i < 16; i++) g.strokeRect(i % 4 * s + 12, (i >> 2) * s + 12, s - 24, s - 24);
    },
    felt: (g) => { // grey nap, laid over any plain colour
      const a = noise(1, 360, 360), b = noise(2, 120, 200), c = noise(4, 9, 9);
      pixels(g, (x, y) => { const v = 128 + (a(x, y) - .5) * 58 + (b(x, y) - .5) * 26 + (c(x, y) - .5) * 9; return [v, v, v]; });
    },
    /* ── Themes ── quiet enough to sit under a hand of cards. */
    'movie-night': (g) => { flat(g, '#5a2130'); for (let k = 0; k < N; k += 90) { g.fillStyle = '#641f33'; g.fillRect(k, 0, 45, N); }
      const star = (c) => shape(c, 'M0-13 4-4 13 0 4 4 0 13-4 4-13 0-4-4Z', '#e9b75f');
      const ticket = (c) => { shape(c, 'M-26-14H26V-5A6 6 0 0 0 26 7V16H-26V7A6 6 0 0 0-26-5Z', '#e9b75f'); shape(c, 'M13-10V13', '', '#a8702c', 2); shape(c, 'M-6-8-3-2 4-1-1 4 0 11-6 7-12 11-11 4-16-1-9-2Z', '#a8702c'); };
      scatter(g, 4, 24, 118, [snacks.popcorn, star, ticket, star], 1.05); },
    'garden-party': (g) => { flat(g, '#2f6049');
      const leaf = (c) => { shape(c, 'M0 34C-24 14-20-18 0-36 20-18 24 14 0 34Z', '#3f7a57'); shape(c, 'M0 32V-26M0 14-10 4M0 14 10 4M0 0-9-9M0 0 9-9', '', '#2f6049', 2); };
      const daisy = (c) => { for (let i = 0; i < 9; i++) { c.save(); c.rotate(i * 2 * Math.PI / 9); oval(c, 0, -15, 5.4, 11, 0, '#f6ead0'); c.restore(); } dot(c, 0, 0, 7.5, '#e7b04b'); };
      const bee = (c) => { oval(c, -7, -13, 7, 12, -.5, '#dcebe4c8'); oval(c, 7, -13, 7, 12, .5, '#dcebe4c8'); oval(c, 0, 0, 17, 11, 0, '#e7b04b'); c.fillStyle = '#3a2a17'; c.fillRect(-6, -10, 4.5, 20); c.fillRect(3, -10, 4.5, 20); dot(c, 14, -2, 1.8, '#3a2a17'); };
      const berry = (c) => { dot(c, -8, 5, 8, '#c9574f'); dot(c, 8, 5, 8, '#c9574f'); shape(c, 'M-8-3Q-3-16 2-20 7-12 8-3', '', '#7fae7a', 2.4); };
      scatter(g, 12, 32, 96, [leaf, daisy, leaf, bee, leaf, berry], 1.1, 5); },
    'dino-dig': (g) => { flat(g, '#5c4a37'); const n = noise(9, 200, 200); const d = g.getImageData(0, 0, N, N); for (let i = 0; i < N * N; i++) { const k = (n(i % N, i / N | 0) - .5) * 20; for (let q = 0; q < 3; q++) d.data[i * 4 + q] += k; } g.putImageData(d, 0, 0);
      const bone = (c) => { for (const [x, y] of [[-26, -7], [-26, 7], [26, -7], [26, 7]]) dot(c, x, y, 9, '#e6d6b4'); c.fillStyle = '#e6d6b4'; c.fillRect(-26, -6, 52, 12); };
      const foot = (c) => { oval(c, 0, 12, 11, 13, 0, '#453627'); oval(c, -13, -9, 5, 15, -.45, '#453627'); oval(c, 0, -14, 5.4, 17, 0, '#453627'); oval(c, 13, -9, 5, 15, .45, '#453627'); };
      const shell = (c) => { c.strokeStyle = '#b99a68'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); for (let a = 0; a < 15; a += .2) c.lineTo(Math.cos(a) * a * 1.75, Math.sin(a) * a * 1.75); c.stroke(); };
      const fern = (c) => { shape(c, 'M0 34Q4 0 0-34', '', '#8aa063', 3); for (let i = 0; i < 6; i++) { const y = 24 - i * 10, l = 19 - i * 2.4; oval(c, -l * .6, y - 6, l * .62, 3.6, .5, '#8aa063'); oval(c, l * .6 + 2, y - 6, l * .62, 3.6, -.5, '#8aa063'); } };
      scatter(g, 31, 28, 106, [foot, bone, foot, shell, foot, fern], 1.05, 6); },
    'deep-space': (g) => { flat(g, '#1c2147'); const n = noise(6, 4, 4), d = g.getImageData(0, 0, N, N); for (let i = 0; i < N * N; i++) { const k = n(i % N, i / N | 0); d.data[i * 4] += k * 30; d.data[i * 4 + 1] += k * 6; d.data[i * 4 + 2] += k * 34; } g.putImageData(d, 0, 0);
      const r = rng(15); for (let i = 0; i < 120; i++) dot(g, 6 + r() * (N - 12), 6 + r() * (N - 12), .8 + r() * 1.7, '#ffffff' + ['66', '99', 'cc'][i % 3]);
      const ringed = (c) => { dot(c, 0, 0, 20, '#d98a5b'); oval(c, -5, -7, 11, 4, -.3, '#eab183'); c.strokeStyle = '#f0d9a6'; c.lineWidth = 4; c.beginPath(); c.ellipse(0, 0, 34, 9, -.35, -.5, 3.6); c.stroke(); };
      const moon = (c) => { dot(c, 0, 0, 17, '#a9b3d6'); dot(c, -5, -4, 4.4, '#8791ba'); dot(c, 6, 5, 3.4, '#8791ba'); dot(c, 5, -8, 2.4, '#8791ba'); };
      const rocket = (c) => { shape(c, 'M-7 22 0 40 7 22Z', '#f3b04a'); shape(c, 'M-10 8-20 24-9 20ZM10 8 20 24 9 20Z', '#d8604f'); shape(c, 'M0-34C14-18 14 4 9 22H-9C-14 4-14-18 0-34Z', '#eef0f7'); dot(c, 0, -7, 5.6, '#5f8fd0'); };
      const star = (c) => shape(c, 'M0-15 3.4-3.4 15 0 3.4 3.4 0 15-3.4 3.4-15 0-3.4-3.4Z', '#f5dd92');
      scatter(g, 40, 18, 138, [ringed, star, moon, star, rocket, star], 1.1, 1.4); },
    'coral-reef': (g) => { flat(g, '#175f70');
      for (let y = 0; y < N; y += 60) { g.strokeStyle = '#20707f'; g.lineWidth = 5; g.beginPath(); for (let x = 0; x <= N; x += 6) g.lineTo(x, y + 30 + Math.sin(x / N * Math.PI * 16 + y / 60 * 1.57) * 9); g.stroke(); }
      const fish = (a, b) => (c) => { shape(c, 'M-20 0-38-14V14Z', b); shape(c, 'M-26 0C-10-24 18-20 30 0 18 20-10 24-26 0Z', a); shape(c, 'M4-16Q12 0 4 16', '', b, 5); dot(c, 18, -4, 3, '#14303a'); };
      const starfish = (c) => { shape(c, 'M0-25 7-8 25-6 11 6 16 24 0 14-16 24-11 6-25-6-7-8Z', '#e8a15c', '#e8a15c', 7); for (let i = 0; i < 5; i++) { c.save(); c.rotate(i * 1.2566); dot(c, 0, -13, 2.2, '#f9d7a2'); c.restore(); } };
      const weed = (c) => { for (const x of [-12, 0, 12]) shape(c, `M${x} 32Q${x - 14} 14 ${x} 0 ${x + 14}-14 ${x}-${30 - Math.abs(x)}`, '', '#4fa184', 6); };
      const bubbles = (c) => { for (const [x, y, q] of [[0, 8, 9], [10, -10, 5.5], [-6, -16, 3.5]]) { c.strokeStyle = '#a7dbe0'; c.lineWidth = 2.4; c.beginPath(); c.arc(x, y, q, 0, 7); c.stroke(); } };
      scatter(g, 22, 24, 116, [fish('#ef8f5a', '#fbe3bd'), bubbles, weed, fish('#f2c558', '#e07f4d'), starfish, bubbles], 1.05, .7); },
    'autumn-walk': (g) => { flat(g, '#6b3524');
      const oak = (fill, vein) => (c) => { shape(c, 'M0 26C-6 24-13 24-12 17-22 18-24 8-17 5-27 1-24-10-15-9-19-20-8-24-5-18-4-27 0-32 0-32S4-27 5-18C8-24 19-20 15-9 24-10 27 1 17 5 24 8 22 18 12 17 13 24 6 24 0 26Z', fill); shape(c, 'M0 38V-22M0 14-9 7M0 14 9 7M0 0-9-7M0 0 9-7', '', vein, 2.2); };
      const acorn = (c) => { shape(c, 'M-13-3H13C14 13 5 22 0 27-5 22-14 13-13-3Z', '#c98a45'); shape(c, 'M-16-3C-16-18 16-18 16-3Z', '#8a5630'); shape(c, 'M0-13V-22', '', '#8a5630', 4); };
      const mushroom = (c) => { shape(c, 'M-7 0H7L9 22H-9Z', '#f2e2c6'); shape(c, 'M-25 3C-22-26 22-26 25 3Z', '#c8503d'); dot(c, -9, -8, 4, '#f7ead2'); dot(c, 7, -11, 4.6, '#f7ead2'); dot(c, 14, -2, 3, '#f7ead2'); };
      scatter(g, 55, 26, 110, [oak('#d98b3a', '#a8602a'), acorn, oak('#c4572f', '#8c3a1f'), oak('#dcb04a', '#a87c2c'), mushroom, oak('#a8492c', '#7a3220')], 1.1, 6); },
    'snow-day': (g) => { flat(g, '#2f5583'); const r = rng(5); for (let i = 0; i < 70; i++) dot(g, 6 + r() * (N - 12), 6 + r() * (N - 12), 1.6 + r() * 2.2, '#ffffff88');
      const flake = (c) => { for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * Math.PI / 3); shape(c, 'M0 0V-25M0-13-7-20M0-13 7-20', '', '#e4effb', 3); c.restore(); } };
      const pine = (c) => { shape(c, 'M-4 20H4V32H-4Z', '#7a5236'); shape(c, 'M0-34 17-10H9L23 8H12L27 24H-27L-12 8H-23L-9-10H-17Z', '#3c7d63'); shape(c, 'M0-34 9-21Q4-17 0-21-4-17-9-21Z', '#f3f8fd'); };
      const mitten = (c) => { shape(c, 'M-14 14V-8C-14-24 10-24 11-8L20-10C27-9 25 2 11 8V14Z', '#cc5149'); shape(c, 'M-17 13H14V24H-17Z', '#f3f8fd'); };
      const cocoa = (c) => { shape(c, 'M16-6C32-8 32 14 14 12', '', '#f0e2cc', 5); shape(c, 'M-18-12H18L14 22H-14Z', '#f0e2cc'); oval(c, 0, -12, 18, 5.5, 0, '#70452d'); dot(c, -5, -14, 4.5, '#fffaf2'); dot(c, 5, -13, 4.5, '#fffaf2'); };
      scatter(g, 71, 24, 116, [flake, pine, flake, mitten, flake, cocoa], 1.08, .8); }
  };
  // Plain colours are the felt tile over a colour, so only swatches are drawn.
  const FELTS = { teal: '#1c6b68', plum: '#5a3a63', charcoal: '#363c44', sky: '#9cc7e2', mint: '#a9d6bd', coral: '#eda18a', oat: '#e2d3b0' };
  window.tiles = Object.keys(TILES); window.felts = Object.keys(FELTS);
  window.draw = (name) => {
    const [c, g] = canvas();
    if (FELTS[name]) {
      TILES.felt(g); const d = g.getImageData(0, 0, N, N), f = hex(FELTS[name]);
      for (let i = 0; i < N * N; i++) { const k = (d.data[i * 4] - 128) * .5; for (let q = 0; q < 3; q++) d.data[i * 4 + q] = f[q] + k; } g.putImageData(d, 0, 0);
    } else TILES[name](g);
    document.body.replaceChildren(c); c.style.display = 'block';
  };
}

const only = process.argv.slice(2), temp = mkdtempSync(join(tmpdir(), 'table-tiles-'));
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 720, height: 720 } });
await page.setContent('<body style="margin:0">');
await page.evaluate(paint);
const [tiles, felts] = await page.evaluate(() => [window.tiles, window.felts]);
for (const name of [...tiles, ...felts].filter((n) => !only.length || only.includes(n))) {
  await page.evaluate((n) => window.draw(n), name);
  const png = join(temp, name + '.png');
  writeFileSync(png, await page.screenshot());
  // Shown at 480 px, so 720 keeps it crisp on phones. Felt is only noise.
  if (tiles.includes(name)) execFileSync('cwebp', ['-quiet', '-q', name === 'felt' ? '40' : '74', '-m', '6', ...(name === 'felt' ? ['-crop', '0', '0', '720', '720', '-resize', '360', '360'] : []), png, '-o', OUT + name + '.webp']);
  if (name !== 'felt') execFileSync('cwebp', ['-quiet', '-q', '78', '-m', '6', '-crop', '0', '40', '528', '336', '-resize', '176', '112', png, '-o', OUT + name + '-swatch.webp']);
}
await browser.close(); rmSync(temp, { recursive: true });
console.log('Drew', only.length || tiles.length + felts.length, 'table backgrounds');
