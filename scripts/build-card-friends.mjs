// Crops the reviewed character portraits for the optional "SnackPack
// characters" setting in the card games: twelve court cards and three seats.
// Run: node scripts/build-card-friends.mjs
// Codex batch 3 can replace the twelve court files under the same names.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

// [file, character, face centre x, face centre y, crop width], as shares of the portrait.
const COURTS = [
  ['11-spade', 'snack-spector', .46, .29, .66], ['12-spade', 'tick-tusk', .5, .32, .7], ['13-spade', 'captain-beakon', .47, .28, .6],
  ['11-heart', 'pork-ulele', .46, .27, .66], ['12-heart', 'eggs-benedict', .31, .23, .46], ['13-heart', 'cluck-oclock', .54, .3, .6],
  ['11-diamond', 'corgi-on-the-cob', .66, .3, .58], ['12-diamond', 'lionnaise', .5, .32, .76], ['13-diamond', 'leo-lemonade', .57, .3, .56],
  ['11-club', 'marmalade-whiskers', .5, .31, .66], ['12-club', 'meow-inara', .4, .3, .62], ['13-club', 'professor-hooten', .47, .25, .52],
];
const SEATS = [['fox', 'foxy-lox', .5, .29, .62], ['rabbit', 'hop-tart', .5, .3, .52], ['squirrel', 'nutmeg', .42, .28, .56]];

const out = new URL('../play/card-friends/', import.meta.url);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(), page = await browser.newPage();
let total = 0;
for (const [list, w, h] of [[COURTS, 200, 220], [SEATS, 112, 112]]) for (const [file, id, x, y, size] of list) {
  const src = 'data:image/webp;base64,' + readFileSync(new URL(`../characters/media/${id}-960.webp`, import.meta.url), 'base64');
  const data = await page.evaluate(async ({ src, w, h, x, y, size }) => {
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'), g = c.getContext('2d'), n = img.naturalWidth, cw = size * n, ch = cw * h / w;
    c.width = w; c.height = h;
    g.fillStyle = '#f5e8d0'; g.fillRect(0, 0, w, h);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, x * n - cw / 2, y * n - ch / 2, cw, ch, 0, 0, w, h);
    return c.toDataURL('image/webp', .84);
  }, { src, w, h, x, y, size });
  const bytes = Buffer.from(data.split(',')[1], 'base64');
  total += bytes.length;
  writeFileSync(new URL(file + '.webp', out), bytes);
}
await browser.close();
console.log(`Card friends: ${COURTS.length + SEATS.length} pictures, ${Math.round(total / 1024)} KB.`);
