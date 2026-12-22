import assert from 'node:assert/strict';
import { scope } from './visual-scope.mjs';

const launch = ['apps/index.html', 'apps/lilyhook-bay/index.html', 'assets/qrcodes/lilyhook-bay-apple.svg',
  'data/app-catalog.json', 'guides/short-break-games/index.html', 'index.html', 'llms.txt', 'sitemap.xml'];
assert.equal(scope(launch), 'site');
assert.equal(scope(['apps/example/index.html']), 'site');
assert.equal(scope(['tests/visual/homepage-reflow.spec.mjs']), 'site');
assert.equal(scope(['play/labs/demo/index.html', 'docs/notes.md', 'play/last-bastion/game.js']), 'none');
for (const reading of ['read/story/index.html', 'tests/visual/reads.spec.mjs', 'characters/index.html']) {
  assert.equal(scope([reading, ...launch]), 'reads');
  assert.equal(scope([...launch, reading]), 'reads');
}
for (const shared of ['theme.js', 'assets/theme.css', 'tests/visual/__screenshots__/hub.png',
  'play/typing/index.html', 'tests/visual/new.spec.mjs', 'scripts/visual-scope.mjs', 'package-lock.json']) {
  assert.equal(scope([...launch, 'read/index.html', shared]), 'all');
}
