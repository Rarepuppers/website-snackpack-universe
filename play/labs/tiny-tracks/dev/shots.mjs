#!/usr/bin/env node
// Screenshot board for the prototype, with real animation frames.
//   PLAYWRIGHT_HOME=<website checkout> node dev/shots.mjs <outDir> [baseUrl]
// baseUrl defaults to http://localhost:4211/play/labs/tiny-tracks/ (any static
// server rooted at the website checkout works). Headless timings say nothing
// about phone speed; use it for pictures and console errors only.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const home = process.env.PLAYWRIGHT_HOME || process.cwd();
const { chromium } = createRequire(path.join(home, 'package.json'))('playwright');
const out = process.argv[2] || 'shots';
const base = process.argv[3] || 'http://localhost:4211/play/labs/tiny-tracks/';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 400, height: 820 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error' && !/vibrate|cloudflareinsights|beacon/i.test(m.text())) errors.push(m.text()); });

async function open(q) {
  await page.goto(base + q, { waitUntil: 'load' });
  await page.waitForFunction(() => window.TTDebug);
  await page.waitForTimeout(400);
}
async function shot(name) { await page.screenshot({ path: path.join(out, name + '.png') }); console.log('wrote', name); }

await open('?all=1');
await page.evaluate(() => localStorage.clear());
await open('?all=1');
await shot('01-levels');

await open('?level=1');
await shot('02-first-line-build');

// Level 6: the short route spills a crate on the bend.
await open('?level=6&all=1');
await page.evaluate(() => {
  const D = window.TTDebug, S = D.state;
  S.layout = { '4,2': { p: 'S', r: 0 }, '4,3': { p: 'C', r: 3 }, '3,3': { p: 'R', r: 1 }, '2,3': { p: 'S', r: 1 } };
  D.view.setLayout(S.layout); document.getElementById('order').classList.add('tucked'); D.go();
});
await page.waitForTimeout(2150);
await shot('03-steady-spill');
await page.waitForTimeout(2600);
await shot('04-steady-result');

// Level 8: honey on two drops in a row cracks; then the right answer.
await open('?level=8&all=1&solve=1');
await page.evaluate(() => document.getElementById('order').classList.add('tucked'));
await shot('05-beehive-solved');

// A broken track: the train runs off the end and raises its flag.
await open('?level=3&all=1');
await page.evaluate(() => {
  const D = window.TTDebug, S = D.state;
  S.layout = { '1,3': { p: 'C', r: 0 }, '2,3': { p: 'S', r: 1 } };
  D.view.setLayout(S.layout); document.getElementById('order').classList.add('tucked'); D.go();
});
await page.waitForTimeout(3600);
await shot('06-bridge-gap-fail');

await open('?level=12&all=1&solve=1');
await page.evaluate(() => { document.getElementById('order').classList.add('tucked'); window.TTDebug.go(); });
await page.waitForTimeout(3000);
await shot('07-grand-run');

await open('?level=12&all=1&solve=1&ui=0&yaw=0.55');
await page.waitForTimeout(300);
await shot('08-grand-clean');

console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
if (errors.length) process.exit(1);
