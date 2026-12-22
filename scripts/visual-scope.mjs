// Shared by the change detector and Playwright runner. Never treat a changed
// filename as a regular expression or shell command.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const site = 'homepage-events|homepage-reflow|guide-stores|site-events|go-links-beacon|brain-offer|snack-haul-spotlight|discovery|teachers-links|reads-polish|reads-discovery';
const books = 'reads[^/]*|character-board|arcade-typing|arcade-math-facts';
const filters = {
  site: 'tests/visual/(' + site + ')\\.spec\\.mjs$',
  reads: 'tests/visual/(' + site + '|' + books + ')\\.spec\\.mjs$',
};

export function scope(files) {
  let result = 'none';
  for (const path of files) {
    // Dedicated workflows handle these products.
    if (/^(play\/(last-bastion|labs)\/|tests\/visual\/last-bastion)/.test(path)) continue;
    if (/^(read\/|characters\/|animals\/|for-teachers\/|data\/(character-|read-|web-books|web-originals)|tests\/visual\/(reads[^/]*|character-board)\.spec\.mjs$)/.test(path)) {
      result = 'reads';
    } else if (/^(index\.html$|apps\/|guides\/|go\/|assets\/qrcodes\/|data\/(app-|activity-guides)|scripts\/build-(app-|go-links))/.test(path) ||
               new RegExp('^' + filters.site).test(path)) {
      if (result === 'none') result = 'site';
    } else if (/^(play\/|assets\/|tests\/|[^/]+\.(css|js|mjs)$|package(-lock)?\.json$|scripts\/(serve-static|visual-scope)\.mjs$|\.github\/workflows\/site-check\.yml$)/.test(path)) {
      return 'all';
    }
  }
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2];
  if (mode === 'classify') {
    console.log(scope(readFileSync(0, 'utf8').trim().split('\n')));
  } else {
    if (mode !== 'all' && !Object.hasOwn(filters, mode)) throw Error('Unknown visual scope');
    const args = ['test', ...(mode === 'all' ? [] : [filters[mode]]), ...process.argv.slice(3)];
    const child = spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', ...args], { stdio: 'inherit' });
    if (child.error) throw child.error;
    process.exitCode = child.status ?? 1;
  }
}
