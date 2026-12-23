// The classifier runs in a sparse checkout. Only pass validated scope names
// to the full checkout, never shell commands or regexes from changed paths.
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';

const site = /^(homepage-events|homepage-reflow|guide-stores|site-events|go-links-beacon|brain-offer|snack-haul-spotlight|discovery|teachers-links|reads-polish|reads-discovery)$/;
const reads = /^(reads.*|character-board|arcade-typing|arcade-math-facts)$/;
// Only individually hosted games. Hubs, shared libraries, new games and
// generated Brain Games releases must continue to run the full suite.
const games = new Set(('2048 asteroid-destroyer backgammon big-two block-puzzle brick-breaker cascade checkers chess chess-puzzles connect-4 crossbar-challenge crossword ' +
  'dribble-rush five-dice flag-frenzy flappy-snacky free-kick-curl freecell goalkeeper-hero golf-solitaire header-hero hearts kakuro keepy-uppy killer-sudoku ' +
  'mahjong math-facts memory-match minesweeper penalty-shootout picross pinball pyramid reversi rummy-500 snackwords snacky-worm snakes-and-ladders ' +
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

export function scope(files, base, head) {
  const selected = new Set();
  for (const path of files) {
    if (!path || /^(privacy\/last-bastion\/|play\/(last-bastion|labs)\/|tests\/visual\/last-bastion-)/.test(path)) continue;
    const game = path.match(/^play\/([a-z0-9-]+)\//)?.[1];
    const spec = path.match(/^tests\/visual\/([a-z0-9-]+)\.spec\.mjs$/)?.[1];
    const change = files.length <= 20 && htmlChange(path, base, head);
    if (change) selected.add(change);
    else if (games.has(game)) selected.add('game-' + game);
    else if (/^read\/events\/christmas\//.test(path)) selected.add('christmas');
    else if (/^read\/[a-z0-9-]+\/(pages\/|[^/]+\.pdf$|social-card\.jpg$)/.test(path) &&
      !/^read\/(activities|events|printables|assets)\//.test(path)) selected.add('book');
    else if (/^(read\/|characters\/|animals\/|for-teachers\/|data\/(character-|read-|web-books|web-originals))/.test(path) || reads.test(spec)) selected.add('reads');
    else if (/^(index\.html$|apps\/|guides\/|go\/|assets\/qrcodes\/|data\/(app-|activity-guides)|scripts\/build-(app-|go-links))/.test(path) || site.test(spec)) selected.add('site');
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

export function selection(mode) {
  const groups = mode.split(',');
  const slugs = groups.filter(g => g.startsWith('game-')).map(g => g.slice(5));
  if (slugs.some(s => !games.has(s)) || groups.some(g =>
    !g.startsWith('game-') && !['site','reads','book','christmas','seo'].includes(g))) throw Error('Unknown visual scope');
  // Narrow only isolated edits to the audited games. For mixed changes, keep
  // the normal union so a guide or another game never inherits a card filter.
  const cards = groups.every(g => g === 'game-thirteen' || g === 'game-solitaire');
  const tagged = [];
  const specs = readdirSync('tests/visual').filter(f => f.endsWith('.spec.mjs') && !f.startsWith('last-bastion-'));
  const files = specs.filter(file => {
    const name = file.slice(0, -9);
    if (groups.includes('reads') && (reads.test(name) || site.test(name))) return true;
    if (groups.includes('site') && site.test(name)) return true;
    if (groups.includes('seo') && /^(site-events|reads-polish)$/.test(name)) return true;
    if (groups.includes('book') && /^(reads.*|character-board|discovery|teachers-links|site-events)$/.test(name)) return true;
    const source = readFileSync('tests/visual/' + file, 'utf8').toLowerCase();
    if (cards) {
      // These suites mention a game in a campaign, a hub or another variant.
      // None of them loads the changed game. Site and full runs still cover them.
      if (/^(discovery|go-links-beacon|reads-pdf-events)$/.test(name)) return false;
      if (source.includes('@game-')) {
        const relevant = slugs.some(slug => source.includes('@game-' + slug)) ||
          name === 'arcade-webp' || (name === 'arcade' && slugs.includes('solitaire'));
        if (relevant) tagged.push(file);
        return relevant;
      }
    }
    if (groups.includes('christmas') &&
        (/christmas|advent/.test(name + source) || /^(reads|reads-events|reads-pdf-events|reads-discovery)$/.test(name))) return true;
    // Include shared sweeps and suites that reference a game in their fixtures,
    // even when the suite name does not mention the game (e.g. resume).
    if (slugs.length && /^(arcade-(header|mobile|layout|daily)|brain-offer)$/.test(name)) return true;
    // Match Klondike separately from Spider and Golf Solitaire.
    const text = cards ? source.replace(/(?:golf|spider)[ _-]solitaire/g, '') : source;
    return slugs.some(slug => (name + ' ' + text).includes(slug));
  });
  if (!files.length) throw Error('No specs selected');
  return { files, slugs, tagged };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2];
  if (mode === 'classify') {
    console.log(scope(readFileSync(0, 'utf8').split(/\r?\n/), process.argv[3], process.argv[4]));
  } else {
    const args = ['test'];
    delete process.env.SP_VISUAL_GAMES;
    delete process.env.SP_CARD_GAMES;
    if (mode !== 'all') {
      const { files, slugs, tagged } = selection(mode);
      // Playwright accepts regexes. Escape every test filename.
      args.push(...files.map(file => 'tests/visual/' + escapeRegex(file) + '$'));
      if (slugs.length) process.env.SP_VISUAL_GAMES = slugs.join(',');
      if (tagged.length) {
        process.env.SP_CARD_GAMES = slugs.join(',');
        // Playwright matches the file, test title and tags together. Keep every
        // test in dedicated game files and the matching cases in shared files.
        const whole = files.filter(f => !tagged.includes(f)).map(escapeRegex);
        args.push('--grep', ['@game-(' + slugs.join('|') + ')(?: |$)', ...whole.map(f => '(?:^|[ /\\\\])' + f + ' ')].join('|'));
      }
    }
    const child = spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', ...args, ...process.argv.slice(3)], { stdio: 'inherit' });
    if (child.error) throw child.error;
    process.exitCode = child.status ?? 1;
  }
}
