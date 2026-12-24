// Copied from Brain Games Volume 3 (components/games/koi-koi/engine.ts). Stable IDs keep art, scoring and pending choices aligned.
// The rules never read platform state or mutate the previous turn.
const months = [
  ['Pine', 'crane', 'poetry', 'pine-a', 'pine-b'],
  ['Plum', 'warbler', 'poetry', 'plum-a', 'plum-b'],
  ['Cherry', 'curtain', 'poetry', 'cherry-a', 'cherry-b'],
  ['Wisteria', 'cuckoo', 'ribbon', 'wisteria-a', 'wisteria-b'],
  ['Iris', 'bridge', 'ribbon', 'iris-a', 'iris-b'],
  ['Peony', 'butterflies', 'blue', 'peony-a', 'peony-b'],
  ['Bush clover', 'boar', 'ribbon', 'clover-a', 'clover-b'],
  ['Pampas', 'moon', 'geese', 'pampas-a', 'pampas-b'],
  ['Chrysanthemum', 'cup', 'blue', 'mum-a', 'mum-b'],
  ['Maple', 'deer', 'blue', 'maple-a', 'maple-b'],
  ['Willow', 'rain', 'swallow', 'ribbon', 'lightning'],
  ['Paulownia', 'phoenix', 'paulownia-a', 'paulownia-b', 'paulownia-c'],
]

function category(subject) {
  if (['crane', 'curtain', 'moon', 'rain', 'phoenix'].includes(subject)) return 'bright'
  if (['poetry', 'ribbon', 'blue'].includes(subject)) return 'ribbon'
  if (subject === 'lightning' || subject.endsWith('-a') || subject.endsWith('-b') || subject.endsWith('-c')) return 'plain'
  return 'animal'
}

export const DECK = months.flatMap(([plant, ...subjects], i) =>
  subjects.map(subject => ({
    id: String(i + 1).padStart(2, '0') + '-' + subject,
    month: i + 1, plant, subject, kind: category(subject),
  })))

const cards = new Map(DECK.map(card => [card.id, card]))
export function card(id) {
  const found = cards.get(id)
  if (!found) throw new Error('Unknown Hanafuda card ' + id)
  return found
}

export function score(ids) {
  if (new Set(ids).size !== ids.length) throw new Error('Duplicate capture')
  const captured = ids.map(card)
  const count = (kind) => captured.filter(c => c.kind === kind).length
  const has = (...required) => required.every(id => ids.includes(id))
  const awards = []
  const award = (title, points) => { if (points > 0) awards.push({ title, points }) }
  const lights = count('bright')
  const rain = has('11-rain')
  if (lights === 5) award('Five brights', 10)
  else if (lights === 4) award(rain ? 'Rainy four brights' : 'Four brights', rain ? 7 : 8)
  else if (lights === 3 && !rain) award('Three brights', 5)
  if (has('06-butterflies', '07-boar', '10-deer')) award('Boar, deer and butterflies', 5)
  if (has('01-poetry', '02-poetry', '03-poetry')) award('Poetry ribbons', 5)
  if (has('06-blue', '09-blue', '10-blue')) award('Blue ribbons', 5)
  if (has('08-moon', '09-cup')) award('Moon viewing', 3)
  if (has('03-curtain', '09-cup')) award('Blossom viewing', 3)
  award('Animals', count('animal') - 4)
  award('Ribbons', count('ribbon') - 4)
  award('Plains', count('plain') - 9)
  return { awards, total: awards.reduce((n, a) => n + a.points, 0) }
}

function groups(ids) {
  const counts = Array(12).fill(0)
  for (const id of ids) counts[card(id).month - 1]++
  return counts
}

export function deal(seed, dealer = 0) {
  let random = seed >>> 0
  for (let attempt = 0; attempt < 100; attempt++) {
    const deck = DECK.map(c => c.id)
    for (let i = deck.length - 1; i > 0; i--) {
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0
      const j = Math.floor((random / 4294967296) * (i + 1))
      ;[deck[i], deck[j]] = [deck[j], deck[i]]
    }
    const hands = [deck.slice(0, 8), deck.slice(8, 16)]
    const field = deck.slice(16, 24)
    if (groups(field).includes(4) || hands.some(hand => {
      const counts = groups(hand)
      return counts.includes(4) || counts.filter(n => n === 2).length === 4
    })) continue
    return {
      hands, field, stock: deck.slice(24), captures: [[], []],
      lastDraw: null, turn: dealer, phase: 'play', calledAt: [0, 0], pending: null, result: null,
    }
  }
  throw new Error('Unable to deal a valid round')
}

export function matches(field, id) {
  const month = card(id).month
  return field.filter(other => card(other).month === month)
}

export function bankValue(state) {
  return score(state.captures[state.turn]).total * (state.calledAt[1 - state.turn] > 0 ? 2 : 1)
}

function bank(s) {
  s.result = { winner: s.turn, points: bankValue(s) }
  s.phase = 'finished'
}

function pass(s) {
  s.turn = s.turn === 0 ? 1 : 0
  if (s.hands[s.turn].length) s.phase = 'play'
  else {
    s.phase = 'finished'
    s.result = { winner: null, points: 0 }
  }
}

// A turn has at most two resolutions. Stock stays untouched until a hand choice is made.
function resolve(s, id, source, target) {
  const options = matches(s.field, id)
  if (options.length === 2 && target === undefined) {
    s.phase = 'choose'
    s.pending = { id, source }
    return
  }
  const picked = target === undefined ? options : [target]
  if (picked.length) {
    s.field = s.field.filter(item => !picked.includes(item))
    s.captures[s.turn].push(id, ...picked)
  } else s.field.push(id)
  if (source === 'hand') {
    s.lastDraw = s.stock.pop()
    resolve(s, s.lastDraw, 'stock')
    return
  }
  const total = score(s.captures[s.turn]).total
  if (total <= s.calledAt[s.turn]) pass(s)
  else if (!s.hands[s.turn].length) bank(s)
  else s.phase = 'decide'
}

export function advance(state, action) {
  const copy = (pair) => [pair[0].slice(), pair[1].slice()]
  const s = {
    ...state, hands: copy(state.hands), captures: copy(state.captures),
    stock: state.stock.slice(), field: state.field.slice(), calledAt: [...state.calledAt],
  }
  if (s.phase === 'play' && action.type === 'play') {
    const index = s.hands[s.turn].indexOf(action.id)
    if (index < 0) throw new Error('Card is not in the active hand')
    s.hands[s.turn].splice(index, 1)
    resolve(s, action.id, 'hand')
  } else if (s.phase === 'choose' && s.pending && action.type === 'choose') {
    const { id, source } = s.pending
    if (!matches(s.field, id).includes(action.id)) throw new Error('Choose a matching month')
    s.pending = null
    resolve(s, id, source, action.id)
  } else if (s.phase === 'decide' && action.type === 'bank') bank(s)
  else if (s.phase === 'decide' && action.type === 'continue') {
    s.calledAt[s.turn] = score(s.captures[s.turn]).total
    pass(s)
  } else throw new Error('Action unavailable in this phase')
  return s
}
