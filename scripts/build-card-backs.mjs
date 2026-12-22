// Draws the web card backs in play/table-art/backs. Each has its own pattern,
// is the same either way up, and stays readable from 40 px to 130 px wide.
//   node scripts/build-card-backs.mjs
// The holiday backs are painted art; this only re-encodes those at one size.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const W = 300, H = 420, OUT = 'play/table-art/backs/';
const grid = (dx, dy, draw, stagger = false) => {
  let out = '';
  const cols = Math.ceil(W / dx / 2) + 1, rows = Math.ceil(H / dy / 2) + 1;
  for (let j = -rows; j <= rows; j++) for (let i = -cols; i <= cols; i++) {
    out += draw(W / 2 + i * dx + (stagger && j & 1 ? dx / 2 : 0), H / 2 + j * dy, i, j);
  }
  return out;
};
const poly = (n, r, inner, x, y, turn = 0) => Array.from({ length: n * 2 }, (_, i) => {
  const a = Math.PI * i / n - Math.PI / 2 + turn, q = i & 1 ? inner : r;
  return `${(x + Math.cos(a) * q).toFixed(1)},${(y + Math.sin(a) * q).toFixed(1)}`;
}).join(' ');
const star = (n, r, inner, x, y, fill) => `<polygon points="${poly(n, r, inner, x, y)}" fill="${fill}"/>`;
const diamond = (x, y, a, b, attrs) => `<path d="M${x} ${y - b}L${x + a} ${y}L${x} ${y + b}L${x - a} ${y}Z" ${attrs}/>`;
const petals = (n, r, w, x, y, fill) => Array.from({ length: n }, (_, i) =>
  `<ellipse cx="${x}" cy="${y - r / 2}" rx="${w}" ry="${r / 2}" fill="${fill}" transform="rotate(${360 * i / n} ${x} ${y})"/>`).join('');
const SPADE = 'M0-34C10-20 32-8 32 12c0 13-17 19-27 7 1 10 4 16 11 20h-32c7-4 10-10 11-20-10 12-27 6-27-7C-32-8-10-20 0-34Z';
// A two-ended spade, so the card has no right way up.
const spades = (x, y, s, fill) => [0, 180].map((t) => `<path d="${SPADE}" fill="${fill}" transform="translate(${x} ${y}) rotate(${t}) translate(0 ${-44 * s}) scale(${s})"/>`).join('');

const DESIGNS = {
  'emerald-arcade': { base: ['#0f7a68', '#075045'], line: '#8fe3cf', body: (l) =>
    grid(38, 54, (x, y) => diamond(x, y, 19, 27, `fill="none" stroke="${l}" stroke-width="2"`) + diamond(x, y, 7.5, 10.5, `fill="${l}"`), false) +
    grid(38, 54, (x, y) => diamond(x + 19, y + 27, 7.5, 10.5, 'fill="#e9c46a"')),
    medal: (l) => `<ellipse cx="150" cy="210" rx="58" ry="80" fill="#075045" stroke="#e9c46a" stroke-width="4"/><ellipse cx="150" cy="210" rx="49" ry="71" fill="none" stroke="${l}" stroke-width="1.5"/>` + spades(150, 210, .72, '#fff6da') },
  'classic-navy': { base: ['#27569f', '#16356d'], line: '#c9dcff', body: (l) =>
    grid(48, 24, (x, y) => [22, 15, 8].map((r) => `<path d="M${x - r} ${y}A${r} ${r} 0 0 1 ${x + r} ${y}" fill="${r === 22 ? '#1d4585' : 'none'}" stroke="${l}" stroke-width="2.2"/>`).join(''), true),
    mirror: true,
    medal: (l) => `<circle cx="150" cy="210" r="56" fill="#16356d" stroke="${l}" stroke-width="4"/>` + star(16, 46, 34, 150, 210, l) + `<circle cx="150" cy="210" r="27" fill="#16356d"/>` + star(4, 23, 8, 150, 210, '#fff') },
  'felt-green': { base: ['#2f7f4a', '#17502d'], line: '#d5efc4', body: (l) =>
    grid(50, 50, (x, y) => petals(4, 24, 7.5, x, y, l) + `<circle cx="${x}" cy="${y}" r="4.5" fill="#17502d"/>`) +
    grid(50, 50, (x, y) => `<g transform="rotate(45 ${x + 25} ${y + 25})">${petals(4, 17, 4.5, x + 25, y + 25, '#8cc77f')}</g>`), medal: null },
  'snackpack-gold': { base: ['#f0b33f', '#c57a16'], line: '#fff2c4', body: (l) =>
    grid(44, 38, (x, y) => `<polygon points="${Array.from({ length: 6 }, (_, i) => `${(x + 24 * Math.sin(i * Math.PI / 3)).toFixed(1)},${(y + 24 * Math.cos(i * Math.PI / 3)).toFixed(1)}`)}" fill="none" stroke="${l}" stroke-width="3"/>` + star(6, 11, 5, x, y, l), true), medal: null },
  'royal-plum': { base: ['#7c3fa8', '#46206a'], line: '#ecc8ff', body: (l) =>
    grid(40, 40, (x, y) => `<circle cx="${x}" cy="${y}" r="28.3" fill="none" stroke="${l}" stroke-width="2"/><circle cx="${x + 20}" cy="${y}" r="3.6" fill="#f4c96b"/><circle cx="${x}" cy="${y + 20}" r="3.6" fill="#f4c96b"/>`), medal: null },
  'midnight-neon': { base: ['#131b3a', '#090d20'], line: '#45f0d6', body: (l) =>
    [1, -1].map((s) => `<g transform="translate(150 210) scale(1 ${s})">${Array.from({ length: 11 }, (_, i) =>
      `<path d="M-150 ${-18 - i * 30}L0 ${-88 - i * 30}L150 ${-18 - i * 30}" transform="translate(0 60)" fill="none" stroke="${i % 3 === 0 ? '#ff5fb0' : i % 3 === 1 ? l : '#6f8bff'}" stroke-width="5"/>`).join('')}</g>`).join(''),
    medal: (l) => diamond(150, 210, 62, 76, `fill="#090d20" stroke="${l}" stroke-width="5"`) + diamond(150, 210, 40, 50, 'fill="none" stroke="#ff5fb0" stroke-width="4"') + star(4, 28, 8, 150, 210, '#fff') },
  'marble-rose': { base: ['#fbe3ea', '#f0b9c9'], line: '#b83a63', body: (l) =>
    grid(56, 56, (x, y) => petals(6, 23, 7, x, y, l) + `<circle cx="${x}" cy="${y}" r="6" fill="#ffe08a"/>`, true) +
    grid(56, 56, (x, y) => star(4, 11, 3.5, x + 28, y, '#d9809c'), true), medal: null },
  'obsidian-star': { base: ['#22252e', '#0c0e14'], line: '#e8bd5a', body: (l) =>
    Array.from({ length: 48 }, (_, i) => `<path d="M150 210L${150 + 330 * Math.cos((i - .22) * Math.PI / 24)} ${210 + 330 * Math.sin((i - .22) * Math.PI / 24)}L${150 + 330 * Math.cos((i + .22) * Math.PI / 24)} ${210 + 330 * Math.sin((i + .22) * Math.PI / 24)}Z" fill="${l}" opacity="${i & 1 ? .95 : .45}"/>`).join(''),
    medal: (l) => `<circle cx="150" cy="210" r="76" fill="#0c0e14" stroke="${l}" stroke-width="5"/><circle cx="150" cy="210" r="65" fill="none" stroke="${l}" stroke-width="2"/>` + star(8, 54, 20, 150, 210, l) + star(8, 26, 10, 150, 210, '#fff3cf') }
};

function svg({ base, line, body, medal, mirror }) {
  const art = body(line);
  // Scales point one way, so the lower half is the upper half turned round.
  const field = mirror
    ? `<g clip-path="url(#top)">${art}</g><g clip-path="url(#top)" transform="rotate(180 150 210)">${art}</g>` : art;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>
    <linearGradient id="g" x2="0" y2="1"><stop stop-color="${base[1]}"/><stop offset=".5" stop-color="${base[0]}"/><stop offset="1" stop-color="${base[1]}"/></linearGradient>
    <clipPath id="in"><rect x="17" y="17" width="266" height="386" rx="17"/></clipPath><clipPath id="top"><rect width="300" height="210"/></clipPath></defs>
    <rect width="300" height="420" fill="#fffdf6"/><rect x="17" y="17" width="266" height="386" rx="17" fill="url(#g)"/>
    <g clip-path="url(#in)">${field}</g>
    <rect x="28" y="28" width="244" height="364" rx="10" fill="none" stroke="${base[1]}" stroke-width="9"/>
    <rect x="28" y="28" width="244" height="364" rx="10" fill="none" stroke="${line}" stroke-width="3"/>
    ${medal ? medal(line) : ''}</svg>`;
}

const HOLIDAY = ['winter-hearth', 'christmas-star', 'christmas-bauble', 'snowberry-wreath', 'gilded-bell', 'silent-night-star'];
const temp = mkdtempSync(join(tmpdir(), 'card-backs-'));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: W, height: H } });
for (const [name, design] of Object.entries(DESIGNS)) {
  await page.setContent(`<body style="margin:0">${svg(design)}`);
  const png = join(temp, name + '.png');
  writeFileSync(png, await page.screenshot());
  execFileSync('cwebp', ['-quiet', '-q', '84', '-m', '6', png, '-o', OUT + name + '.webp']);
}
await browser.close();
for (const name of HOLIDAY) {
  const from = ['pro-hand-painted/card-decks', 'card-decks'].map((d) => `play/shared-assets/game-ui/${d}/backs/${name}.png`).find(existsSync);
  execFileSync('cwebp', ['-quiet', '-q', '84', '-m', '6', '-resize', String(W), '0', from, '-o', OUT + name + '.webp']);
}
rmSync(temp, { recursive: true });
console.log('Drew', Object.keys(DESIGNS).length, 'card backs and resized', HOLIDAY.length);
