import { readFileSync, readdirSync } from 'node:fs';

// The CI classifier checks out only spec sources, not screenshots or site assets.
// Return undefined for unknown/shared inputs so the caller keeps broad coverage.
// An empty list means the page has static checks but no matching browser journey.
let sources;
function matching(predicate) {
  sources ??= readdirSync('tests/visual')
    .filter(file => /^[a-z0-9-]+\.spec\.mjs$/.test(file) && !file.startsWith('last-bastion-'))
    .map(file => [file.slice(0, -9), readFileSync('tests/visual/' + file, 'utf8')]);
  return sources.filter(([name, source]) => predicate(source, name)).map(([name]) => name);
}

export function pageChecks(path) {
  const helper = path.match(/^tests\/visual\/helpers\/(board-layout|cold-load|header|options|save|game-pages)\.mjs$/);
  if (helper) {
    const consumers = matching(source => source.includes('./helpers/' + helper[1] + '.mjs'));
    return consumers.length ? consumers : undefined;
  }
  const spec = path.match(/^tests\/visual\/([a-z0-9-]+)\.spec\.mjs$/);
  if (spec) {
    const found = matching((_, name) => name === spec[1]);
    return found.length ? found : undefined;
  }
  // Generators are checked against committed output by the integrity job.
  if (/^scripts\/build-character(?:s|-board|-appearances|-media)\.(mjs|py)$/.test(path))
    return ['character-board', 'reads-discovery'];
  if (/^scripts\/build-(?:read-collections|read-collection-pdfs|monthly-printables|classroom-printables)\./.test(path))
    return ['reads', 'reads-library', 'reads-monthly-printables', 'reads-printable-editor'];
  if (/^scripts\/build-(?:read-|christmas-|reading-practice)/.test(path))
    return matching((_, name) => name.startsWith('reads') || name === 'character-board');
  if (/^scripts\/(?:check-(?:site|contrast|website-delivery|game-faq|new-game|javascript|thirteen-practice|thirteen-difficulty|read-.*|christmas-publication)|build-(?:sitemap|world-cup|rarepuppers|arcade-schema)|verify-tripeaks-deals|tripeaks-solver)\.(?:js|mjs|py)$/.test(path)) return [];
  if (/^(index\.html|home-discovery\.js)$/.test(path))
    return matching((source, name) => /(?:goto|navigate)\(['"`]\/(?:['"`?#])/.test(source) ||
      /^(homepage-.*|discovery|character-board|keeping-up-art|reads-discovery|reads-polish|snack-haul-spotlight|site-events)$/.test(name));
  if (/^(apps\/index\.html|data\/app-.*\.json|scripts\/build-app-catalog\.mjs)$/.test(path))
    return ['app-directory', 'homepage-events', 'snack-haul-spotlight', 'go-links-beacon'];
  const product = path.match(/^apps\/([a-z0-9-]+)\/(?:index\.html|assets\/.*)$/);
  if (product) {
    const checks = matching(source => source.includes('/apps/' + product[1] + '/'));
    if (/^apps\/(teeter-racers\/assets\/maps\/|tabletop-hole\/assets\/bakery-hills-map)/.test(path)) checks.push('character-board');
    return checks;
  }
  // Site pictures: the homepage shows most of them, plus any test that names one.
  if (path === 'manifest.webmanifest') return ['homepage-events', 'arcade-faq'];
  const picture = path.match(/^assets\/([^/]+\.(?:webp|png|jpe?g|svg))$/);
  if (picture) return [...new Set(['homepage-events', ...matching(source => source.includes(picture[1]))])];
  if (path.startsWith('play/together/')) return matching(source => source.includes('/play/together'));
  if (path.startsWith('assets/story-covers/')) return ['reads', 'reads-discovery', 'character-board'];
  const guide = path.match(/^guides\/([a-z0-9-]+)\//);
  if (guide) return matching(source => source.includes('/guides/' + guide[1] + '/'));
  if (/^(guides\/|data\/activity-guides\.json)/.test(path))
    return ['guide-stores', 'reads-polish', 'site-events', 'reads-pdf-events'];
  if (path.startsWith('go/home/')) return ['homepage-events', 'snack-haul-spotlight'];
  if (path.startsWith('go/app-index/')) return ['snack-haul-spotlight'];
  if (path.startsWith('go/read/')) return ['reads-discovery', 'site-events'];
  if (path.startsWith('go/arcade/')) return ['go-links-beacon', 'brain-offer'];
  if (/^(go\/|scripts\/build-go-links\.mjs)/.test(path))
    return ['go-links-beacon', 'brain-offer', 'homepage-events', 'snack-haul-spotlight', 'reads-discovery'];
  if (path === 'privacy/index.html') return ['discovery'];
  if (path === 'privacy/arcade/index.html') return ['site-events'];
  if (/^(keeping-up-with-the-joneses|assets\/keeping-up)\//.test(path)) return ['keeping-up-art'];
  if (/^(atlas-quest|assets\/atlas)\//.test(path)) return ['site-events'];
  if (/^(characters\/|animals\/|data\/character-)/.test(path))
    return ['character-board', 'reads-pdf-events', 'reads-discovery'];
  if (path.startsWith('for-teachers/')) return ['teachers-links', 'reads-library', 'reads-discovery'];
  if (/^(read\/(printables|colouring)\/|data\/(monthly-printables|colouring-activities)\.json)/.test(path))
    return matching(source => /printables|colouring/.test(source));
  if (/^(read\/collections\/|data\/read-collections\.json)/.test(path))
    return matching(source => source.includes('collections'));
  if (path === 'read/index.html') return matching(source => /['"`]\/read\/[?#'"`]/.test(source));
  if (path.startsWith('read/events/new-year/')) return ['reads-events', 'reads-monthly-printables', 'reads-new-year-shorts'];
  if (/^read\/events\/thanksgiving\//.test(path)) return ['reads-events', 'reads-monthly-printables'];
  const story = path.match(/^read\/([a-z0-9-]+)\/(?:index\.html|pages\/.*|print-models\/.*|[^/]+\.pdf|social-card\.jpg)$/);
  if (story && !/^(events|activities|assets)$/.test(story[1])) {
    // Several readers choose books from a manifest at run time.
    return matching((source, name) => source.includes(story[1]) ||
      /^(reads-polish|reads-discovery|reads-quality)$/.test(name));
  }
  if (/^play\/(index\.html|hub\.js)$/.test(path))
    return matching((source, name) => name !== 'arcade' && (/['"`]\/play\/(?:[?#]|['"`](?!\s*\+))/.test(source) ||
      source.includes('play/index.html')));
  if (/^play\/(?:tiles|social)\//.test(path)) return ['discovery', 'arcade-webp'];
  if (path.startsWith('play/daily/')) return ['arcade-daily', 'arcade-repeat-play', 'klondike-controls', 'daily-five'];
  if (path.startsWith('play/stats/')) return ['arcade-copy'];
  if (path.startsWith('play/card-friends/')) return ['card-friends', 'card-win', 'arcade-thirteen'];
  if (/^snackverse\/(?:index\.html|guide\.(?:js|css))$/.test(path) || path === 'data/snackverse.json') return ['snackverse'];
  if (/^(?:snackverse|daily-pawtrait|rarepuppers|make-a-certificate|sponsor-store|terms|winter|world-cup|assets\/qrcodes)\//.test(path) ||
      /^(?:404\.html|data\/(?:rarepuppers|world-cup-2026)\.json)$/.test(path)) return [];
}
