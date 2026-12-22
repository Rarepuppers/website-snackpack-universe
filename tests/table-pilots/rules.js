// Generated from Brain Games. Edit the app engines and run node build.mjs.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SnackPackSearch = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var STOP = {};
  function limit(value, fallback) { return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : fallback; }
  function control(options, async) {
    return { deadline: Date.now() + limit(options.budgetMs, async ? 400 : 60), sliceDeadline: Infinity, nodes: 0, maxNodes: limit(options.maxNodes, 20000), cancelled: options.cancelled };
  }
  function tick(state) {
    if (++state.nodes > state.maxNodes || Date.now() >= Math.min(state.deadline, state.sliceDeadline) || (state.cancelled && state.cancelled())) throw STOP;
  }
  function cancelled(options) { return !!(options.cancelled && options.cancelled()); }
  function pick(scored, options) {
    var best = Math.max.apply(null, scored.map(function (item) { return item.value; }));
    var pool = scored.filter(function (item) { return best - item.value <= limit(options.window, 0); });
    return pool[Math.min(pool.length - 1, Math.floor((options.random || Math.random)() * pool.length))].move;
  }
  function initial(moves, fallback) {
    return moves.map(function (move) { return { move: move, value: fallback(move) }; }).sort(function (a, b) { return b.value - a.value; });
  }
  // Only a complete root iteration may replace the fallback/previous depth.
  // This prevents a time limit from favoring whichever move happened to be first.
  function choose(moves, maxDepth, fallback, score, options) {
    options = options || {};
    if (!moves.length || cancelled(options)) return null;
    var ordered = initial(moves, fallback), best = ordered[0].move, state = control(options, false);
    for (var depth = 1; depth <= maxDepth; depth++) {
      var scored = [];
      try {
        for (var i = 0; i < ordered.length; i++) { tick(state); scored.push({ move: ordered[i].move, value: score(ordered[i].move, depth - 1, state) }); }
        best = pick(scored, options);
      } catch (error) { if (error !== STOP) throw error; break; }
    }
    return cancelled(options) ? null : best;
  }
  function yieldTurn() { return new Promise(function (resolve) { setTimeout(resolve, 0); }); }
  async function chooseAsync(moves, maxDepth, fallback, score, options) {
    options = options || {};
    await yieldTurn();
    if (!moves.length || cancelled(options)) return null;
    // Opt-in batching keeps timer overhead out of fast root evaluations.
    var nextYield = Date.now() + limit(options.batchMs, 0);
    var ordered = [];
    for (var i = 0; i < moves.length; i++) {
      if (cancelled(options)) return null;
      ordered.push({ move: moves[i], value: fallback(moves[i]) });
      if (Date.now() >= nextYield) {
        await yieldTurn();
        nextYield = Date.now() + limit(options.batchMs, 0);
      }
    }
    ordered.sort(function (a, b) { return b.value - a.value; });
    var best = ordered[0].move, state = control(options, true);
    for (var depth = 1; depth <= maxDepth; depth++) {
      var scored = [];
      try {
        for (var j = 0; j < ordered.length; j++) {
          state.sliceDeadline = Date.now() + limit(options.sliceMs, 12);
          tick(state);
          scored.push({ move: ordered[j].move, value: score(ordered[j].move, depth - 1, state) });
          if (Date.now() >= nextYield) {
            await yieldTurn();
            nextYield = Date.now() + limit(options.batchMs, 0);
          }
        }
        best = pick(scored, options);
      } catch (error) { if (error !== STOP) throw error; break; }
    }
    return cancelled(options) ? null : best;
  }
  return { choose: choose, chooseAsync: chooseAsync, tick: tick };
}));

globalThis.Gin = (()=>{
/**
 * engine.ts -- Gin Rummy (2-player) pure game logic. No React.
 *
 * You (seat 0) vs one AI (seat 1). Deal 10 each; on your turn draw from the
 * stock or the discard pile, then discard one card. Form melds -- sets (3-4 of
 * a rank) and runs (3+ in suit) -- to cut your "deadwood". Knock when your
 * deadwood is 10 or less, or go Gin with zero. Best deadwood is found by an
 * exact search over candidate melds. First to the target score wins.
 *
 * Suits: 0 ♣ 1 ♦ 2 ♠ 3 ♥. Ranks 2..14 (A high id, but A is LOW for runs).
 */

const SUIT_SYMBOL = ['♣', '♦', '♠', '♥']
const RANK_LABEL                         = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }

function cardLabel(c      )         {
  return `${RANK_LABEL[c.r] ?? c.r}${SUIT_SYMBOL[c.s]}`
}
function cardId(c      )         {
  return c.s * 13 + (c.r - 2)
}
function isRed(c      )          {
  return c.s === 1 || c.s === 3
}
/** Deadwood value: A=1, J/Q/K=10, else pip. */
function cardValue(c      )         {
  return c.r === 14 ? 1 : c.r >= 11 ? 10 : c.r
}
/** Run ordering: Ace is low (1); no wrap-around (no Q-K-A). */
function runOrder(r        )         {
  return r === 14 ? 1 : r
}

function sortHand(hand        )         {
  return [...hand].sort((a, b) => (a.s - b.s) || (runOrder(a.r) - runOrder(b.r)))
}

function freshDeck()         {
  const deck         = []
  for (let s = 0        ; s <= 3; s = (s + 1)        ) {
    for (let r = 2; r <= 14; r += 1) deck.push({ s, r })
  }
  return deck
}
function shuffle   (arr     )      {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// -- Meld analysis --

function combinations(arr          , k        )             {
  const out             = []
  const rec = (start        , combo          ) => {
    if (combo.length === k) { out.push([...combo]); return }
    for (let i = start; i < arr.length; i += 1) rec(i + 1, [...combo, arr[i]])
  }
  rec(0, [])
  return out
}

/** All candidate meld index-sets (over the given hand's positions). */
function generateMelds(cards        )             {
  const melds             = []

  const byRank = new Map                  ()
  cards.forEach((c, i) => {
    const a = byRank.get(c.r) ?? []
    a.push(i)
    byRank.set(c.r, a)
  })
  for (const idxs of byRank.values()) {
    if (idxs.length >= 3) {
      combinations(idxs, 3).forEach((cb) => melds.push(cb))
      if (idxs.length >= 4) melds.push([...idxs])
    }
  }

  const bySuit = new Map                                     ()
  cards.forEach((c, i) => {
    const a = bySuit.get(c.s) ?? []
    a.push({ ro: runOrder(c.r), i })
    bySuit.set(c.s, a)
  })
  for (const arr of bySuit.values()) {
    arr.sort((a, b) => a.ro - b.ro)
    let start = 0
    for (let k = 1; k <= arr.length; k += 1) {
      if (k === arr.length || arr[k].ro !== arr[k - 1].ro + 1) {
        const seg = arr.slice(start, k)
        for (let a = 0; a < seg.length; a += 1) {
          for (let b = a + 2; b < seg.length; b += 1) {
            melds.push(seg.slice(a, b + 1).map((x) => x.i))
          }
        }
        start = k
      }
    }
  }
  return melds
}

/** Partition a hand into melds that minimise deadwood (exact search). */
function analyze(cards        )           {
  return partition(cards, generateMelds(cards))
}

// Treat every legal extension as a candidate alongside the defender's melds.
// Extensions from one end share their first card, so only one can be used.
function defend(cards        , targets          , laidOff        )         {
  const groups = generateMelds(cards)
  const own = groups.length
  for (const meld of targets) {
    if (meld.every(c => c.r === meld[0].r)) {
      const i = cards.findIndex(c => c.r === meld[0].r)
      if (i >= 0) groups.push([i])
      continue
    }
    const ranks = meld.map(c => runOrder(c.r))
    for (const step of [-1, 1]) {
      let rank = step < 0 ? Math.min(...ranks) : Math.max(...ranks)
      const extension           = []
      while (true) {
        rank += step
        const i = cards.findIndex(c => c.s === meld[0].s && runOrder(c.r) === rank)
        if (i < 0) break
        extension.push(i)
        groups.push([...extension])
      }
    }
  }
  return partition(cards, groups, own, laidOff).deadwoodValue
}

function partition(cards        , melds            , own = melds.length, laidOff         )           {
  const val = cards.map(cardValue)
  const meldMask = melds.map((idxs) => idxs.reduce((m, i) => m | (1 << i), 0))
  const meldVal = melds.map((idxs) => idxs.reduce((s, i) => s + val[i], 0))

  const memo = new Map                                             ()
  const solve = (i        , used        )                                      => {
    if (i === melds.length) return { value: 0, chosen: [] }
    const key = `${i}_${used}`
    const cached = memo.get(key)
    if (cached) return cached
    let best = solve(i + 1, used) // skip meld i
    if ((used & meldMask[i]) === 0) {
      const t = solve(i + 1, used | meldMask[i])
      const tv = meldVal[i] + t.value
      if (tv > best.value) best = { value: tv, chosen: [i, ...t.chosen] }
    }
    memo.set(key, best)
    return best
  }

  const best = solve(0, 0)
  const usedMask = best.chosen.reduce((m, i) => m | meldMask[i], 0)
  for (const i of best.chosen) if (i >= own) laidOff?.push(...melds[i].map(idx => cards[idx]))
  const meldGroups = best.chosen.filter(i => i < own).map((i) => melds[i].map((idx) => cards[idx]))
  const deadwood = cards.filter((_, i) => (usedMask & (1 << i)) === 0)
  return {
    melds: meldGroups,
    deadwood,
    deadwoodValue: deadwood.reduce((s, c) => s + cardValue(c), 0),
  }
}

// -- Game lifecycle --

function createGame(difficulty            , target        )           {
  const deck = shuffle(freshDeck())
  const hands                   = [sortHand(deck.slice(0, 10)), sortHand(deck.slice(10, 20))]
  const upcard = deck[20]
  return {
    phase: 'draw',
    difficulty,
    target,
    round: 1,
    hands,
    stock: deck.slice(21),
    discard: [upcard],
    turn: 0,
    scores: [0, 0],
    result: null,
    winner: null,
    justDrew: null,
    drawOrigin: null,
  }
}

function topDiscard(state          )              {
  return state.discard.length ? state.discard[state.discard.length - 1] : null
}

function drawFromStock(state          )           {
  if (state.phase !== 'draw' || state.stock.length === 0) return state
  const card = state.stock[0]
  const hands                   = [...state.hands]
  hands[state.turn] = sortHand([...hands[state.turn], card])
  return { ...state, hands, stock: state.stock.slice(1), phase: 'discard', justDrew: card, drawOrigin: 'stock' }
}

function drawFromDiscard(state          )           {
  if (state.phase !== 'draw' || state.discard.length === 0) return state
  const card = state.discard[state.discard.length - 1]
  const hands                   = [...state.hands]
  hands[state.turn] = sortHand([...hands[state.turn], card])
  return { ...state, hands, discard: state.discard.slice(0, -1), phase: 'discard', justDrew: card, drawOrigin: 'discard' }
}

function removeCard(hand        , card      )         {
  const idx = hand.findIndex((c) => c.s === card.s && c.r === card.r)
  if (idx < 0) return hand
  return [...hand.slice(0, idx), ...hand.slice(idx + 1)]
}

/** Discard without knocking; passes the turn (or draws to a wash if stock dries up). */
function discardRestriction(state          )              {
  return state.phase === 'discard' && state.drawOrigin !== 'stock' ? state.justDrew : null
}

function canDiscard(state          , card      )          {
  const blocked = discardRestriction(state)
  return state.phase === 'discard' && state.hands[state.turn].some(c => cardId(c) === cardId(card))
    && (!blocked || cardId(blocked) !== cardId(card))
}

function discardCard(state          , card      )           {
  if (!canDiscard(state, card)) return state
  const hands                   = [...state.hands]
  hands[state.turn] = removeCard(hands[state.turn], card)
  const discard = [...state.discard, card]
  // Stock exhausted (keep 2 as the standard wash threshold) -> dead hand, redeal.
  if (state.stock.length <= 2) {
    return startNextRound({ ...state, hands, discard }, {
      kind: 'draw', winner: null, points: 0, knocker: state.turn, knockerDeadwood: 0, oppDeadwood: 0,
    })
  }
  return { ...state, hands, discard, turn: state.turn === 0 ? 1 : 0, phase: 'draw', justDrew: null, drawOrigin: null }
}

/** The lowest deadwood reachable from an 11-card hand, and the card to drop. */
function bestKnockDiscard(hand11        , forbidden              = null)                                   {
  let best = { card: hand11[0], deadwood: Infinity }
  for (const card of hand11) {
    if (forbidden && cardId(card) === cardId(forbidden)) continue
    const dw = analyze(removeCard(hand11, card)).deadwoodValue
    if (dw < best.deadwood) best = { card, deadwood: dw }
  }
  return best
}

/** Discard `card` and end the round as a knock/gin. Scores both players. */
function knock(state          , card      )           {
  if (!canDiscard(state, card)) return state
  const knocker = state.turn
  const opp = knocker === 0 ? 1 : 0
  const knockerHand = removeCard(state.hands[knocker], card)
  const ka = analyze(knockerHand)
  if (ka.deadwoodValue > 10) return state // not a legal knock

  const gin = ka.deadwoodValue === 0
  const laidOff         = []
  const oppDeadwood = gin ? analyze(state.hands[opp]).deadwoodValue : defend(state.hands[opp], ka.melds, laidOff)

  let result
  if (gin) {
    result = { kind: 'gin', winner: knocker, points: oppDeadwood + 25, knocker, knockerDeadwood: 0, oppDeadwood }
  } else {
    const diff = oppDeadwood - ka.deadwoodValue
    if (diff > 0) {
      result = { kind: 'knock', winner: knocker, points: diff, knocker, knockerDeadwood: ka.deadwoodValue, oppDeadwood }
    } else {
      result = { kind: 'undercut', winner: opp, points: -diff + 25, knocker, knockerDeadwood: ka.deadwoodValue, oppDeadwood }
    }
  }

  const hands                   = [...state.hands]
  hands[knocker] = knockerHand
  const scores                   = [...state.scores]
  result.laidOff = laidOff
  if (result.winner != null) scores[result.winner] += result.points
  const over = Math.max(scores[0], scores[1]) >= state.target
  return {
    ...state,
    hands,
    discard: [...state.discard, card],
    scores,
    result,
    phase: over ? 'gameover' : 'roundover',
    winner: over ? (scores[0] >= scores[1] ? 0 : 1) : null,
    justDrew: null,
    drawOrigin: null,
  }
}

function startNextRound(state          , result             )           {
  return { ...state, result, phase: 'roundover', justDrew: null, drawOrigin: null }
}

function explainRound(r             )         {
  if (r.kind === 'draw') return 'Stock down to two. No points this round.'
  const who = r.winner === 0 ? 'You' : 'Computer'
  const defender = r.knocker === 0 ? 'Computer' : 'You'
  const off = r.laidOff?.length ? `${defender} laid off ${r.laidOff.map(cardLabel).join(' ')}. ` : ''
  const k = r.knockerDeadwood, d = r.oppDeadwood
  const sum = r.kind === 'gin' ? `Gin · ${d} + 25 bonus`
    : r.kind === 'undercut' ? `Undercut · ${k} − ${d} + 25 bonus` : `Knock · ${d} − ${k}`
  return `${off}${sum} = ${r.points}. ${who} +${r.points}`
}

function nextRound(state          )           {
  if (state.phase !== 'roundover') return state
  const deck = shuffle(freshDeck())
  const hands                   = [sortHand(deck.slice(0, 10)), sortHand(deck.slice(10, 20))]
  return {
    ...state,
    round: state.round + 1,
    hands,
    stock: deck.slice(21),
    discard: [deck[20]],
    turn: state.round % 2, // alternate who starts
    phase: 'draw',
    result: null,
    justDrew: null,
    drawOrigin: null,
  }
}

// -- AI --

/** Decide the AI's draw: take the upcard only if it lowers reachable deadwood. */
function aiDraw(state          )           {
  const hand = state.hands[state.turn]
  const current = analyze(hand).deadwoodValue
  const up = topDiscard(state)
  if (up) {
    const withUp = bestKnockDiscard([...hand, up], up).deadwood
    if (withUp < current) return drawFromDiscard(state)
  }
  if (state.stock.length === 0) return up ? drawFromDiscard(state) : state
  return drawFromStock(state)
}

/** Tie-break equal current deadwood using one additional unknown card.
 * Only own cards and the public discard pile define the unknown-card pool.
 * This evaluates meld potential, not a full future turn or opponent hand.
 */
function sharpDiscardChoice(state          )                                   {
  const hand = state.hands[state.turn], forbidden = discardRestriction(state)
  const base = bestKnockDiscard(hand, forbidden)
  if (hand.length !== 11 || base.deadwood <= 10) return base
  const choices = hand.filter(card => canDiscard(state, card)).map(card => ({ card, hand: removeCard(hand, card) }))
    .filter(choice => analyze(choice.hand).deadwoodValue === base.deadwood)
  if (choices.length < 2) return base
  const known = new Set([...hand, ...state.discard].map(cardId))
  const unknown = freshDeck().filter(card => !known.has(cardId(card)))
  if (!unknown.length) return base
  let chosen = base.card, best = Infinity
  for (const choice of choices) {
    let total = 0
    for (const next of unknown) total += analyze([...choice.hand, next]).deadwoodValue
    if (total < best) { best = total; chosen = choice.card }
  }
  return { card: chosen, deadwood: base.deadwood }
}

/** Decide the AI's discard or knock from its 11-card hand. */
function aiDiscardOrKnock(state          )           {
  const hand = state.hands[state.turn]
  const { card, deadwood } = state.difficulty === 'sharp' ? sharpDiscardChoice(state) : bestKnockDiscard(hand, discardRestriction(state))

  const knockAt = state.difficulty === 'casual' ? 7 : state.difficulty === 'standard' ? 9 : 10
  if (deadwood === 0 || deadwood <= knockAt) return knock(state, card)

  // Otherwise discard the best card; casual seats sometimes pick a near-best one.
  if (state.difficulty === 'casual' && Math.random() < 0.25) {
    const sorted = hand.filter(c => canDiscard(state, c)).sort((a, b) => cardValue(b) - cardValue(a))
    return discardCard(state, sorted[0])
  }
  return discardCard(state, card)
}

return {SUIT_SYMBOL,cardLabel,cardId,isRed,cardValue,analyze,createGame,topDiscard,drawFromStock,drawFromDiscard,discardRestriction,canDiscard,discardCard,bestKnockDiscard,knock,explainRound,nextRound,aiDraw,sharpDiscardChoice,aiDiscardOrKnock}
})();
globalThis.Mancala = (()=>{
const {choose,tick}=globalThis.SnackPackSearch
/**
 * engine.ts -- Mancala (Kalah, 6/4) pure game logic. No React.
 *
 * Board is 14 positions: 0-5 your pits, 6 your store, 7-12 the AI's pits,
 * 13 the AI's store. Sowing goes counter-clockwise, skipping the opponent's
 * store. Landing your last stone in your store grants another turn; landing in
 * an empty pit on your own side captures the opposite pit. The AI is an
 * alpha-beta search whose depth scales with difficulty.
 */

const YOUR_PITS = [0, 1, 2, 3, 4, 5]
const AI_PITS = [7, 8, 9, 10, 11, 12]
const YOUR_STORE = 6
const AI_STORE = 13

const START_STONES = 4

function ownStore(p        )         {
  return p === 0 ? YOUR_STORE : AI_STORE
}
function oppStore(p        )         {
  return p === 0 ? AI_STORE : YOUR_STORE
}
function other(p        )         {
  return p === 0 ? 1 : 0
}
function isOwnPit(p        , i        )          {
  return p === 0 ? i >= 0 && i <= 5 : i >= 7 && i <= 12
}
function sideEmpty(board          , p        )          {
  return (p === 0 ? YOUR_PITS : AI_PITS).every((i) => board[i] === 0)
}

function createGame(difficulty            , local = false)               {
  const board = new Array(14).fill(START_STONES)
  board[YOUR_STORE] = 0
  board[AI_STORE] = 0
  return {
    phase: 'playing',
    difficulty,
    local,
    board,
    turn: 0,
    lastSown: [],
    extraTurn: false,
    winner: null,
  }
}

function legalMoves(board          , player        )           {
  return (player === 0 ? YOUR_PITS : AI_PITS).filter((i) => board[i] > 0)
}

/** Pure sow used by both play and the AI search. Sweeps remaining stones on game end. */
function applySow(board          , player        , pit        )            {
  const next = [...board]
  let stones = next[pit]
  next[pit] = 0
  const sown           = []
  let i = pit
  while (stones > 0) {
    i = (i + 1) % 14
    if (i === oppStore(player)) continue
    next[i] += 1
    sown.push(i)
    stones -= 1
  }

  let captured = 0
  let extraTurn = false
  if (i === ownStore(player)) {
    extraTurn = true
  } else if (isOwnPit(player, i) && next[i] === 1) {
    const opposite = 12 - i
    if (next[opposite] > 0) {
      captured = next[opposite] + 1
      next[ownStore(player)] += captured
      next[opposite] = 0
      next[i] = 0
    }
  }

  let swept = 0
  let gameOver = false
  if (sideEmpty(next, 0) || sideEmpty(next, 1)) {
    gameOver = true
    // The player with stones remaining sweeps them into their own store.
    const loserSide = sideEmpty(next, 0) ? AI_PITS : YOUR_PITS
    const store = sideEmpty(next, 0) ? AI_STORE : YOUR_STORE
    for (const idx of loserSide) {
      swept += next[idx]
      next[store] += next[idx]
      next[idx] = 0
    }
  }

  return { swept, captured, board: next, last: i, sown, extraTurn, gameOver }
}

function sow(state              , pit        )               {
  if (!Number.isInteger(pit) || state.phase !== 'playing' || state.board[pit] <= 0 || !isOwnPit(state.turn, pit)) return state
  const res = applySow(state.board, state.turn, pit)
  if (res.gameOver) {
    const s0 = res.board[YOUR_STORE]
    const s1 = res.board[AI_STORE]
    return {
      ...state,
      board: res.board,
      phase: 'gameover',
      lastSown: res.sown, captured: res.captured, swept: res.swept,
      extraTurn: false,
      winner: s0 > s1 ? 0 : s1 > s0 ? 1 : -1,
    }
  }
  return {
    ...state,
    board: res.board,
    turn: res.extraTurn ? state.turn : other(state.turn),
    lastSown: res.sown, captured: res.captured, swept: res.swept,
    extraTurn: res.extraTurn,
  }
}

// -- AI (alpha-beta) --

function evaluate(board          , aiPlayer        )         {
  const me = ownStore(aiPlayer)
  const op = ownStore(other(aiPlayer))
  const myPits = aiPlayer === 0 ? YOUR_PITS : AI_PITS
  const opPits = aiPlayer === 0 ? AI_PITS : YOUR_PITS
  const myStones = myPits.reduce((s, i) => s + board[i], 0)
  const opStones = opPits.reduce((s, i) => s + board[i], 0)
  // Store lead dominates; keeping stones on your own side is a mild plus.
  return (board[me] - board[op]) * 2 + (myStones - opStones) * 0.5
}

function search(
  board          ,
  player        ,
  aiPlayer        ,
  depth        ,
  alpha        ,
  beta        ,
  control               ,
)         {
  tick(control)
  const moves = legalMoves(board, player)
  if (depth <= 0 || moves.length === 0) return evaluate(board, aiPlayer)

  const maximizing = player === aiPlayer
  let a = alpha
  let b = beta
  let best = maximizing ? -Infinity : Infinity

  for (const move of moves) {
    const res = applySow(board, player, move)
    const nextPlayer = res.extraTurn && !res.gameOver ? player : other(player)
    const val = res.gameOver
      ? evaluate(res.board, aiPlayer)
      : search(res.board, nextPlayer, aiPlayer, depth - 1, a, b, control)
    if (maximizing) {
      if (val > best) best = val
      if (best > a) a = best
    } else {
      if (val < best) best = val
      if (best < b) b = best
    }
    if (b <= a) break
  }
  return best
}

function searchDepth(difficulty            )         {
  return difficulty === 'casual' ? 2 : difficulty === 'standard' ? 5 : 8
}

/** Pick the AI's pit. Returns null if it has no legal move. */
function aiChoosePit(state              , options                = {})                {
  if (state.phase !== 'playing') return null
  const moves = legalMoves(state.board, state.turn)
  if (!moves.length) return null
  if (state.difficulty === 'casual' && Math.random() < 0.3) return moves[Math.floor(Math.random() * moves.length)]
  const result = (pit        ) => applySow(state.board, state.turn, pit)
  return choose(moves, searchDepth(state.difficulty), pit => evaluate(result(pit).board, state.turn), (pit, depth, control) => {
    const res = result(pit)
    const next = res.extraTurn && !res.gameOver ? state.turn : other(state.turn)
    return res.gameOver ? evaluate(res.board, state.turn) : search(res.board, next, state.turn, depth, -Infinity, Infinity, control)
  }, options)
}

function sowCue(next              )         {
  const last = next.lastSown[next.lastSown.length - 1]
  const landing = last === 6 || last === 13 ? 'Your store'
    : last < 6 ? `Bottom pit ${last + 1}` : `Top pit ${13 - last}`
  return [landing, next.captured ? `capture ${next.captured}` : '',
    next.phase === 'gameover' ? `sweep ${next.swept ?? 0} · game ends` : next.extraTurn ? 'go again' : 'turn passes'
  ].filter(Boolean).join(' · ')
}

return {YOUR_PITS,AI_PITS,YOUR_STORE,AI_STORE,createGame,legalMoves,sow,aiChoosePit,sowCue}
})();
globalThis.Boxes = (()=>{
// Horizontal edges in reading order followed by vertical edges.

function create(n      , local         )        {
  return { n, local, edges: Array(2*n*(n+1)).fill(-1), boxes: Array(n*n).fill(-1),
    moves: [], score: [0,0], turn: 0, finished: false }
}

function edge(n      , id        ) {
  const offset = n*(n+1), vertical = id >= offset
  const index = vertical ? id-offset : id, width = vertical ? n+1 : n
  const x = index%width, y = Math.floor(index/width)
  return { x, y, vertical, label: `${vertical?'Vertical':'Horizontal'} line, row ${y+1}, column ${x+1}` }
}

function sides(n      , box        ) {
  const left = n*(n+1)+box+Math.floor(box/n)
  return [box,box+n,left,left+1]
}

function play(b       , id        )        {
  if (!Number.isInteger(id) || b.finished || b.edges[id] !== -1) return b
  const edges = b.edges.slice(), score = b.score.slice()
  edges[id] = b.turn
  const boxes = b.boxes.map((owner,i) => {
    if (owner !== -1 || !sides(b.n,i).every(j => edges[j] !== -1)) return owner
    score[b.turn]++
    return b.turn
  })
  const again = score[b.turn] > b.score[b.turn]
  const moves = [...b.moves,id]
  return {...b, edges, score, boxes, moves, turn: again ? b.turn : 1-b.turn, finished: moves.length === edges.length}
}

// Snap in grid units. Show a preview beside junctions instead of guessing.
function snap(b       , x        , y        ) {
  const candidates = b.edges.flatMap((owner,id) => {
    if (owner !== -1) return []
    const e = edge(b.n,id)
    const dx = x-e.x, dy = y-e.y
    const along = e.vertical ? dy : dx
    const d = Math.hypot(e.vertical ? dx : dy, Math.max(0,-along,along-1))
    return d <= 0.36 ? [{id,d}] : []
  }).sort((a,c) => a.d-c.d)
  if (!candidates.length) return null
  return {id:candidates[0].id, ambiguous:candidates.length>1 && candidates[1].d-candidates[0].d<0.12}
}

function cpu(b       ) {
  let best = -Infinity, choice = -1
  b.edges.forEach((owner,id) => {
    if (owner !== -1) return
    let value = 0
    b.boxes.forEach((_,i) => {
      const open = sides(b.n,i).filter(j=>b.edges[j]===-1)
      if (open.includes(id)) value += open.length===1 ? 10 : open.length===2 ? -1 : 0
    })
    if (value > best) { best = value; choice = id }
  })
  return choice
}

function restore(raw               )               {
  try {
    const obj = JSON.parse(raw || 'null')
    if (![3,4].includes(obj?.n) || typeof obj.local !== 'boolean' || !Array.isArray(obj.moves) || obj.moves.length>40) return null
    let b = create(obj.n,obj.local)
    for (const id of obj.moves) {
      const next = play(b,id)
      if (next===b) return null
      b = next
    }
    return b
  } catch { return null }
}

function message(b       ) {
  const names = b.local ? ['Player 1','Player 2'] : ['You','CPU']
  if (b.finished) return b.score[0]===b.score[1] ? 'Tie game' : b.score[0]>b.score[1] ? b.local ? 'Player 1 wins' : 'You win!' : names[1]+' wins'
  const last = b.moves[b.moves.length-1]
  const count = b.edges[last]===b.turn ? b.boxes.filter((owner,i)=>owner===b.turn && sides(b.n,i).includes(last)).length : 0
  return count ? `+${count} · ${names[b.turn]} play${b.local||b.turn?'s':''} again` : b.local ? names[b.turn]+' to play' : b.turn ? 'CPU thinking…' : 'Your turn'
}

return {create,edge,play,snap,cpu,restore,message}
})();
