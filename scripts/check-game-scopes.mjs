// Exercise the actual Playwright filter without launching browsers.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { games, selection } from './visual-scope.mjs';

// One inventory for every isolated game. Check the same regex Playwright
// receives against real file names, titles and tags without 52 CLI startups.
const inventory = JSON.parse(execFileSync(process.execPath,
  ['scripts/visual-scope.mjs', 'all', '--list', '--reporter=json'],
  { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }));
function cases(suite) {
  return [...suite.specs, ...(suite.suites ?? []).flatMap(cases)];
}
const specs = inventory.suites.flatMap(cases);
const combined = new Set();
function selected(mode) {
  const { files, grep } = selection(mode);
  const pattern = new RegExp(grep);
  return specs.filter(spec => files.includes(spec.file) &&
    pattern.test([spec.file, spec.title, ...spec.tags.map(t => '@' + t)].join(' ')));
}
const daily = specs.find(t => t.title.startsWith('daily hub:'));
const MARKED = ["2048","asteroid-destroyer","cascade","crossbar-challenge","crossword",
  "dribble-rush","flag-frenzy","flappy-snacky","free-kick-curl","goalkeeper-hero",
  "golf-solitaire","header-hero","kakuro","keepy-uppy","penalty-shootout","pyramid",
  "snackwords","snacky-worm","snakes-and-ladders","soccer-trivia-sprint","sudoku",
  "table-tennis","target-shooting-arena","thirteen","tripeaks"];
const stores = specs.find(t => t.title.startsWith('Brain Games badges'));
for (const slug of MARKED) assert.ok(games.has(slug), slug);
for (const spec of [daily, stores]) {
  assert.ok(spec.tags.length > 1);
  for (const tag of spec.tags) {
    if (tag !== 'game-arcade-index') assert.ok(games.has(tag.slice(5)), tag);
  }
}
for (const game of games) {
  const tests = selected('game-' + game);
  if (MARKED.includes(game)) {
    assert.ok(tests.some(t => t.file === 'arcade-keyboard.spec.mjs' && t.tags.includes('game-' + game)),
      'Missing key exercise for ' + game);
  }
  for (const suite of ['arcade-mobile','arcade-layout','brain-offer']) {
    assert.ok(tests.some(t => t.file === suite + '.spec.mjs'), game + ' missed ' + suite);
  }
  for (const spec of specs) {
    const tags = spec.tags.filter(t => t.startsWith('game-'));
    if (!tags.length) continue;
    assert.equal(tests.includes(spec), tags.includes('game-' + game) || tags.includes('game-all'),
      game + ' selected incorrectly for ' + spec.file + ' ' + spec.title);
  }
  for (const test of tests) combined.add(test);
}
assert.deepEqual(new Set(selected([...games].map(g => 'game-' + g).join(','))), combined);
console.log('Verified selection for', games.size, 'games');

function list(mode) {
  const output = execFileSync(process.execPath,
    ['scripts/visual-scope.mjs', mode, '--list', '--reporter=list'], { encoding: 'utf8' });
  const tests = output.split(/\r?\n/).filter(line => line.includes('.spec.mjs:'));
  assert.ok(tests.length, 'No tests listed for ' + mode);
  assert.equal(new Set(tests).size, tests.length, 'Duplicate case in ' + mode);
  return tests;
}

const thirteen = list('game-thirteen');
const solitaire = list('game-solitaire');
const both = list('game-thirteen,game-solitaire');
assert.deepEqual(new Set(both), new Set([...thirteen, ...solitaire]));

for (const tests of [thirteen, solitaire]) {
  for (const suite of ['arcade-layout', 'arcade-mobile', 'arcade-daily',
    'arcade-webp', 'brain-offer', 'resume']) {
    assert.ok(tests.some(t => t.trimStart().startsWith(suite + '.spec.mjs:')), 'Missing ' + suite);
  }
  assert.doesNotMatch(tests.join('\n'), /Golf Solitaire|Spider Solitaire|Rummy 500|Kakuro|Weekly five/i);
}
for (const title of ['keyboard alone', 'multiplayer chooser', 'store badge and reminder',
  'cached Thirteen', 'practice uses the table', 'rules table']) {
  assert.ok(thirteen.some(t => t.includes(title)), 'Missing Thirteen case: ' + title);
}
for (const title of ['Klondike Daily', 'reopen and restart', 'cancelled drag', 'art failure',
  'Jump back in restores', 'shows the right store']) {
  assert.ok(solitaire.some(t => t.includes(title)), 'Missing Solitaire case: ' + title);
}
assert.equal(solitaire.filter(t => t.trimStart().startsWith('arcade.spec.mjs:')).length, 6);
console.log('Card scope counts (Thirteen, Solitaire, combined)', thirteen.length, solitaire.length, both.length);
