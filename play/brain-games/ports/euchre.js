// Generated from apps/snackpack-brain-games/components/games/euchre/engine.ts by scripts/sync-brain-web-ports.cjs
export const SUIT_SYMBOL = ['♣', '♦', '♠', '♥'];
export const SUIT_NAME = ['Clubs', 'Diamonds', 'Spades', 'Hearts'];
export const SEAT_LABEL = ['You', 'West', 'North', 'East'];
export const TEAMS = [[0, 2], [1, 3]];
const RANK_LABEL = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
export function cardLabel(c) {
    return `${RANK_LABEL[c.r] ?? c.r}${SUIT_SYMBOL[c.s]}`;
}
export function cardId(c) {
    return c.s * 6 + (c.r - 9);
}
export function isRed(c) {
    return c.s === 1 || c.s === 3;
}
export function teamOf(p) {
    return p % 2 === 0 ? 0 : 1;
}
function sameColor(a, b) {
    const black = (s) => s === 0 || s === 2;
    return black(a) === black(b);
}
export function isRightBower(c, trump) {
    return c.r === 11 && c.s === trump;
}
export function isLeftBower(c, trump) {
    return c.r === 11 && c.s !== trump && sameColor(c.s, trump);
}
export function effectiveSuit(c, trump) {
    return isRightBower(c, trump) || isLeftBower(c, trump) ? trump : c.s;
}
function strengthOf(c, trump, led) {
    if (isRightBower(c, trump))
        return 1000;
    if (isLeftBower(c, trump))
        return 999;
    const eff = effectiveSuit(c, trump);
    if (eff === trump)
        return 900 + c.r;
    if (eff === led)
        return c.r;
    return -1;
}
function trumpValue(c, trump) {
    if (isRightBower(c, trump))
        return 1000;
    if (isLeftBower(c, trump))
        return 999;
    return c.s === trump ? 900 + c.r : -1;
}
function sortHand(hand) {
    return [...hand].sort((a, b) => (a.s - b.s) || (a.r - b.r));
}
function freshDeck() {
    const deck = [];
    for (let s = 0; s <= 3; s = (s + 1)) {
        for (let r = 9; r <= 14; r += 1)
            deck.push({ s, r });
    }
    return deck;
}
function shuffle(arr) {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}
function dealHand() {
    const deck = shuffle(freshDeck());
    const hands = [0, 1, 2, 3].map((i) => sortHand(deck.slice(i * 5, i * 5 + 5)));
    return { hands, kitty: deck.slice(20, 24) };
}
function removeCard(hand, card) {
    const idx = hand.findIndex((c) => c.s === card.s && c.r === card.r);
    if (idx < 0)
        return hand;
    return [...hand.slice(0, idx), ...hand.slice(idx + 1)];
}
function nextSeat(p, sittingOut) {
    let n = (p + 1) % 4;
    if (n === sittingOut)
        n = (n + 1) % 4;
    return n;
}
export function createGame(difficulty, target, stickTheDealer) {
    const dealer = 3;
    const { hands, kitty } = dealHand();
    return {
        phase: 'bid1',
        difficulty,
        target,
        stickTheDealer,
        hand: 1,
        dealer,
        hands,
        upcard: kitty[0],
        turnedDownSuit: null,
        trumpSuit: null,
        maker: null,
        alone: false,
        sittingOut: null,
        bidTurn: (dealer + 1) % 4,
        trick: [],
        leader: -1,
        turn: -1,
        tricksWon: [0, 0, 0, 0],
        teamScores: [0, 0],
        lastHandDelta: null,
        euchred: false,
        winner: null,
    };
}
export function passBid1(state) {
    if (state.phase !== 'bid1')
        return state;
    if (state.bidTurn === state.dealer) {
        return {
            ...state,
            phase: 'bid2',
            bidTurn: (state.dealer + 1) % 4,
            turnedDownSuit: state.upcard?.s ?? null,
            upcard: null,
        };
    }
    return { ...state, bidTurn: (state.bidTurn + 1) % 4 };
}
export function orderUp(state, alone) {
    if (state.phase !== 'bid1' || !state.upcard)
        return state;
    const trump = state.upcard.s;
    const maker = state.bidTurn;
    const sittingOut = alone ? (maker + 2) % 4 : null;
    const hands = state.hands.map((h, i) => (i === state.dealer ? sortHand([...h, state.upcard]) : h));
    return { ...state, hands, trumpSuit: trump, maker, alone, sittingOut, phase: 'dealer-discard' };
}
export function dealerDiscard(state, card) {
    if (state.phase !== 'dealer-discard' || !state.hands[state.dealer]?.some(c => c.s === card.s && c.r === card.r))
        return state;
    const hands = state.hands.map((h, i) => (i === state.dealer ? removeCard(h, card) : h));
    const leader = nextSeat(state.dealer, state.sittingOut);
    return { ...state, hands, upcard: null, phase: 'playing', leader, turn: leader, trick: [] };
}
export function canPassBid2(state) {
    return !(state.stickTheDealer && state.bidTurn === state.dealer);
}
export function passBid2(state) {
    if (state.phase !== 'bid2' || !canPassBid2(state))
        return state;
    if (state.bidTurn === state.dealer) {
        const dealer = (state.dealer + 1) % 4;
        const { hands, kitty } = dealHand();
        return {
            ...state,
            dealer,
            hands,
            upcard: kitty[0],
            turnedDownSuit: null,
            phase: 'bid1',
            bidTurn: (dealer + 1) % 4,
        };
    }
    return { ...state, bidTurn: (state.bidTurn + 1) % 4 };
}
export function callTrump(state, suit, alone) {
    if (state.phase !== 'bid2' || suit === state.turnedDownSuit)
        return state;
    const maker = state.bidTurn;
    const sittingOut = alone ? (maker + 2) % 4 : null;
    const leader = nextSeat(state.dealer, sittingOut);
    return { ...state, trumpSuit: suit, maker, alone, sittingOut, phase: 'playing', leader, turn: leader, trick: [] };
}
export function legalMoves(state, p) {
    const hand = state.hands[p];
    if (state.trick.length === 0 || state.trumpSuit === null)
        return hand;
    const led = effectiveSuit(state.trick[0].c, state.trumpSuit);
    const follow = hand.filter((c) => effectiveSuit(c, state.trumpSuit) === led);
    return follow.length ? follow : hand;
}
export function playCard(state, card) {
    const p = state.turn;
    const trickSize = state.alone ? 3 : 4;
    if (state.phase !== 'playing' || state.trumpSuit === null || p === state.sittingOut || !state.hands[p]
        || state.trick.length >= trickSize || state.trick.some(entry => entry.p === p)
        || !legalMoves(state, p).some(c => c.s === card.s && c.r === card.r))
        return state;
    const hands = state.hands.map((h, i) => (i === p ? removeCard(h, card) : h));
    const trick = [...state.trick, { p, c: card }];
    const turn = trick.length < trickSize ? nextSeat(p, state.sittingOut) : -1;
    return { ...state, hands, trick, turn };
}
export function trickWinner(trick, trump) {
    const led = effectiveSuit(trick[0].c, trump);
    let best = trick[0];
    let bestVal = strengthOf(trick[0].c, trump, led);
    for (const e of trick.slice(1)) {
        const v = strengthOf(e.c, trump, led);
        if (v > bestVal) {
            bestVal = v;
            best = e;
        }
    }
    return best.p;
}
export function resolveTrick(state) {
    const trickSize = state.alone ? 3 : 4;
    if (state.trick.length !== trickSize || state.trumpSuit === null)
        return state;
    const winner = trickWinner(state.trick, state.trumpSuit);
    const tricksWon = [...state.tricksWon];
    tricksWon[winner] += 1;
    const handDone = tricksWon.reduce((a, b) => a + b, 0) === 5;
    const base = { ...state, tricksWon, trick: [], leader: winner, turn: handDone ? -1 : winner };
    return handDone ? endHand(base) : base;
}
function endHand(state) {
    const maker = state.maker;
    const partner = (maker + 2) % 4;
    const makerTeam = teamOf(maker);
    const makerTricks = state.tricksWon[maker] + state.tricksWon[partner];
    const euchred = makerTricks < 3;
    let points;
    let winningTeam;
    if (euchred) {
        points = 2;
        winningTeam = 1 - makerTeam;
    }
    else {
        winningTeam = makerTeam;
        points = makerTricks === 5 ? (state.alone ? 4 : 2) : 1;
    }
    const teamScores = [...state.teamScores];
    teamScores[winningTeam] += points;
    const lastHandDelta = [0, 0];
    lastHandDelta[winningTeam] = points;
    const over = Math.max(...teamScores) >= state.target;
    const winner = over ? (teamScores[0] >= teamScores[1] ? 0 : 1) : null;
    return { ...state, teamScores, lastHandDelta, euchred, phase: over ? 'gameover' : 'handover', winner };
}
export function nextHand(state) {
    const dealer = (state.dealer + 1) % 4;
    const { hands, kitty } = dealHand();
    return {
        ...state,
        hand: state.hand + 1,
        dealer,
        hands,
        upcard: kitty[0],
        turnedDownSuit: null,
        trumpSuit: null,
        maker: null,
        alone: false,
        sittingOut: null,
        phase: 'bid1',
        bidTurn: (dealer + 1) % 4,
        trick: [],
        leader: -1,
        turn: -1,
        tricksWon: [0, 0, 0, 0],
        lastHandDelta: null,
        euchred: false,
    };
}
function handTrumpScore(hand, suit) {
    let score = 0;
    let trumpCount = 0;
    for (const c of hand) {
        if (isRightBower(c, suit)) {
            score += 10;
            trumpCount += 1;
        }
        else if (isLeftBower(c, suit)) {
            score += 9;
            trumpCount += 1;
        }
        else if (c.s === suit) {
            score += 3 + (c.r - 9) * 0.6;
            trumpCount += 1;
        }
        else if (c.r === 14)
            score += 2.2;
        else if (c.r === 13)
            score += 0.8;
    }
    if (trumpCount >= 3)
        score += 1.5;
    if (trumpCount >= 4)
        score += 1.5;
    return score;
}
export function aiRound1Decision(hand, upcardSuit, difficulty) {
    const score = handTrumpScore(hand, upcardSuit);
    const threshold = difficulty === 'casual' ? 10 : difficulty === 'standard' ? 8.5 : 16;
    const call = score >= threshold;
    const aloneThreshold = difficulty === 'sharp' ? 30 : difficulty === 'standard' ? 14.5 : 999;
    return { call, alone: call && score >= aloneThreshold };
}
export function aiRound2Decision(hand, forbiddenSuit, difficulty, mustCall) {
    const suits = [0, 1, 2, 3].filter((s) => s !== forbiddenSuit);
    const scored = suits.map((s) => ({ s, score: handTrumpScore(hand, s) }));
    const best = scored.reduce((a, b) => (b.score > a.score ? b : a));
    const threshold = difficulty === 'casual' ? 9.5 : difficulty === 'standard' ? 8 : 15.5;
    if (!mustCall && best.score < threshold)
        return null;
    const aloneThreshold = difficulty === 'sharp' ? 30 : difficulty === 'standard' ? 14 : 999;
    return { suit: best.s, alone: best.score >= aloneThreshold };
}
export function aiDiscard(hand, trump) {
    const nonTrump = hand.filter((c) => effectiveSuit(c, trump) !== trump);
    const pool = nonTrump.length ? nonTrump : hand;
    return pool.reduce((worst, c) => {
        const worstVal = effectiveSuit(worst, trump) === trump ? trumpValue(worst, trump) : worst.r;
        const cVal = effectiveSuit(c, trump) === trump ? trumpValue(c, trump) : c.r;
        return cVal < worstVal ? c : worst;
    }, pool[0]);
}
function maxBy(arr, score) {
    return arr.reduce((best, x) => (score(x) > score(best) ? x : best), arr[0]);
}
function minBy(arr, score) {
    return arr.reduce((best, x) => (score(x) < score(best) ? x : best), arr[0]);
}
export function aiPlay(state) {
    const p = state.turn;
    const trump = state.trumpSuit;
    const moves = legalMoves(state, p);
    if (moves.length === 1)
        return moves[0];
    if (state.difficulty === 'casual' && Math.random() < 0.25) {
        return moves[Math.floor(Math.random() * moves.length)];
    }
    if (state.trick.length === 0) {
        const trumps = moves.filter((c) => effectiveSuit(c, trump) === trump);
        const bowers = trumps.filter((c) => isRightBower(c, trump) || isLeftBower(c, trump));
        if (bowers.length && state.difficulty !== 'casual')
            return maxBy(bowers, (c) => trumpValue(c, trump));
        const nonTrump = moves.filter((c) => effectiveSuit(c, trump) !== trump);
        const pool = nonTrump.length ? nonTrump : moves;
        return maxBy(pool, (c) => c.r);
    }
    const led = effectiveSuit(state.trick[0].c, trump);
    const winner = trickWinner(state.trick, trump);
    const winningEntry = state.trick.find((e) => e.p === winner);
    const teammateWinning = teamOf(winner) === teamOf(p);
    const follow = moves.filter((c) => effectiveSuit(c, trump) === led);
    if (follow.length) {
        if (teammateWinning)
            return minBy(follow, (c) => strengthOf(c, trump, led));
        const winStrength = strengthOf(winningEntry.c, trump, led);
        const overs = follow.filter((c) => strengthOf(c, trump, led) > winStrength);
        return overs.length ? minBy(overs, (c) => strengthOf(c, trump, led)) : minBy(follow, (c) => strengthOf(c, trump, led));
    }
    const trumps = moves.filter((c) => effectiveSuit(c, trump) === trump);
    const offSuit = moves.filter((c) => effectiveSuit(c, trump) !== trump);
    if (teammateWinning) {
        return offSuit.length ? minBy(offSuit, (c) => c.r) : minBy(trumps, (c) => trumpValue(c, trump));
    }
    if (trumps.length) {
        if (effectiveSuit(winningEntry.c, trump) === trump) {
            const overs = trumps.filter((c) => trumpValue(c, trump) > trumpValue(winningEntry.c, trump));
            if (overs.length)
                return minBy(overs, (c) => trumpValue(c, trump));
            return offSuit.length ? minBy(offSuit, (c) => c.r) : minBy(trumps, (c) => trumpValue(c, trump));
        }
        return minBy(trumps, (c) => trumpValue(c, trump));
    }
    return minBy(moves, (c) => c.r);
}
