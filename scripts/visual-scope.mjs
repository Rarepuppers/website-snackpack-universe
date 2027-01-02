// The classifier runs in a sparse checkout. Only pass validated scope names
// to the full checkout, never shell commands or regexes from changed paths.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { pageChecks } from './page-scope.mjs';
import portGames from './more-games.cjs';
import { pathToFileURL } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';

// Only known profile files are scoped. Unclassified shared code still gets all checks.
const football = 'kickabout crossbar-challenge dribble-rush flag-frenzy free-kick-curl goalkeeper-hero header-hero keepy-uppy penalty-shootout soccer-trivia-sprint target-shooting-arena'.split(' ');
const site = /^(studio|homepage-events|homepage-reflow|guide-stores|site-events|go-links-beacon|brain-offer|snack-haul-spotlight|discovery|teachers-links|reads-polish|reads-discovery)$/;
const reads = /^(reads.*|character-board|arcade-typing|arcade-math-facts)$/;
// Only individually hosted games. Hubs, shared libraries, new games and
// generated Brain Games releases must continue to run the full suite.
export const games = new Set(('word-grid math-cages target-numbers memory-lights dice-lanes tile-rummy word-tiles walls carrom fives-and-threes 2048 asteroid-destroyer backgammon big-two block-puzzle brick-breaker cascade checkers chess chess-puzzles connect-4 crossbar-challenge crossword domino-pairs honeycomb train-tracks word-groups word-squares ' +
  'dribble-rush five-dice flag-frenzy flappy-snacky free-kick-curl freecell goalkeeper-hero golf-solitaire header-hero hearts kakuro keepy-uppy kickabout killer-sudoku ' +
  'lilyhook-bay mahjong math-facts memory-match minesweeper penalty-shootout picross pinball pyramid reversi rummy-500 snackwords snacky-worm snakes-and-ladders ' +
  'soccer-trivia-sprint sokoban solitaire spades spider-solitaire sudoku table-tennis target-shooting-arena thirteen tripeaks typing water-sort word-search').split(' '));

export function metadataOnly(before, after) {
  // Only plain, one-line listing text in the document head. Keep all body,
  // script, CSS, robots, canonical and structured data changes in scope.
  const normalize = html => html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i, head =>
    head.replace(/^([ \t]*<title>)[^<\n]*(<\/title>[ \t]*\r?)$/gmi, '$1$2')
        .replace(/^([ \t]*<meta (?:name|property)="(?:description|(?:twitter|og):(?:title|description))" content=")[^"<\n]*("[ \t]*\/?>[ \t]*\r?)$/gmi, '$1$2'));
  return before !== after && normalize(before) === normalize(after);
}

// A tile description affects search and spacing. Keep links, markup, other
// text and any edits outside the tile on the normal hub path.
export function tileCopyOnly(before, after) {
  const strip = html => html.replace(/(<a class="game-tile" href="[^"]+">(?:(?!<\/a>)[\s\S])*?<h3>[^<]+<\/h3>\s*<p>)[^<\n]+(<\/p>)/g, '$1$2');
  return before !== after && strip(before) === strip(after);
}

// A new cache name still needs a real install and offline reload. Any other
// service worker edit, rollback or unavailable revision keeps full coverage.
export function cacheBumpOnly(before, after) {
  const declaration = /^const CACHE = "snackpack-arcade-v([1-9]\d*)";$/m;
  const previous = before.match(declaration);
  const next = after.match(declaration);
  return Boolean(previous && next && BigInt(next[1]) > BigInt(previous[1]) &&
    before.replace(declaration, next[0]) === after);
}

function cacheBump(base, head) {
  if (!base || (!head && head !== null)) return false;
  try {
    const worker = rev => execFileSync('git', ['show', rev + ':sw.js'], { encoding:'utf8', stdio:['ignore','pipe','ignore'] });
    // Only the local changed command supplies null for the working tree.
    return cacheBumpOnly(worker(base), head === null ? readFileSync('sw.js', 'utf8') : worker(head));
  } catch { return false; }
}

// Wording only: every original tag, script and style stays in order, and the
// only new tags are plain prose. Static checks cover these pages. A page whose
// lost wording is quoted in a browser test keeps its normal browser checks.
const prose = /^<\/?(?:p|small|h2|h3|ul|li|strong|em|br)(?:\s+(?:class|style)="[^"]*")*\s*\/?>$/i;
const listing = /^<meta (?:name|property)="(?:description|apple-itunes-app|(?:twitter|og):(?:title|description))"/i;
function pageParts(html) {
  const tags = [], text = [];
  const source = html.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/gi, '');
  let end = 0;
  for (const match of source.matchAll(/<(script|style)\b[\s\S]*?<\/\1>|<[^>]+>/gi)) {
    text.push(source.slice(end, match.index));
    end = match.index + match[0].length;
    if (listing.test(match[0])) text.push(match[0].match(/content="([^"]*)"/)?.[1] ?? '');
    else tags.push(match[0].replace(/\s+/g, ' '));
  }
  text.push(source.slice(end));
  const clean = text.map(t => t.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replace(/\s+/g, ' ').trim()).filter(Boolean);
  return { tags, text: clean };
}
let quoted;
export function copyOnly(before, after) {
  const old = pageParts(before), next = pageParts(after);
  let at = 0;
  for (const tag of next.tags) {
    if (tag === old.tags[at]) at++;
    else if (!prose.test(tag)) return false;
  }
  if (at !== old.tags.length) return false;
  const now = next.text.join('\n');
  const lost = old.text.filter(t => !now.includes(t)).join('\n');
  if (!lost) return true;
  quoted ??= [...new Set(readdirSync('tests/visual').filter(f => f.endsWith('.spec.mjs')).flatMap(f =>
    [...readFileSync('tests/visual/' + f, 'utf8').matchAll(/(['"`])((?:(?!\1)[^\\\n]){4,})\1/g)].map(m => m[2])))];
  return !quoted.some(words => lost.includes(words) && !now.includes(words));
}

// Hubs and stories have journeys that read their wording, so leave them out.
const copyPage = /^(?:play\/[a-z0-9-]+\/(?:[a-z0-9-]+\/)?|apps\/[a-z0-9-]+\/|guides\/[a-z0-9-]+\/)index\.html$/;

function htmlChange(path, base, head) {
  if (!base || !head || !/^[a-z0-9/-]+\.html$/.test(path)) return false;
  try {
    const html = rev => execFileSync('git', ['show', rev + ':' + path], { encoding:'utf8', stdio:['ignore','pipe','ignore'] });
    const after = html(head);
    const before = html(base);
    if (path === 'play/index.html' && tileCopyOnly(before, after)) return 'tiles';
    if (copyPage.test(path) && copyOnly(before, after)) return 'copy';
    if (metadataOnly(before, after)) return 'seo';
    if (/^read\/[^/]+\/index\.html$/.test(path) && after.includes('story-reader-page')) return 'book';
  } catch { return false; } // New, removed or unavailable files need normal coverage.
}

// Browser harnesses exercise the committed bundle. Editing a journey alone
// needs neither a desktop build nor the game's TypeScript and Vitest suites.
export function bastionChecks(files) {
  const relevant = files.filter(path => /^(play\/last-bastion\/|privacy\/last-bastion\/|playwright\.last-bastion|tests\/visual\/last-bastion|tests\/visual\/helpers\/paint\.mjs$|package(-lock)?\.json$|scripts\/serve-static\.mjs$)/.test(path));
  const runtime = relevant.filter(path => !/^(tests\/visual\/last-bastion|playwright\.last-bastion)/.test(path));
  const browser = relevant.filter(path => !/^play\/last-bastion\/(desktop\/.*|dev\/.*\.test\.ts|.*\.md)$/.test(path));
  return {
    last_bastion: runtime.length > 0,
    desktop_only: runtime.length > 0 && runtime.every(path => path.startsWith('play/last-bastion/desktop/')),
    last_bastion_browser: browser.length > 0,
    polish: browser.some(path => path !== 'tests/visual/last-bastion-functional.spec.mjs'),
  };
}

// Only known arcade journeys can omit book media and app screenshots.
// Typing and Math Facts still read published story HTML. Mixed scopes and
// unknown test families use the complete visual checkout.
export function arcadeCheckout(mode) {
  return mode.split(',').every(part => /^(?:game-[a-z0-9-]+|hub|shot-[a-z0-9-]+|spec-arcade(?:-[a-z0-9-]+)?|spec-[a-z0-9-]+-art)$/.test(part));
}

export function visualTestsOnly(files) {
  return files.length > 0 && files.every(path => /^tests\/visual\/(?:[a-z0-9-]+\.spec\.mjs|helpers\/[a-z0-9-]+\.mjs|__screenshots__\/[^/]+\.png)$/.test(path));
}

// These checks read specific files directly, independently of browser coverage.
// The changes job already runs the selector tests before classifying the diff.
// Selectors are CI code, not inputs to every publication and game validator.
const selector = /^scripts\/(?:page-scope|visual-scope(?:\.test)?)\.mjs$/;
const reporting = /^scripts\/(?:read-site-events|event-days|test-event-days|notify-search-engines)\.mjs$/;
// Existing app routes can share the HTML-only checkout. New, removed and
// renamed routes affect generated lists and must retain full coverage.
export function appPageEdits(files, base, head) {
  if (!base || !head || !files.length ||
      !files.every(file => /^(apps|privacy|support)\/(?:[a-z0-9-]+\/)+index\.html$/.test(file))) return false;
  return spawnSync('git', ['diff', '--quiet', '--no-renames', '--diff-filter=m', base, head, '--']).status === 0;
}

export function integrityChecks(files) {
  const selectorChanged = files.some(path => selector.test(path));
  files = files.filter(path => !selector.test(path) && !reporting.test(path));
  const touches = pattern => files.some(file => pattern.test(file));
  const shared = touches(/^(?:package(?:-lock)?\.json|\.github\/workflows\/site-check\.yml)$/);
  // Arcade helpers do not generate books. Match reading tools on word
  // boundaries so e.g. build-breadcrumbs does not match "read".
  const readingTool = /^scripts\/(?:lib\/(?!arcade-count\.mjs$|play-surface\.mjs$)|(?:.*[-/])?(?:read|christmas|alphabet|printable|decodable))/;
  return {
    accounts: shared || touches(/^(?:workers\/(arcade-rooms|game-night)\/|play\/(?:record-summary\.js|account\.js|profile\/|library-data\.js|together\/)|scripts\/check-records)/),
    arcade: shared || touches(/^(?:play\/|sw\.js$|sitemap\.xml$|data\/arcade-|scripts\/(?:lib\/|check-(?:new-game|game-faq)|build-arcade-schema))/),
    contrast: shared || touches(/^(?:site\.css|play\/play\.css|scripts\/check-contrast\.mjs)$/),
    characters: shared || touches(/^(?:animals\/|characters\/|read\/|data\/|assets\/|apps\/|index\.html$|scripts\/)/),
    javascript: shared || selectorChanged || touches(/^(?:sw\.js|(?:read|play|scripts)\/[^/]+\.m?js|play\/last-bastion\/game-assets\/[^/]+\.js)$/),
    tripeaks: shared || touches(/^(?:play\/tripeaks\/|scripts\/(?:verify-tripeaks-deals|tripeaks-solver)\.js$)/),
    thirteen: shared || touches(/^(?:play\/thirteen\/(?:index\.html|training\.js)|scripts\/check-thirteen-(?:practice|difficulty)\.mjs)$/),
    // PDF text depends on story HTML and publication evidence. Collection
    // verification also reads the PDFs, collection metadata and its library.
    pdf: shared || touches(/^(?:read\/[^/]+\/index\.html$|.*\.pdf$|data\/read-(?:publication-evidence|collections)\.json$|scripts\/(?:lib\/read-collections\.mjs|.*(?:pdf|printable|read-collection)))/),
    publication: shared || touches(readingTool) || touches(/^(?:read\/|assets\/(?!keeping-up\/|atlas\/|qrcodes\/|snack-haul-spotlight\.css$|world-cup-)|data\/(?:read-|web-|decodable-|monthly-|colouring-|christmas-|character-)|.*\.pdf$)/),
  };
}

// Website-only Brain Games have their own Node rules and Chromium journeys.
// Use the focused path only for isolated game files. Shared or mixed changes
// keep the existing full release checks, including generated pages.
const portIds = new Set(portGames.map(g => g.id));
const portsDir = 'play/brain-games/ports/';
function portScope(files) {
  const ids = new Set();
  let generated = false;
  for (const file of files) {
    if (!file) continue;
    const page = file.match(/^play\/brain-games\/([a-z0-9-]+)\/index\.html$/);
    const art = file.match(/^(?:play\/brain-games|tests)\/table-art\/([a-z0-9-]+)\.png$/);
    if (page || art) generated = true;
    const match = page ?? art ??
      file.match(/^play\/brain-games\/ports\/([a-z0-9-]+)\.js$/) ??
      file.match(/^tests\/arcade\/rules\/([a-z0-9-]+)\.mjs$/);
    if (!match || (!art && !existsSync(file))) return;
    ids.add(match[1]);
  }
  if (!ids.size) return;
  if ([...ids].some(id => !portIds.has(id))) return;
  // Follow imports in reverse, including transitive consumers. If a shared
  // helper imports a game, fall back to the full suite.
  const sources = readdirSync(portsDir).filter(f => f.endsWith('.js'))
    .map(f => [f.slice(0, -3), readFileSync(portsDir + f, 'utf8')]);
  for (const id of ids) {
    for (const [other, source] of sources) {
      if (!source.includes('/' + id + '.js')) continue;
      if (!portIds.has(other)) return;
      ids.add(other);
    }
  }
  return (generated ? 'ports-page+' : 'ports-') + [...ids].sort().join('+');
}

function runPorts(mode, options) {
  const ids = mode.slice('ports-'.length).split('+');
  const generated = ids[0] === 'page';
  if (generated) ids.shift();
  if (!ids.length || ids.some(id => !portIds.has(id))) throw Error('Unknown Brain Game');
  if (options.includes('--list')) {
    console.log('Rules and browser checks for', ids.join(', '));
    return;
  }
  // One rules process per game keeps game-specific clock settings isolated.
  const build = generated ? [['scripts/build-brain-arcade.cjs', '--check']] : [];
  runTasks([...build, ['tests/arcade/more-games-rules.mjs', ...ids],
    ['tests/arcade/more-games.cjs', ...ids]]);
}

function runTasks(tasks) {
  for (const args of tasks) {
    const child = spawnSync(process.execPath, args, { stdio: 'inherit' });
    if (child.error) throw child.error;
    if (child.status !== 0) process.exit(child.status ?? 1);
  }
}

export function scope(files, base, head) {
  // A release note alongside a port must not expand a single game into the
  // complete browser suite. These checks have their own integrity steps.
  files = files.filter(path => path && !selector.test(path) && !reporting.test(path) && !/^(?:docs\/.*|.*\.md|scripts\/check-(?:game-faq|javascript|site)\.mjs)$/.test(path));
  const ports = portScope(files);
  if (ports) return ports;
  // The standalone Brain Games release suite exercises these bundles. None
  // of the general Playwright specs open a page inside this subtree.
  if (files.some(Boolean) && files.every(path => !path || /^(play\/brain-games\/|tests\/arcade\/)/.test(path))) return 'brain';
  const selected = new Set();
  for (const path of files) {
    if (path === 'sw.js' && cacheBump(base, head)) {
      selected.add('spec-arcade-faq');
      continue;
    }
    if (path.startsWith('play/labs/whos-hiding/')) {
      selected.add('spec-whos-hiding');
      continue;
    }
    // The live fishing page embeds this lab. Its dev tooling stays separate.
    if (/^play\/labs\/lilyhook-bay\/(?!dev\/)/.test(path)) {
      selected.add('game-lilyhook-bay');
      continue;
    }
    // The quick Brain Games job rebuilds these pages and plays each game.
    if (/^(?:play\/brain-games\/|tests\/(?:arcade|table-art)\/|scripts\/(?:brain-ports|classic-pages|build-brain-arcade|more-games|classic-games)\.cjs$)/.test(path)) {
      selected.add('brain');
      continue;
    }
    // Generated pages are in the same change and select their own checks.
    if (/^scripts\/build-(?:game-guides|daily-five|breadcrumbs|play-library|studio)\.mjs$/.test(path)) continue;
    // One journey proves the browser job still starts. Weekly runs cover the rest.
    if (path === '.github/workflows/site-check.yml') {
      selected.add('spec-site-events');
      continue;
    }
    // Checking tools and other workflows never reach a page.
    if (/^(?:scripts\/(?:check|test)-[a-z0-9-]+\.(?:mjs|js|py|rb)|\.github\/workflows\/[a-z0-9-]+\.yml)$/.test(path)) continue;
    const wording = copyPage.test(path) && htmlChange(path, base, head);
    if (wording === 'copy') continue;
    if (!path || /^(privacy\/last-bastion\/|play\/(last-bastion|labs)\/|tests\/visual\/last-bastion-)/.test(path)) continue;
    // No general browser journey visits these standalone pages. The privacy
    // hub has a real opt-out journey, and arcade privacy accompanies analytics.
    if (/^(?:support\/.+\.html|privacy\/(?!arcade\/)[a-z0-9-]+\/(?:data-deletion\/)?index\.html)$/.test(path)) continue;
    if (/^(?:about\/|games\/3d\/|making-of\/|scripts\/build-studio\.mjs$)/.test(path)) {
      selected.add('spec-studio');
      continue;
    }
    if (path === 'discovery.css') {
      for (const home of ['index.html', 'play/index.html', 'read/index.html']) {
        for (const name of pageChecks(home)) selected.add('spec-' + name);
      }
      selected.add('shot-hub');
      continue;
    }
    if (/^(?:play\/profile\/|tests\/visual\/profile-career\.spec\.mjs$|workers\/arcade-rooms\/src\/(?:career|accounts|catalog|anytime|circles)\.js$)/.test(path)) {
      selected.add('spec-profile-career');
      continue;
    }
    if (/^workers\/arcade-rooms\/test\/.*\.test\.mjs$/.test(path)) continue;
    if (path === 'play/account.js' || path === 'play/record-summary.js') {
      for (const name of ['profile-career','arcade-funnel','site-events','arcade-record','football']) selected.add('spec-' + name);
      continue;
    }
    if (path === 'play/football/club.js' || path === 'play/kickabout/game.js' || path === 'play/kickabout/index.html' || path === 'play/football/index.html') {
      if (path === 'play/football/club.js') for (const slug of football) selected.add('game-' + slug);
      selected.add('spec-football');
      selected.add('spec-football-live');
      continue;
    }
    const game = path.match(/^play\/([a-z0-9-]+)\//)?.[1];
    const art = path.match(/^play\/shared-assets\/game-ui\/([a-z0-9-]+)\//)?.[1];
    if (games.has(art)) {
      selected.add('game-' + art);
      continue;
    }
    const snapshot = path.match(/^tests\/visual\/__screenshots__\/([a-z0-9-]+)-(cream|dark|light)-(desktop|mobile)\.png$/);
    if (snapshot && ['hub','stats','2048','sudoku','solitaire','water-sort'].includes(snapshot[1])) {
      selected.add('shot-' + snapshot[1]);
      continue;
    }
    if (/^play\/(index\.html$|hub\.js$|tiles\/|social\/)/.test(path)) {
      selected.add('hub');
      selected.add('shot-hub');
    }
    if (path === 'play/index.html' && htmlChange(path, base, head) === 'tiles') {
      selected.add('spec-arcade-tile-spacing');
      continue;
    }
    if (path.startsWith('play/stats/')) selected.add('shot-stats');
    const checks = pageChecks(path);
    if (checks) {
      for (const name of checks) selected.add('spec-' + name);
      continue;
    }
    const change = files.length <= 400 && htmlChange(path, base, head);
    if (change) selected.add(change);
    else if (games.has(game)) selected.add('game-' + game);
    else if (path === 'read/advent.js') selected.add('christmas');
    else if (/^read\/events\/christmas\//.test(path)) selected.add('christmas');
    else if (/^read\/[a-z0-9-]+\/(pages\/|[^/]+\.pdf$|social-card\.jpg$)/.test(path) &&
      !/^read\/(activities|events|printables|assets)\//.test(path)) selected.add('book');
    else if (/^(read\/|characters\/|animals\/|for-teachers\/|data\/(character-|read-|web-books|web-originals))/.test(path)) selected.add('reads');
    else if (/^(index\.html$|privacy\/(?:arcade\/)?index\.html$|apps\/|guides\/|go\/|assets\/qrcodes\/|data\/(app-|activity-guides)|scripts\/build-(app-|go-links))/.test(path)) selected.add('site');
    else if (/^(sitemap\.xml|llms\.txt|robots\.txt)$/.test(path)) continue;
    else return 'all';
  }
  if (selected.has('reads')) for (const name of ['site','book','christmas','seo']) selected.delete(name);
  if (selected.has('site')) selected.delete('seo');
  return [...selected].sort().join(',') || 'none';
}

function escapeRegex(text) {
  return text.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
}

const owners = {
  'arcade-backgammon': 'backgammon',
  'arcade-golf-art': 'golf-solitaire',
  'arcade-spider-art': 'spider-solitaire',
  'arcade-killer-sudoku': 'killer-sudoku',
  'arcade-rummy': 'rummy-500',
  'arcade-thirteen': 'thirteen',
  'thirteen-practice': 'thirteen',
};

export function selection(mode) {
  // The Brain Games suite runs in its own job.
  const groups = mode.split(',').filter(group => group !== 'brain');
  const slugs = groups.filter(g => g.startsWith('game-')).map(g => g.slice(5));
  const specs = readdirSync('tests/visual').filter(f => f.endsWith('.spec.mjs') && !f.startsWith('last-bastion-'));
  const shots = groups.filter(g => g.startsWith('shot-')).map(g => g.slice(5));
  if (shots.some(s => !['hub','stats','2048','sudoku','solitaire','water-sort'].includes(s))) throw Error('Unknown visual scope');
  const exact = groups.filter(g => g.startsWith('spec-')).map(g => g.slice(5) + '.spec.mjs');
  if (exact.some(file => !specs.includes(file))) throw Error('Unknown visual scope');
  if (slugs.some(s => !games.has(s)) || groups.some(g =>
    !g.startsWith('game-') && !g.startsWith('spec-') && !g.startsWith('shot-') && !['hub','site','reads','book','christmas','seo'].includes(g))) throw Error('Unknown visual scope');
  // Exact page files run whole alongside tagged game cases.
  const focused = slugs.length > 0 && groups.length === slugs.length + exact.length + shots.length + Number(groups.includes('hub'));
  const tagged = [];
  const files = specs.filter(file => {
    if (exact.includes(file)) return true;
    if (shots.length && file === 'arcade.spec.mjs') {
      tagged.push(file);
      return true;
    }
    const name = file.slice(0, -9);
    if (groups.includes('reads') && (reads.test(name) || site.test(name))) return true;
    if (groups.includes('site') && site.test(name)) return true;
    if (groups.includes('seo') && /^(site-events|reads-polish)$/.test(name)) return true;
    if (groups.includes('book') && /^(reads.*|character-board|discovery|teachers-links|site-events)$/.test(name)) return true;
    const source = readFileSync('tests/visual/' + file, 'utf8').toLowerCase();
    if (focused) {
      // Dedicated suites sometimes mention other games in examples or fixtures.
      if (/^(discovery|reads-pdf-events)$/.test(name)) return false;
      const owner = owners[name];
      if (name === 'arcade-verified-rotation') return slugs.some(g => ['golf-solitaire','minesweeper'].includes(g));
      if (owner) return slugs.includes(owner);
      if (source.includes('@game-') || source.includes('gametags(')) {
        // Literal tags and parameterized tests (slug lists in the same file).
        const relevant = source.includes('@game-all') || name === 'arcade-daily' ||
          slugs.some(slug => new RegExp('(?:@game-|[^a-z0-9-])' + slug + '(?![a-z0-9-])').test(source));
        if (relevant) tagged.push(file);
        return relevant;
      }
    }
    if (groups.includes('christmas') &&
        (/christmas|advent/.test(name + source) || /^(reads|reads-events|reads-pdf-events|reads-discovery)$/.test(name))) return true;
    // Include shared sweeps and suites that reference a game in their fixtures,
    // even when the suite name does not mention the game (e.g. resume).
    if (slugs.length && /^(arcade-(mobile|layout|daily)|brain-offer|tip-line)$/.test(name)) return true;
    return slugs.some(slug => (name + ' ' + source).includes(slug));
  });
  if (!files.length) throw Error('No specs selected');
  const whole = files.filter(f => !tagged.includes(f)).map(escapeRegex);
  const grep = tagged.length ? [
    ...(slugs.length ? ['@game-(all|' + slugs.join('|') + ')(?: |$)'] : []),
    ...(shots.length ? ['arcade\\.spec\\.mjs .*@game-(' + shots.join('|') + ')(?: |$)'] : []),
    ...whole.map(f => '(?:^|[ /\\\\])' + f + ' ')
  ].join('|') : undefined;
  return { files, slugs, tagged, grep };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2];
  if (mode === 'integrity') {
    const files = readFileSync(0, 'utf8').split(/\r?\n/);
    console.log('pages_only=' + appPageEdits(files.filter(Boolean), process.argv[3], process.argv[4]));
    console.log('visual_tests_only=' + visualTestsOnly(files.filter(Boolean)));
    for (const [name, run] of Object.entries({ ...integrityChecks(files), ...bastionChecks(files) })) console.log(name + '=' + run);
  } else if (mode === 'arcade-checkout') {
    console.log('arcade_only=' + arcadeCheckout(process.argv[3]));
  } else if (mode === 'classify') {
    console.log(scope(readFileSync(0, 'utf8').split(/\r?\n/), process.argv[3], process.argv[4]));
  } else {
    let target = mode;
    if (mode === 'changed') {
      const paths = (...args) => execFileSync('git', args, { encoding: 'utf8' }).split('\0').filter(Boolean);
      target = scope([...paths('diff', '--name-only', '--no-renames', '-z', 'HEAD'),
        ...paths('ls-files', '--others', '--exclude-standard', '-z')], 'HEAD', null);
      console.log('Browser scope:', target);
      if (target === 'none') process.exit(0);
    }
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync('.playwright-browsers')) {
      process.env.PLAYWRIGHT_BROWSERS_PATH = '.playwright-browsers';
    }
    if (target.startsWith('ports-')) {
      runPorts(target, process.argv.slice(3));
      process.exit(0);
    }
    if (target.split(',').includes('brain')) {
      const tasks = [['scripts/build-brain-arcade.cjs', '--check'],
        ...['release.cjs', 'unified.cjs', 'ports.cjs', 'expansion.cjs', 'classic-pages.cjs',
          'president.cjs', 'more-games-rules.mjs', 'more-games.cjs'].map(file => ['tests/arcade/' + file])];
      if (process.argv.includes('--list')) console.log(tasks.map(args => args.join(' ')).join('\n'));
      else runTasks(tasks);
      if (target === 'brain') process.exit(0);
    }
    // The hub has its own generated tile check and end-to-end search journey.
    const groups = target.split(',');
    if (groups.includes('hub') && !groups.includes('brain') && process.env.SP_SEPARATE_BRAIN_JOB !== 'true') {
      if (process.argv.includes('--list')) console.log('Also checking generated tiles and the unified arcade hub');
      else runTasks([['scripts/build-brain-arcade.cjs', '--check'], ['tests/arcade/unified.cjs']]);
    }
    const args = ['test'];
    delete process.env.SP_VISUAL_GAMES;
    delete process.env.SP_FOCUSED_GAMES;
    if (target !== 'all') {
      const { files, slugs, grep } = selection(target);
      // Playwright accepts regexes. Escape every test filename.
      args.push(...files.map(file => 'tests/visual/' + escapeRegex(file) + '$'));
      if (slugs.length) process.env.SP_VISUAL_GAMES = slugs.join(',');
      if (grep) {
        if (slugs.length) process.env.SP_FOCUSED_GAMES = slugs.join(',');
        args.push('--grep', grep);
      }
    }
    const child = spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', ...args, ...process.argv.slice(3)], { stdio: 'inherit' });
    if (child.error) throw child.error;
    process.exitCode = child.status ?? 1;
  }
}
