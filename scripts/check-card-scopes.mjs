// Exercise the actual Playwright filter without launching browsers.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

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
  for (const suite of ['arcade-header', 'arcade-layout', 'arcade-mobile', 'arcade-daily',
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
