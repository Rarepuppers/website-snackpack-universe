import assert from 'node:assert/strict';
import { metadataOnly, scope, selection } from './visual-scope.mjs';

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
  'play/index.html', 'play/unknown/index.html', 'play/store.js', 'play/brain-games/demo/index.html', 'tests/visual/new.spec.mjs', 'scripts/visual-scope.mjs', 'package-lock.json']) {
  assert.equal(scope([...launch, 'read/index.html', shared]), 'all');
}

assert.equal(scope(['play/lilyhook-bay/index.html']), 'game-lilyhook-bay');
assert.equal(scope(['play/labs/lilyhook-bay/engine.js']), 'game-lilyhook-bay');
assert.equal(scope(['play/labs/lilyhook-bay/dev/sim.js']), 'none');
assert.ok(selection('game-lilyhook-bay').files.includes('lilyhook-page.spec.mjs'));

const game = 'play/thirteen/index.html';
assert.equal(scope([game]), 'game-thirteen');
assert.equal(scope(['play/typing/index.html']), 'game-typing');
assert.equal(scope(['read/events/christmas/index.html']), 'christmas');
assert.equal(scope(['read/animal-architects/pages/1.webp']), 'book');
assert.equal(scope([game, ...launch, 'play/solitaire/board.js']), 'game-solitaire,game-thirteen,site');
assert.equal(scope(['read/index.html', game, ...launch]), 'game-thirteen,reads');
assert.equal(scope(['play/thirteen/rooms.js', 'play/shared-assets/foo.png']), 'all');
assert.equal(scope(['tests/visual/helpers/save.mjs']), 'all');
assert.equal(scope(['play/last-bastion/a.js', 'sitemap.xml']), 'none');
assert.equal(scope(['privacy/last-bastion/index.html']), 'none'); // Dedicated Last Bastion job
assert.equal(scope(['unknown.json']), 'all');
assert.throws(() => selection('game-.*'));
assert.throws(() => selection('none'));
const page = '<head>\n<title>Original</title>\n<meta name="description" content="Before">\n</head><body>Game</body>';
assert.ok(metadataOnly(page, page.replace('Original','Updated').replace('Before','After')));
for (const changed of ['Game', 'description', 'head']) {
  assert.ok(!metadataOnly(page, page.replace(changed,'Other')));
}
for (const [mode, expected] of Object.entries({
  'game-thirteen': ['arcade-thirteen','thirteen-practice','resume','arcade-layout','arcade-mobile','arcade-keyboard','site-events'],
  'game-solitaire': ['klondike-controls','arcade-verified-deals','arcade','resume'],
  'game-2048': ['arcade-2048-art','arcade-2048-sizes','arcade-resume'],
  'game-sudoku': ['arcade-faq','arcade-keyboard'],
  'game-rummy-500': ['arcade-rummy','arcade-rules','arcade-final-art'],
  christmas: ['reads-christmas','reads-advent','reads-christmas-eve','reads-christmas-week','reads-pdf-events'],
  seo: ['site-events','reads-polish'],
  book: ['reads','reads-library','reads-quality','reads-polish'],
})) {
  const {files} = selection(mode);
  for (const spec of expected) assert.ok(files.includes(spec + '.spec.mjs'), mode + ' missed ' + spec);
}
const mixed = selection('game-solitaire,game-thirteen,reads');
for (const mode of ['game-thirteen', 'game-solitaire', 'reads']) {
  for (const file of selection(mode).files) assert.ok(mixed.files.includes(file), file);
}
assert.equal(new Set(mixed.files).size, mixed.files.length);
assert.ok(!selection('game-thirteen').files.includes('reads-christmas.spec.mjs'));

const both = selection('game-solitaire,game-thirteen');
assert.deepEqual([...both.files].sort(), [...new Set([
  ...selection('game-solitaire').files, ...selection('game-thirteen').files
])].sort());
assert.deepEqual(mixed.tagged, []);
assert.deepEqual(selection('game-thirteen,site').tagged, []);
assert.ok(selection('game-spider-solitaire').tagged.includes('resume.spec.mjs'));
assert.ok(!selection('game-solitaire').files.some(f => /golf|spider|rotation/.test(f)));
assert.ok(selection('game-rummy-500').files.includes('klondike-controls.spec.mjs'));
