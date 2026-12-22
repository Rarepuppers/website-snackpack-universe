// Generated from apps/snackpack-brain-games-vol-2/components/games/ludo/engine.ts by scripts/sync-brain-web-ports.cjs
export const COLORS = ['red', 'green', 'yellow', 'blue'];
export const COLOR_HEX = {
    red: '#E53935',
    green: '#43A047',
    yellow: '#FDD835',
    blue: '#1E88E5',
};
function rot90cw([r, c]) {
    return [c, 14 - r];
}
function rotateCells(cells, times) {
    let result = cells;
    for (let i = 0; i < times; i++)
        result = result.map(rot90cw);
    return result;
}
const RED_CHAIN = [
    [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
    [7, 0],
    [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
    [6, 6],
];
export const RING = [0, 1, 2, 3]
    .flatMap((i) => rotateCells(RED_CHAIN, i))
    .map(([row, col]) => ({ row, col }));
export const RING_LENGTH = RING.length;
export const ENTRY_INDEX = { red: 8, green: 22, yellow: 36, blue: 50 };
export const SAFE_RING_INDICES = new Set([8, 22, 36, 50, 6, 20, 34, 48]);
const GREEN_HOME_STRETCH = [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]];
export const HOME_STRETCH_LENGTH = GREEN_HOME_STRETCH.length;
export const HOME_STRETCH = {
    green: GREEN_HOME_STRETCH.map(([row, col]) => ({ row, col })),
    yellow: rotateCells(GREEN_HOME_STRETCH, 1).map(([row, col]) => ({ row, col })),
    blue: rotateCells(GREEN_HOME_STRETCH, 2).map(([row, col]) => ({ row, col })),
    red: rotateCells(GREEN_HOME_STRETCH, 3).map(([row, col]) => ({ row, col })),
};
const RED_YARD_SLOTS = [[1, 1], [1, 4], [4, 1], [4, 4]];
export const YARD_SLOTS = {
    red: RED_YARD_SLOTS.map(([row, col]) => ({ row, col })),
    green: rotateCells(RED_YARD_SLOTS, 1).map(([row, col]) => ({ row, col })),
    yellow: rotateCells(RED_YARD_SLOTS, 2).map(([row, col]) => ({ row, col })),
    blue: rotateCells(RED_YARD_SLOTS, 3).map(([row, col]) => ({ row, col })),
};
export const FINISH_STEPS = RING_LENGTH + HOME_STRETCH_LENGTH;
export function ringIndexFor(color, steps) {
    return (ENTRY_INDEX[color] + steps) % RING_LENGTH;
}
export function cellForToken(color, id, steps) {
    if (steps < 0)
        return YARD_SLOTS[color][id];
    if (steps < RING_LENGTH)
        return RING[ringIndexFor(color, steps)];
    if (steps < FINISH_STEPS)
        return HOME_STRETCH[color][steps - RING_LENGTH];
    return { row: 7, col: 7 };
}
export function tokenKey(color, id) {
    return `${color}-${id}`;
}
const MODE_PLAYERS = {
    classic: [
        { color: 'red', isHuman: true, difficulty: 'casual', team: 0 },
        { color: 'yellow', isHuman: false, difficulty: 'casual', team: 1 },
    ],
    '2p': [
        { color: 'red', isHuman: true, difficulty: 'casual', team: 0 },
        { color: 'yellow', isHuman: true, difficulty: 'casual', team: 1 },
    ],
    challenge: [
        { color: 'red', isHuman: true, difficulty: 'casual', team: 0 },
        { color: 'yellow', isHuman: false, difficulty: 'sharp', team: 1 },
    ],
    '4p': [
        { color: 'red', isHuman: true, difficulty: 'casual', team: 0 },
        { color: 'green', isHuman: false, difficulty: 'casual', team: 1 },
        { color: 'yellow', isHuman: false, difficulty: 'casual', team: 2 },
        { color: 'blue', isHuman: false, difficulty: 'casual', team: 3 },
    ],
    '4p-local': [
        { color: 'red', isHuman: true, difficulty: 'casual', team: 0 },
        { color: 'green', isHuman: true, difficulty: 'casual', team: 1 },
        { color: 'yellow', isHuman: true, difficulty: 'casual', team: 2 },
        { color: 'blue', isHuman: true, difficulty: 'casual', team: 3 },
    ],
    teams: [
        { color: 'red', isHuman: true, difficulty: 'sharp', team: 0 },
        { color: 'green', isHuman: false, difficulty: 'sharp', team: 1 },
        { color: 'yellow', isHuman: false, difficulty: 'sharp', team: 0 },
        { color: 'blue', isHuman: false, difficulty: 'sharp', team: 1 },
    ],
};
export function initialState(mode) {
    const players = MODE_PLAYERS[mode];
    const tokens = players.flatMap((p) => Array.from({ length: 4 }, (_, id) => ({ color: p.color, id, steps: -1 })));
    return {
        mode,
        phase: 'rolling',
        players,
        tokens,
        currentIdx: 0,
        dice: null,
        diceRolling: false,
        consecutiveSixes: 0,
        movable: [],
        finishedTeams: [],
        message: null,
    };
}
export function rollDie() {
    return Math.floor(Math.random() * 6) + 1;
}
export function teammates(state, a, b) {
    return state.players.find(p => p.color === a)?.team === state.players.find(p => p.color === b)?.team;
}
function colorFinished(state, color) {
    return state.tokens.filter(t => t.color === color).every(t => t.steps === FINISH_STEPS);
}
function opponentBlockade(state, mover, targetRingIdx) {
    return state.players.some((p) => {
        if (teammates(state, p.color, mover))
            return false;
        const count = state.tokens.filter((t) => teammates(state, t.color, p.color) && t.steps >= 0 && t.steps < RING_LENGTH && ringIndexFor(t.color, t.steps) === targetRingIdx).length;
        return count >= 2;
    });
}
export function legalMoves(state, dice) {
    const color = state.players[state.currentIdx].color;
    const own = state.tokens.filter((t) => t.color === color);
    return own.filter((t) => {
        if (t.steps === FINISH_STEPS)
            return false;
        if (t.steps === -1)
            return dice === 6;
        const target = t.steps + dice;
        if (target > FINISH_STEPS)
            return false;
        for (let step = t.steps + 1; step <= target && step < RING_LENGTH; step++) {
            if (opponentBlockade(state, color, ringIndexFor(color, step)))
                return false;
        }
        return true;
    });
}
function scoreMove(state, color, token, dice) {
    const target = token.steps === -1 ? 0 : token.steps + dice;
    let score = target * 0.1;
    if (token.steps === -1)
        score += 20;
    if (target === FINISH_STEPS) {
        score += 60;
        return score;
    }
    if (target >= RING_LENGTH) {
        score += 40;
        return score;
    }
    const ringIdx = ringIndexFor(color, target);
    const safe = SAFE_RING_INDICES.has(ringIdx);
    const capturable = state.tokens.filter((t) => !teammates(state, t.color, color) && t.steps >= 0 && t.steps < RING_LENGTH && ringIndexFor(t.color, t.steps) === ringIdx);
    if (capturable.length > 0 && !safe)
        score += 100 * capturable.length;
    const after = {
        ...state,
        tokens: state.tokens.map(t => t === token ? { ...t, steps: target }
            : !safe && capturable.includes(t) ? { ...t, steps: -1 } : t),
    };
    const defended = after.tokens.filter(t => teammates(state, t.color, color)
        && t.steps >= 0 && t.steps < RING_LENGTH && ringIndexFor(t.color, t.steps) === ringIdx).length >= 2;
    if (defended)
        score += 30;
    if (safe)
        score += 40;
    else if (!defended) {
        const threats = new Set();
        for (const t of after.tokens) {
            if (teammates(state, t.color, color) || t.steps < 0 || t.steps >= RING_LENGTH)
                continue;
            const gap = (ringIdx - ringIndexFor(t.color, t.steps) + RING_LENGTH) % RING_LENGTH;
            if (gap < 1 || gap > 6 || t.steps + gap >= RING_LENGTH)
                continue;
            const currentIdx = state.players.findIndex(p => p.color === t.color);
            if (legalMoves({ ...after, currentIdx }, gap).includes(t))
                threats.add(t.color + gap);
        }
        if (threats.size) {
            if (state.mode === 'teams')
                return score - 50;
            score -= 35 + target * 0.4 + 8 * (threats.size - 1);
            if (token.steps >= 0 && SAFE_RING_INDICES.has(ringIndexFor(color, token.steps)))
                score -= 8;
        }
    }
    return score;
}
export function pickCpuMove(state, moves, dice, difficulty) {
    const color = state.players[state.currentIdx].color;
    const scored = moves.map((m) => ({ move: m, score: scoreMove(state, color, m, dice) }));
    scored.sort((a, b) => b.score - a.score);
    if (difficulty === 'sharp' || Math.random() < 0.4)
        return scored[0].move;
    return moves[Math.floor(Math.random() * moves.length)];
}
export function startRoll(state) {
    return { ...state, diceRolling: true, dice: rollDie(), message: null };
}
export function resolveRoll(state, dice) {
    const roller = colorLabel(state.players[state.currentIdx].color);
    const passRoll = (consecutiveSixes, reason, again = false) => {
        const next = advanceTurn({ ...state, diceRolling: false, consecutiveSixes }, again);
        const nextPlayer = colorLabel(next.players[next.currentIdx].color);
        const turn = next.currentIdx === state.currentIdx ? `${roller} rolls again.` : `${nextPlayer}'s turn.`;
        return { ...next, message: `${roller} rolled ${dice}. ${reason}. ${turn}` };
    };
    const forfeitThreeSixes = dice === 6 && state.consecutiveSixes === 2;
    if (forfeitThreeSixes) {
        return passRoll(0, 'Three 6s in a row, turn forfeited');
    }
    const moves = legalMoves(state, dice);
    const nextSixes = dice === 6 ? state.consecutiveSixes + 1 : 0;
    if (moves.length === 0) {
        return passRoll(nextSixes, 'No legal moves', dice === 6);
    }
    return {
        ...state,
        dice,
        diceRolling: false,
        consecutiveSixes: nextSixes,
        phase: 'choosing',
        movable: moves.map((m) => tokenKey(m.color, m.id)),
        message: null,
    };
}
export function applyMove(state, key) {
    const dice = state.dice ?? 0;
    const color = state.players[state.currentIdx].color;
    const token = legalMoves(state, dice).find((t) => tokenKey(t.color, t.id) === key);
    if (state.phase !== 'choosing' || !token)
        return { state, captured: false, homed: false, won: false };
    const target = token.steps === -1 ? 0 : token.steps + dice;
    let tokens = state.tokens.map((t) => (t === token ? { ...t, steps: target } : t));
    let captured = false;
    if (target < RING_LENGTH) {
        const ringIdx = ringIndexFor(color, target);
        if (!SAFE_RING_INDICES.has(ringIdx)) {
            const hit = tokens.filter((t) => !teammates(state, t.color, color) && t.steps >= 0 && t.steps < RING_LENGTH && ringIndexFor(t.color, t.steps) === ringIdx);
            if (hit.length > 0) {
                captured = true;
                tokens = tokens.map((t) => (hit.includes(t) ? { ...t, steps: -1 } : t));
            }
        }
    }
    const homed = target === FINISH_STEPS;
    const team = state.players[state.currentIdx].team;
    const teamColors = state.players.filter((p) => p.team === team).map((p) => p.color);
    const teamDone = teamColors.every((c) => tokens.filter((t) => t.color === c).every((t) => t.steps === FINISH_STEPS));
    let next = { ...state, tokens, phase: 'rolling', movable: [], message: null };
    if (teamDone) {
        next = { ...next, phase: 'gameover', finishedTeams: [team], message: winMessage(next, team) };
        return { state: next, captured, homed, won: true };
    }
    const grantsExtraTurn = dice === 6 || captured;
    next = advanceTurn(next, grantsExtraTurn);
    return { state: next, captured, homed, won: false };
}
function winMessage(state, team) {
    const names = state.players.filter((p) => p.team === team).map((p) => colorLabel(p.color));
    return state.mode === 'teams' ? `Team ${names.join(' & ')} wins!` : `${names[0]} wins!`;
}
function advanceTurn(state, again = false) {
    if (again && !colorFinished(state, state.players[state.currentIdx].color))
        return { ...state, phase: 'rolling', dice: null, movable: [] };
    let nextIdx = state.currentIdx;
    for (let i = 1; i <= state.players.length; i++) {
        nextIdx = (state.currentIdx + i) % state.players.length;
        if (!colorFinished(state, state.players[nextIdx].color))
            break;
    }
    return { ...state, currentIdx: nextIdx, consecutiveSixes: 0, phase: 'rolling', dice: null, movable: [] };
}
export function restoreTurn(state) {
    return state.phase !== 'gameover' && colorFinished(state, state.players[state.currentIdx].color)
        ? advanceTurn({ ...state, diceRolling: false }) : state;
}
export function colorLabel(color) {
    return color[0].toUpperCase() + color.slice(1);
}
