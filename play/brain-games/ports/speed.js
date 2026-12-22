// Generated from apps/snackpack-brain-games-vol-2/components/games/speed/engine.ts by scripts/sync-brain-web-ports.cjs
export const modes = ['practice', 'relaxed', 'standard', 'time-attack'];
function shuffle(cards) {
    for (let i = cards.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
}
export const rank = (card) => ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][card % 13];
export const suit = (card) => ['C', 'D', 'S', 'H'][Math.floor(card / 13)];
export const legal = (a, b) => a >= 0 && b >= 0 && [1, 12].includes(Math.abs((a % 13) - (b % 13)));
export const remaining = (side) => side.hand.filter((c) => c >= 0).length + side.stock.length;
export const tops = (s) => s.piles.map((p) => p[p.length - 1]);
const delay = (mode) => (mode === 'relaxed' ? 2400 : 1300);
export function firstMove(s, seat) {
    const live = tops(s);
    for (const card of s.sides[seat].hand) {
        const pile = live.findIndex((top) => legal(card, top));
        if (pile >= 0)
            return { card, pile, top: live[pile], deal: s.deal };
    }
}
function dealCards() {
    const deck = shuffle(Array.from({ length: 52 }, (_, i) => i));
    const side = () => ({ hand: deck.splice(0, 5), stock: deck.splice(0, 15) });
    const sides = [side(), side()];
    return { sides, piles: [[deck.pop()], [deck.pop()]], reserves: [deck.splice(0, 5), deck] };
}
export function settle(s) {
    const playable = (c) => s.sides.some((side, i) => (!i || s.mode !== 'practice') && side.hand.some((h) => legal(h, c)));
    while (!s.result && !tops(s).some(playable)) {
        if (!s.reserves[0].length) {
            const spent = s.piles.flatMap((p) => p.slice(0, -1));
            if (spent.length < 2 || !spent.some(playable)) {
                s.result = 'draw';
                break;
            }
            s.piles = tops(s).map((c) => [c]);
            shuffle(spent);
            if (spent.length % 2) {
                const spare = spent.findIndex((c) => !playable(c));
                s.piles[0].unshift(spent.splice(Math.max(0, spare), 1)[0]);
            }
            s.reserves = [spent.splice(0, spent.length / 2), spent];
        }
        s.piles.forEach((p, i) => p.push(s.reserves[i].pop()));
    }
    if (s.result && s.mode === 'time-attack') {
        Object.assign(s, dealCards(), { result: null, deal: s.deal + 1, due: s.elapsed + delay(s.mode) });
        settle(s);
    }
}
export function start(mode) {
    const s = {
        mode,
        ...dealCards(),
        elapsed: 0,
        due: delay(mode),
        priority: 0,
        deal: 1,
        plays: 0,
        misses: 0,
        streak: 0,
        best: 0,
        result: null,
    };
    settle(s);
    return s;
}
function place(s, seat, m) {
    const side = s.sides[seat], slot = side.hand.indexOf(m.card);
    if (s.result || slot < 0 || m.card < 0 || s.deal !== m.deal || tops(s)[m.pile] !== m.top)
        return;
    if (!legal(m.card, m.top)) {
        if (!seat) {
            s.misses++;
            s.streak = 0;
        }
        return;
    }
    side.hand[slot] = side.stock.pop() ?? -1;
    s.piles[m.pile].push(m.card);
    if (!seat) {
        s.plays++;
        s.best = Math.max(s.best, ++s.streak);
    }
    if (!remaining(side))
        s.result = seat ? 'loss' : 'win';
}
export function advance(s, at, move) {
    if (s.result || at < s.elapsed || !Number.isFinite(at))
        return;
    const timed = s.mode === 'time-attack';
    const end = timed ? Math.min(60000, at) : at;
    while (s.mode !== 'practice' && s.due <= end && (!timed || s.due < 60000)) {
        s.elapsed = s.due;
        s.due += delay(s.mode);
        const bot = firstMove(s, 1);
        if (bot && move && s.elapsed === at) {
            const humanFirst = s.priority === 0;
            s.priority = humanFirst ? 1 : 0;
            if (humanFirst)
                place(s, 0, move);
            place(s, 1, bot);
            if (!humanFirst)
                place(s, 0, move);
            move = undefined;
        }
        else if (bot)
            place(s, 1, bot);
        settle(s);
        if (s.result)
            return;
    }
    s.elapsed = end;
    if (timed && end === 60000) {
        s.result = 'time';
        return;
    }
    if (move) {
        const planned = firstMove(s, 1);
        const previousPlays = s.plays;
        place(s, 0, move);
        settle(s);
        if (s.mode !== 'practice' && !s.result && s.plays !== previousPlays &&
            (!planned || tops(s)[planned.pile] !== planned.top)) {
            s.due = s.elapsed + delay(s.mode);
        }
    }
}
export function validRace(s) {
    if (!s ||
        !modes.includes(s.mode) ||
        s.result !== null ||
        ![s.elapsed, s.due].every((n) => Number.isFinite(n) && n >= 0) ||
        (s.mode === 'time-attack' && s.elapsed >= 60000) ||
        (s.mode !== 'practice' && s.due <= s.elapsed) ||
        ![0, 1].includes(s.priority) ||
        ![s.deal, s.plays, s.misses, s.streak, s.best].every((n) => Number.isSafeInteger(n) && n >= 0) ||
        s.deal < 1 ||
        s.streak > s.best ||
        s.best > s.plays)
        return false;
    if (![s.sides, s.piles, s.reserves].every((pair) => Array.isArray(pair) && pair.length === 2) ||
        !s.piles.every((p) => Array.isArray(p) && p.length > 0) ||
        !s.reserves.every(Array.isArray) ||
        s.reserves[0].length !== s.reserves[1].length ||
        !s.sides.every((side) => Array.isArray(side?.hand) &&
            side.hand.length === 5 &&
            Array.isArray(side.stock) &&
            side.stock.length <= 15 &&
            remaining(side) > 0 &&
            (!side.stock.length || !side.hand.includes(-1))))
        return false;
    const cards = [
        ...s.piles.flat(),
        ...s.reserves.flat(),
        ...s.sides.flatMap((p) => [...p.stock, ...p.hand.filter((c) => c !== -1)]),
    ];
    return (cards.length === 52 &&
        new Set(cards).size === 52 &&
        cards.every((c) => Number.isInteger(c) && c >= 0 && c < 52));
}
