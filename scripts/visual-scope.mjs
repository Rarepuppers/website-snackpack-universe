// The classifier runs in a sparse checkout. Only pass validated scope names
// to the full checkout, never shell commands or regexes from changed paths.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import portGames from './more-games.cjs';
import { pathToFileURL } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';

const site = /^(homepage-events|homepage-reflow|guide-stores|site-events|go-links-beacon|brain-offer|snack-haul-spotlight|discovery|teachers-links|reads-polish|reads-discovery)$/;
const reads = /^(reads.*|character-board|arcade-typing|arcade-math-facts)$/;
// Only individually hosted games. Hubs, shared libraries, new games and
// generated Brain Games releases must continue to run the full suite.
export const games = new Set(('2048 asteroid-destroyer backgammon big-two block-puzzle brick-breaker cascade checkers chess chess-puzzles connect-4 crossbar-challenge crossword ' +
  'dribble-rush five-dice flag-frenzy flappy-snacky free-kick-curl freecell goalkeeper-hero golf-solitaire header-hero hearts kakuro keepy-uppy killer-sudoku ' +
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

function htmlChange(path, base, head) {
  if (!base || !head || !/^[a-z0-9/-]+\.html$/.test(path)) return false;
  try {
    const html = rev => execFileSync('git', ['show', rev + ':' + path], { encoding:'utf8', stdio:['ignore','pipe','ignore'] });
    const after = html(head);
    if (metadataOnly(html(base), after)) return 'seo';
    if (/^read\/[^/]+\/index\.html$/.test(path) && after.includes('story-reader-page')) return 'book';
  } catch { return false; } // New, removed or unavailable files need normal coverage.
}

// These checks read specific files directly, independently of browser coverage.
// Keep shared tooling and workflow changes conservative.
export function integrityChecks(files) {
  const touches = pattern => files.some(file => pattern.test(file));
  const shared = touches(/^(?:package(?:-lock)?\.json|\.github\/workflows\/site-check\.yml|scripts\/visual-scope(?:\.test)?\.mjs)$/);
  return {
    javascript: shared || touches(/^(?:sw\.js|(?:read|play|scripts)\/[^/]+\.m?js|play\/last-bastion\/game-assets\/[^/]+\.js)$/),
    tripeaks: shared || touches(/^(?:play\/tripeaks\/|scripts\/(?:verify-tripeaks-deals|tripeaks-solver)\.js$)/),
    thirteen: shared || touches(/^(?:play\/thirteen\/(?:index\.html|training\.js)|scripts\/check-thirteen-(?:practice|difficulty)\.mjs)$/),
    publication: shared || touches(/^(?:read\/|assets\/|data\/(?!app-catalog\.json$|snackverse\.json$)|scripts\/|.*\.pdf$)/),
  };
}

// Website-only Brain Games have their own Node rules and Chromium journeys.
// Use the focused path only for isolated game files. Shared or mixed changes
// keep the existing full release checks, including generated pages.
const portIds = new Set(portGames.map(g => g.id));
const portsDir = 'play/brain-games/ports/';
function portScope(files) {
  const ids = new Set();
  for (const file of files) {
    if (!file) continue;
    const match = file.match(/^play\/brain-games\/ports\/([a-z0-9-]+)\.js$/) ??
      file.match(/^tests\/arcade\/rules\/([a-z0-9-]+)\.mjs$/);
    if (!match || !existsSync(file)) return;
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
  return 'ports-' + [...ids].sort().join('+');
}

function runPorts(mode, options) {
  const ids = mode.slice('ports-'.length).split('+');
  if (ids.some(id => !portIds.has(id))) throw Error('Unknown Brain Game');
  if (options.includes('--list')) {
    console.log('Rules and browser checks for', ids.join(', '));
    return;
  }
  if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync('.playwright-browsers')) {
    process.env.PLAYWRIGHT_BROWSERS_PATH = '.playwright-browsers';
  }
  // One rules process per game keeps game-specific clock settings isolated.
  for (const args of [...ids.map(id => ['tests/arcade/more-games-rules.mjs', id]),
    ['tests/arcade/more-games.cjs', ...ids]]) {
    const child = spawnSync(process.execPath, args, { stdio: 'inherit' });
    if (child.error) throw child.error;
    if (child.status !== 0) process.exit(child.status ?? 1);
  }
}

export function scope(files, base, head) {
  const ports = portScope(files);
  if (ports) return ports;
  const selected = new Set();
  for (const path of files) {
    // The live fishing page embeds this lab. Its dev tooling stays separate.
    if (/^play\/labs\/lilyhook-bay\/(?!dev\/)/.test(path)) {
      selected.add('game-lilyhook-bay');
      continue;
    }
    if (!path || /^(privacy\/last-bastion\/|play\/(last-bastion|labs)\/|tests\/visual\/last-bastion-)/.test(path)) continue;
    // No general browser journey visits these standalone pages. The privacy
    // hub has a real opt-out journey, and arcade privacy accompanies analytics.
    if (/^(?:support\/.+\.html|snackverse\/index\.html|data\/snackverse\.json|privacy\/(?!arcade\/)[a-z0-9-]+\/(?:data-deletion\/)?index\.html)$/.test(path)) continue;
    const game = path.match(/^play\/([a-z0-9-]+)\//)?.[1];
    const spec = path.match(/^tests\/visual\/([a-z0-9-]+)\.spec\.mjs$/)?.[1];
    const change = files.length <= 20 && htmlChange(path, base, head);
    if (change) selected.add(change);
    else if (games.has(game)) selected.add('game-' + game);
    else if (/^read\/events\/christmas\//.test(path)) selected.add('christmas');
    else if (/^read\/[a-z0-9-]+\/(pages\/|[^/]+\.pdf$|social-card\.jpg$)/.test(path) &&
      !/^read\/(activities|events|printables|assets)\//.test(path)) selected.add('book');
    else if (/^(read\/|characters\/|animals\/|for-teachers\/|data\/(character-|read-|web-books|web-originals))/.test(path) || reads.test(spec)) selected.add('reads');
    else if (/^(index\.html$|privacy\/(?:arcade\/)?index\.html$|apps\/|guides\/|go\/|assets\/qrcodes\/|data\/(app-|activity-guides)|scripts\/build-(app-|go-links))/.test(path) || site.test(spec)) selected.add('site');
    else if (/^(sitemap\.xml|llms\.txt|robots\.txt|docs\/.*|.*\.md|scripts\/check-game-faq\.mjs)$/.test(path)) continue;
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
  const groups = mode.split(',');
  const slugs = groups.filter(g => g.startsWith('game-')).map(g => g.slice(5));
  if (slugs.some(s => !games.has(s)) || groups.some(g =>
    !g.startsWith('game-') && !['site','reads','book','christmas','seo'].includes(g))) throw Error('Unknown visual scope');
  // Site, reading and SEO changes still need their complete suites.
  const focused = groups.length === slugs.length;
  const tagged = [];
  const specs = readdirSync('tests/visual').filter(f => f.endsWith('.spec.mjs') && !f.startsWith('last-bastion-'));
  const files = specs.filter(file => {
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
      if (source.includes('@game-')) {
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
    '@game-(all|' + slugs.join('|') + ')(?: |$)',
    ...whole.map(f => '(?:^|[ /\\\\])' + f + ' ')
  ].join('|') : undefined;
  return { files, slugs, tagged, grep };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2];
  if (mode === 'integrity') {
    const files = readFileSync(0, 'utf8').split(/\r?\n/);
    for (const [name, run] of Object.entries(integrityChecks(files))) console.log(name + '=' + run);
  } else if (mode === 'classify') {
    console.log(scope(readFileSync(0, 'utf8').split(/\r?\n/), process.argv[3], process.argv[4]));
  } else {
    let target = mode;
    if (mode === 'changed') {
      const paths = (...args) => execFileSync('git', args, { encoding: 'utf8' }).split('\0').filter(Boolean);
      target = scope([...paths('diff', '--name-only', '--no-renames', '-z', 'HEAD'),
        ...paths('ls-files', '--others', '--exclude-standard', '-z')]);
      console.log('Browser scope:', target);
      if (target === 'none') process.exit(0);
    }
    if (target.startsWith('ports-')) {
      runPorts(target, process.argv.slice(3));
      process.exit(0);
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
        process.env.SP_FOCUSED_GAMES = slugs.join(',');
        args.push('--grep', grep);
      }
    }
    const child = spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', ...args, ...process.argv.slice(3)], { stdio: 'inherit' });
    if (child.error) throw child.error;
    process.exitCode = child.status ?? 1;
  }
}
