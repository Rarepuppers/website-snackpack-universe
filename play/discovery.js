import { ids, limits, cooperative, bots } from './together/catalog.js'
import { library } from './library-data.js'
const asyncIds = [27, 42, 28, 29, 35, 41, 43, 45, 115, 116, 128, 33, 37, 51, 54, 112, 114, 117, 113]
  .map((g) => ids[g])
  .concat('royal-game-of-ur')
const shelves = {
  'Games for two':
    'chess checkers oware mancala connect-4 reversi backgammon gin-rummy battleships',
  'Family favourites': 'ludo snakes-and-ladders snack-quiz-live great-oak-timeline bingo go-fish',
  'Five-minute games': '2048 memory-match minesweeper colour-code pig hangman',
  'Rainy afternoon': 'solitaire word-search picross freecell sudoku train-tracks',
  'Grandparents’ table': 'cribbage five-hundred gin-rummy bingo dominoes hearts',
  'After dinner': 'snack-quiz-live would-you-rather fishbowl doodle-dash snack-charades',
  'No reading required': 'connect-4 ludo colour-code memory-match oware reversi checkers',
  'Large groups': 'fishbowl snack-quiz-live snack-charades secret-celebrity',
  'At your own pace': asyncIds.join(' '),
}
const choices = {
  Shelf: Object.keys(shelves),
  Players: ['2', '3–4', '5–8', '9+'],
  Minutes: ['5', '15', '30', '60+'],
  Difficulty: ['Easy', 'Medium', 'Challenging'],
  Style: ['Competitive', 'Cooperative', 'Teams'],
  Devices: ['One screen', 'Phones', 'TV'],
  Reading: ['None', 'Basic', 'Advanced'],
  Mode: ['Solo', 'CPU', 'Live', 'Play Anytime', 'Cached page'],
  Mood: ['Relaxing', 'Strategic', 'Funny', 'Fast-paced'],
}
const plain = (s) =>
  s
    .toLowerCase()
    .replaceAll('-', ' ')
    .replace(/[^a-z0-9 ]/g, '')
    .trim()
export function install(panel, records, render) {
  const filters = document.createElement('div')
  filters.style.cssText =
    'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:9px;padding:12px 0'
  filters.innerHTML = Object.entries(choices)
    .map(
      ([k, list]) =>
        '<select style="border:1px solid #b89472;border-radius:12px;padding:10px;min-width:0;background:#fffaed;color:#32243b;font:inherit" aria-label="' +
        k +
        '"><option value="">' +
        k +
        '</option>' +
        list.map((s, i) => '<option value="' + (i + 1) + '">' + s + '</option>').join('') +
        '</select>',
    )
    .join('')
  panel.querySelector('#hub-options').append(filters)
  const variants = document.createElement('details')
  variants.style.cssText = 'padding:8px 4px;line-height:1.9;cursor:pointer'
  panel.append(variants)
  const extra = Object.entries(library).filter(
    ([k]) => !records.some((r) => r.slug === k) && library[k][1].startsWith('/play/brain-games/'),
  )
  const matches = (query = '') =>
    extra.filter(([k, [t]]) => plain(k + ' ' + t).includes(plain(query)))
  const form = [...filters.children]
  const cache = new Set()
  let search = ''
  function update() {
    const query = panel.querySelector('input').value.trim()
    const results = matches(query)
    if (search !== query) variants.open = !!query
    search = query
    variants.hidden = !results.length || form.some((el) => el.value)
    variants.innerHTML = '<summary>More ways to play · ' + results.length + ' variants</summary>'
    for (const [, [t, url]] of results) {
      const a = document.createElement('a')
      a.textContent = t
      a.href = url
      a.style.cssText =
        'display:inline-block;margin:5px 12px 5px 0;text-decoration:underline;color:inherit'
      variants.append(a)
    }
    if (query && results.length) panel.querySelector('.arcade-empty').hidden = true
  }
  function test(r) {
    const [s, p, m, d, y, z, l, a, o] = form.map((x) => Number(x.value))
    const k = r.slug,
      g = ids.indexOf(k),
      has = (c) => r.cats.includes(c)
    const range = g < 0 ? [1, has('local') ? 2 : 1] : limits(g)
    const easy =
      shelves['No reading required'].split(' ').includes(k) ||
      ['bingo', 'pig', 'go-fish', 'hangman', 'snakes-and-ladders'].includes(k)
    const hard = [
      'chess',
      'xiangqi',
      'go',
      'kakuro',
      'killer-sudoku',
      'contract-bridge',
      'skat',
      'mahjong',
      'guandan',
      'backgammon',
      'hand-and-foot',
    ].includes(k)
    const minutes =
      shelves['Five-minute games'].split(' ').includes(k) || has('arcade')
        ? 1
        : ['contract-bridge', 'go', 'hand-and-foot'].includes(k)
          ? 4
          : hard || has('cards')
            ? 3
            : 2
    const coop = cooperative.includes(g)
    const team = [47, 48, 53, 77, 78, 82, 87, 126, 127].includes(g)
    const mood = has('party')
      ? 3
      : has('arcade') || has('soccer')
        ? 4
        : has('strategy') || has('board')
          ? 2
          : 1
    if (s && !shelves[choices.Shelf[s - 1]].split(' ').includes(k)) return false
    if (p && (range[1] < [0, 2, 3, 5, 9][p] || range[0] > [0, 2, 4, 8, 99][p])) return false
    return (
      (!m || minutes === m) &&
      (!d || d === (easy ? 1 : hard ? 3 : 2)) &&
      (!y || y === (coop ? 2 : team ? 3 : 1)) &&
      (!z || (z === 1 ? has('solo') || has('local') : g >= 0)) &&
      (!l ||
        l ===
          (shelves['No reading required'].split(' ').includes(k)
            ? 1
            : has('word') || has('party')
              ? 3
              : 2)) &&
      (!a ||
        [
          true,
          has('solo'),
          has('cpu') || bots.includes(g),
          has('online'),
          asyncIds.includes(k),
          cache.has(new URL(r.href, location.href).pathname),
        ][a]) &&
      (!o || mood === o)
    )
  }
  filters.onchange = async () => {
    if (form[7].value === '5' && 'caches' in window) {
      for (const key of await caches.keys()) {
        const entries = await (await caches.open(key)).keys()
        entries.forEach((e) => cache.add(new URL(e.url).pathname))
      }
    }
    render()
  }
  const note = document.createElement('small')
  note.textContent =
    'Times, reading and difficulty are estimates. Cached pages may still need an internet connection for assets and multiplayer.'
  filters.after(note)
  return {
    active: () => form.some((x) => x.value),
    clear: () => form.forEach((x) => (x.value = '')),
    test,
    update,
    mode: () => form[7].value,
    labels: () => form.filter((x) => x.value).map((x) => x.selectedOptions[0].text),
  }
}
