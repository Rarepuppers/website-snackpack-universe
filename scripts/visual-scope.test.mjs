import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { appPageEdits, cacheBumpOnly, copyOnly, arcadeCheckout, visualTestsOnly, bastionChecks, tileCopyOnly, integrityChecks, metadataOnly, scope, selection } from './visual-scope.mjs';

const worker = 'const CACHE = "snackpack-arcade-v99";\ninstall();';
const bumped = worker.replace('v99', 'v100');
assert.ok(cacheBumpOnly(worker, bumped));
for (const other of [worker, '', bumped + '\nfetch();', bumped.replace('install', 'skip'), worker.replace('99','98')]) {
  assert.equal(cacheBumpOnly(worker, other), false);
}
const hiding = 'play/labs/whos-hiding/app.js';
assert.equal(scope([hiding]), 'spec-whos-hiding');
assert.equal(scope([hiding, 'sw.js']), 'all'); // no history
assert.equal(scope([hiding, 'theme.js']), 'all');
assert.deepEqual(selection('spec-arcade-faq,spec-whos-hiding').files.sort(), ['arcade-faq.spec.mjs','whos-hiding.spec.mjs']);

const launch = ['apps/index.html', 'apps/lilyhook-bay/index.html', 'assets/qrcodes/lilyhook-bay-apple.svg',
  'data/app-catalog.json', 'guides/short-break-games/index.html', 'index.html', 'llms.txt', 'sitemap.xml'];
const standalone = ['support/scribble-parade/index.html', 'privacy/hamelot/index.html',
  'privacy/hamelot/data-deletion/index.html'];
// The index includes all portfolio routes even on sparse CI runners.
const routes = execFileSync('git', ['ls-files', '-z', 'apps/', 'support/', 'privacy/'], { encoding: 'utf8' })
  .split('\0').filter(file => /^(apps|privacy|support)\/.+\/index\.html$/.test(file));
assert.ok(routes.length && appPageEdits(routes, 'HEAD', 'HEAD'));
for (const file of ['apps/index.html', 'support/index.html', 'site.css', 'apps/demo/assets/cover.jpg', 'read/demo/index.html'])
  assert.equal(appPageEdits([...standalone, file], 'HEAD', 'HEAD'), false, file);
assert.equal(appPageEdits(standalone), false);
const emptyTree = execFileSync('git', ['hash-object', '-t', 'tree', '--stdin'], { input: '', encoding: 'utf8' }).trim();
assert.equal(appPageEdits(routes, emptyTree, 'HEAD'), false);
assert.equal(appPageEdits(routes, 'HEAD', emptyTree), false);
assert.equal(scope([]), 'none');
assert.equal(scope(standalone), 'none');
assert.equal(scope([...standalone, 'theme.js']), 'all');
assert.equal(scope([...standalone, 'play/thirteen/index.html']), 'game-thirteen');
assert.ok(selection(scope([...launch, ...standalone, 'privacy/index.html'])).files.includes('discovery.spec.mjs'));
assert.equal(scope(['privacy/arcade/index.html']), 'spec-site-events');
assert.ok(selection('site').files.includes('discovery.spec.mjs'));
assert.ok(selection('site').files.includes('studio.spec.mjs'));
assert.equal(scope(['making-of/paint.webp','games/3d/index.html','about/studio.css']), 'spec-studio');
const skipped = { accounts: false, arcade: false, contrast: false, characters: false, javascript: false, tripeaks: false, thirteen: false, pdf: false, publication: false };
assert.deepEqual(integrityChecks([]), skipped);
assert.deepEqual(integrityChecks([...standalone, 'apps/index.html', 'data/app-catalog.json']), { ...skipped, characters: true });
for (const [check, inputs] of Object.entries({
  arcade: ['play/index.html', 'play/thirteen/index.html', 'sitemap.xml'],
  characters: ['characters/index.html', 'apps/teeter-racers/assets/maps/dinner.webp'],
  contrast: ['site.css', 'play/play.css'],
  javascript: ['sw.js', 'play/hub.js', 'read/library.js', 'scripts/check-javascript.mjs', 'play/last-bastion/game-assets/game.js'],
  tripeaks: ['play/tripeaks/index.html', 'scripts/tripeaks-solver.js', 'scripts/verify-tripeaks-deals.js'],
  thirteen: ['play/thirteen/index.html', 'play/thirteen/training.js', 'scripts/check-thirteen-difficulty.mjs'],
  pdf: ['read/story/index.html', 'read/story/story.pdf', 'data/read-publication-evidence.json',
    'data/read-collections.json', 'scripts/lib/read-collections.mjs', 'scripts/check-read-pdf-text.py'],
  publication: ['read/story/index.html', 'data/web-books.json', 'scripts/lib/read-collections.mjs', 'assets/story.webp', 'book.pdf'],
})) {
  for (const input of inputs) assert.ok(integrityChecks([...standalone, input])[check], input);
}
for (const input of ['.github/workflows/site-check.yml', 'package-lock.json', 'package.json']) {
  assert.ok(Object.values(integrityChecks([input])).every(Boolean), input);
}
// PR 321 changed test selection and one game spec. The previous rule
// ran all nine integrity groups, including book publication and PDF checks.
const routing = ['scripts/visual-scope.mjs', 'scripts/visual-scope.test.mjs'];
const gameChecks = [...routing, 'tests/visual/whos-hiding.spec.mjs'];
for (const path of [...routing, 'scripts/page-scope.mjs']) {
  assert.deepEqual(integrityChecks([path]), { ...skipped, javascript: true });
  assert.equal(scope([path]), 'none');
}
assert.deepEqual(integrityChecks(gameChecks), { ...skipped, javascript: true });
assert.equal(scope(gameChecks), 'spec-whos-hiding');
assert.equal(scope([...gameChecks, 'theme.js']), 'all');
assert.deepEqual(integrityChecks([...gameChecks, hiding, 'sw.js']), { ...skipped, javascript: true, arcade: true });
for (const path of ['scripts/lib/play-surface.mjs', 'scripts/lib/arcade-count.mjs',
  'scripts/build-breadcrumbs.mjs', 'assets/snack-haul-spotlight.css', 'assets/world-cup-2026-trophy.svg']) {
  assert.equal(integrityChecks([path]).publication, false, path);
}
for (const book of ['read/story/index.html', 'read/story/pages/art.webp', 'data/web-books.json',
  'scripts/test-read-publication.mjs', 'scripts/build-reading-practice.py', 'scripts/lib/read-srcset.mjs',
  'assets/story-covers/book.webp', 'assets/fonts/fonts.css', 'read/story/story.pdf']) {
  assert.ok(integrityChecks([...gameChecks, book]).publication, book);
}
assert.ok(integrityChecks([...gameChecks, 'read/story/story.pdf']).pdf);
assert.ok(scope([...routing, 'read/index.html']).includes('reads'));
assert.equal(integrityChecks(['read/reader.js', 'read/story/pages/1.webp']).pdf, false);
assert.equal(integrityChecks(['read/reader.js']).publication, true);
assert.equal(scope(['read/advent.js']), 'christmas');
function checkPages(paths, expected, excluded = []) {
  const mode = scope(paths);
  assert.equal(scope([...paths].reverse()), mode);
  const { files } = selection(mode);
  for (const name of expected) assert.ok(files.includes(name + '.spec.mjs'), mode + ' missed ' + name);
  for (const name of excluded) assert.ok(!files.includes(name + '.spec.mjs'), mode + ' included ' + name);
}
checkPages(launch, ['homepage-events', 'keeping-up-art', 'snack-haul-spotlight'], ['arcade', 'reads-advent']);
assert.equal(scope(['apps/example/index.html']), 'none');
assert.equal(scope(['tests/visual/homepage-reflow.spec.mjs']), 'spec-homepage-reflow');
assert.equal(scope(['play/labs/demo/index.html', 'docs/notes.md', 'play/last-bastion/game.js']), 'none');
assert.equal(scope(['snackverse/crew/fox.webp', 'world-cup/index.html']), 'none');
assert.equal(scope(['keeping-up-with-the-joneses/index.html']), 'spec-keeping-up-art');
checkPages(['apps/snackpack-1-abcs-alphabet/index.html'], ['reads-pdf-events'], ['homepage-reflow']);
checkPages(['apps/teeter-racers/assets/maps/dinner.webp'], ['character-board'], ['arcade']);
checkPages(['scripts/build-character-board.mjs', 'data/snackverse.json'], ['character-board'], ['arcade']);
checkPages(['characters/index.html'], ['character-board'], ['reads-advent']);
checkPages(['read/pat-it-pip/index.html'], ['reads-first-sounds', 'reads-pdf-events'], ['reads-advent']);
checkPages(['read/index.html', ...launch], ['reads', 'homepage-events']);
checkPages(['guides/thirteen-tien-len-rules/index.html'], ['site-events', 'guide-stores', 'reads-pdf-events'], ['homepage-events']);
checkPages(['discovery.css'], ['homepage-reflow', 'reads', 'arcade-tile-spacing']);
checkPages(['play/index.html'], ['arcade', 'discovery', 'arcade-tile-spacing'], ['reads-advent', 'arcade-minesweeper-art']);
checkPages(['play/daily/index.html'], ['arcade-daily', 'daily-five'], ['club', 'reads']);
checkPages(['read/events/new-year/index.html'], ['reads-new-year-shorts'], ['arcade']);
for (const input of ['snackverse/index.html', 'snackverse/guide.js', 'snackverse/guide.css', 'data/snackverse.json']) {
  checkPages([input], ['snackverse'], ['arcade', 'reads']);
}
checkPages(['tests/visual/reads.spec.mjs', 'play/thirteen/index.html'], ['reads', 'arcade-thirteen']);
assert.equal(scope(['play/shared-assets/game-ui/sokoban/png/player.webp']), 'game-sokoban');
assert.equal(scope(['tests/visual/__screenshots__/hub-dark-mobile.png']), 'shot-hub');
assert.throws(() => selection('spec-.*'));
assert.throws(() => selection('shot-.*'));
for (const shared of ['theme.js', 'assets/theme.css', 'tests/visual/__screenshots__/hub.png',
  'play/unknown/index.html', 'play/store.js', 'tests/visual/new.spec.mjs', 'package-lock.json']) {
  assert.equal(scope([...launch, 'read/index.html', shared]), 'all');
}

assert.equal(scope(['play/lilyhook-bay/index.html']), 'game-lilyhook-bay');
assert.equal(scope(['play/labs/lilyhook-bay/engine.js']), 'game-lilyhook-bay');
assert.equal(scope(['play/labs/lilyhook-bay/dev/sim.js']), 'none');
assert.ok(selection('game-lilyhook-bay').files.includes('lilyhook-page.spec.mjs'));

const port = id => 'play/brain-games/ports/' + id + '.js';
const husRules = 'tests/arcade/rules/hus.mjs';
assert.equal(scope([port('hus')]), 'ports-hus');
assert.equal(scope([port('hus'), 'README.md', 'docs/changes.md']), 'ports-hus');
assert.equal(scope(['scripts/check-javascript.mjs', 'scripts/check-site.mjs']), 'none');
assert.equal(scope([husRules]), 'ports-hus');
assert.equal(scope([port('hus'), husRules, '']), 'ports-hus');
assert.equal(scope([port('nim'), port('hus')]), 'ports-hus+nim');
assert.equal(scope([port('canasta')]), 'ports-canasta+hand-and-foot');
assert.equal(scope([port('bunco')]), 'ports-bunco+liars-dice+ship-captain-crew');
assert.equal(scope(['play/brain-games/hus/index.html']), 'ports-page+hus');
assert.equal(scope(['tests/table-art/hus.png', 'play/brain-games/table-art/hus.png']), 'ports-page+hus');
for (const shared of [port('kit'), port('unknown'), 'tests/arcade/more-games-rules.mjs', 'tests/arcade/more-games.cjs']) {
  assert.equal(scope([port('hus'), shared]), 'brain', shared);
}
assert.equal(scope([port('hus'), 'scripts/more-games.cjs']), 'brain');
assert.equal(scope([port('hus'), 'theme.js']), 'all');
// Brain Games files no longer pull in every other browser test.
assert.equal(scope([port('hus'), 'scripts/build-game-guides.mjs', 'play/football/index.html']), 'brain,spec-football,spec-football-live');
assert.deepEqual(selection('brain,spec-football').files, ['football.spec.mjs']);
assert.equal(scope(['.github/workflows/site-check.yml', 'docs/notes.md']), 'spec-site-events');
assert.equal(scope(['.github/workflows/cloudflare-production.yml', 'scripts/check-ci-inputs.rb', 'scripts/test-read-publication.mjs']), 'none');
checkPages(['play/together/app.js'], ['tip-line', 'site-events'], ['arcade', 'reads']);
checkPages(['assets/2027-countdown.webp'], ['homepage-events'], ['arcade', 'reads']);

const sample = '<title>Demo</title><main id="game"><script>play()</script><button>Start</button><p>Old words here</p></main>';
assert.ok(copyOnly(sample, sample.replace('Old words here', 'New words').replace('Demo', 'Demo, No Ads')));
assert.ok(copyOnly(sample, sample.replace('</main>', '<p class="free-line" style="margin:0">No ads</p></main>')));
for (const [from, to] of [['play()', 'stop()'], ['id="game"', 'id="other"'], ['<button>', '<button hidden>'],
  ['<p>Old words here</p>', ''], ['</main>', '<div></div></main>'], ['</main>', '<p id="x">Hi</p></main>'], ['</main>', '<script>a()</script></main>']])
  assert.equal(copyOnly(sample, sample.replace(from, to)), false, to);
// Wording that a browser test looks for keeps that page's checks.
const expectedText = '<h1>Teeter Racers</h1>';
assert.equal(copyOnly(expectedText, expectedText.replace('Teeter Racers', 'Another')), false);

const game = 'play/thirteen/index.html';
assert.equal(scope([game]), 'game-thirteen');
assert.equal(scope(['play/typing/index.html']), 'game-typing');
assert.equal(scope(['read/events/christmas/index.html']), 'christmas');
checkPages(['read/animal-architects/pages/1.webp'], ['reads', 'reads-polish'], ['reads-advent']);
checkPages([game, ...launch, 'play/solitaire/board.js'], ['arcade-thirteen', 'klondike-controls', 'homepage-events']);
checkPages(['read/index.html', game, ...launch], ['arcade-thirteen', 'reads', 'homepage-events']);
assert.equal(scope(['play/thirteen/rooms.js', 'play/shared-assets/foo.png']), 'all');
checkPages(['tests/visual/helpers/save.mjs'], ['resume'], ['reads']);
checkPages(['tests/visual/helpers/cold-load.mjs'], ['arcade-webp', 'arcade-weight'], ['resume']);
checkPages(['tests/visual/helpers/board-layout.mjs'], ['board-games', 'puzzle-games'], ['action-games']);
assert.equal(scope(['tests/visual/helpers/paint.mjs']), 'all');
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

const reporting = ['scripts/event-days.mjs', 'scripts/test-event-days.mjs', 'scripts/read-site-events.mjs'];
assert.equal(scope(reporting), 'none');
assert.equal(scope([...reporting, 'play/big-two/index.html']), 'game-big-two');
assert.equal(integrityChecks(reporting).publication, false);

const tile = '<a class="game-tile" href="./big-two/"><h3>Big Two</h3><p>Original</p></a>';
assert.ok(tileCopyOnly(tile, tile.replace('Original', 'Revised')));
for (const after of [tile.replace('big-two','other'), tile.replace('Original','<em>New</em>'), tile+'<p>More</p>'])
  assert.equal(tileCopyOnly(tile, after), false);
assert.ok(selection('game-big-two,hub,shot-hub').tagged.includes('card-win.spec.mjs'));

for (const file of ['play/profile/profile.js','play/account.js','workers/arcade-rooms/src/career.js']) {
  const result = scope([file]);
  assert.ok(integrityChecks([file]).accounts);
  assert.ok(selection(result).files.includes('profile-career.spec.mjs'));
  assert.ok(!selection(result).files.includes('snackverse.spec.mjs'));
  assert.equal(scope([file, 'site.css']), 'all');
}
const cup = selection(scope(['play/football/club.js','play/profile/profile.js']));
assert.equal(cup.slugs.length, 11);
for (const name of ['football','football-live','profile-career','arcade-soccer-fairness'])
  assert.ok(cup.files.includes(name + '.spec.mjs'), name);
assert.equal(scope(['workers/arcade-rooms/test/phase8.test.mjs']), 'none');
assert.ok(integrityChecks(['workers/arcade-rooms/test/phase8.test.mjs']).accounts);

const journey = 'tests/visual/last-bastion-functional.spec.mjs';
const desktop = 'play/last-bastion/desktop/src/host.ts';
assert.deepEqual(bastionChecks([journey, 'read/index.html']), {
  last_bastion: false, desktop_only: false, last_bastion_browser: true, polish: false,
});
assert.equal(bastionChecks([desktop]).last_bastion_browser, false);
assert.equal(bastionChecks([desktop, journey]).desktop_only, true);
assert.equal(bastionChecks(['play/last-bastion/dev/src/sample.test.ts']).last_bastion_browser, false);
assert.deepEqual(bastionChecks([journey, 'play/last-bastion/game-assets/game.js']), {
  last_bastion: true, desktop_only: false, last_bastion_browser: true, polish: true,
});

assert.ok(visualTestsOnly(['tests/visual/arcade-snakes-bounce.spec.mjs', 'tests/visual/helpers/options.mjs']));
assert.ok(!visualTestsOnly([]));
assert.ok(!visualTestsOnly(['tests/visual/arcade.spec.mjs', 'play/sudoku/index.html']));
assert.ok(!visualTestsOnly(['tests/arcade/release.cjs']));
for (const mode of ['game-typing', 'spec-arcade-snakes-bounce', 'hub,shot-hub', 'spec-arcade-math-facts']) {
  assert.ok(arcadeCheckout(mode), mode);
}
for (const mode of ['all', 'reads', 'game-thirteen,site', 'spec-arcade-cards,spec-site-events', 'spec-unknown']) {
  assert.ok(!arcadeCheckout(mode), mode);
}

// GUARD: a small edit must never start the full browser suite again. In January
// 2027 one wording change set off 876 browser tests for no benefit. If this
// fails, narrow the new rule in visual-scope.mjs; do not delete the example.
// Shared code (theme.js, site.css, play/store.js) and the Sunday run keep the
// full suite on purpose. See "How much to check" in scripts/README.md.
const allSpecs = readdirSync('tests/visual').filter(f => f.endsWith('.spec.mjs') && !f.startsWith('last-bastion-')).length;
function staysSmall(name, files, base, head) {
  const mode = scope(files, base, head);
  const hint = `${name} would run too many browser tests (${mode}). See "How much to check" in scripts/README.md.`;
  assert.notEqual(mode, 'all', hint);
  const rest = mode.split(',').filter(part => part !== 'brain' && part !== 'none' && !part.startsWith('ports-'));
  if (rest.length) assert.ok(selection(rest.join(',')).files.length < allSpecs / 2, hint);
}
// Two real pushes: app page wording, and Brain Games pages with their source.
for (const commit of ['9b26d8e94', 'b0a6a843f']) {
  const files = execFileSync('git', ['diff', '--no-renames', '--name-only', commit + '^', commit], { encoding: 'utf8' }).split('\n').filter(Boolean);
  staysSmall('Commit ' + commit, files, commit + '^', commit);
}
for (const files of [
  ['apps/badgify/index.html', 'data/app-about.json', 'scripts/build-app-catalog.mjs', 'scripts/README.md'],
  ['guides/thirteen-tien-len-rules/index.html', 'sitemap.xml', 'llms.txt'],
  ['play/brain-games/hus/index.html', 'play/brain-games/mancala/index.html', 'tests/arcade/index.html'],
  ['play/thirteen/index.html'],
  ['scripts/check-site.mjs', 'scripts/visual-scope.mjs', '.github/workflows/site-check.yml'],
]) staysSmall(files[0], files);
// Only weekly, manual and unknown-base runs may ask for everything directly.
const workflow = execFileSync('git', ['show', 'HEAD:.github/workflows/site-check.yml'], { encoding: 'utf8' });
assert.equal(workflow.match(/visual=["']?all/g)?.length, 1, 'site-check.yml has a new route to the full browser suite');
assert.match(workflow, /visual=\$\(node scripts\/visual-scope\.mjs classify /, 'site-check.yml must pick tests with visual-scope.mjs');
