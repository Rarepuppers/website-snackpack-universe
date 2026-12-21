// Generated from Brain Games with node build.cjs
globalThis.stars = (()=>{
const exports = {}
"use strict";
/**
 * engine.ts -- Star Battle pure logic. No React.
 *
 * An N×N grid is split into N connected regions. Place stars so every row,
 * column, and region holds the mode's target number of stars, and no two stars
 * touch (including diagonally). Easy uses the standard 1-star rule; larger
 * boards use the more demanding 2-star rule.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.MARK = exports.STAR = exports.EMPTY = exports.MODE_CONFIG = void 0;
exports.countSolutions = countSolutions;
exports.generate = generate;
exports.validate = validate;
exports.MODE_CONFIG = {
    easy: { n: 6, starsPerLine: 1, label: 'Easy' },
    classic: { n: 8, starsPerLine: 2, label: 'Classic' },
    hard: { n: 9, starsPerLine: 2, label: 'Hard' },
    expert: { n: 10, starsPerLine: 2, label: 'Expert' },
};
exports.EMPTY = 0;
exports.STAR = 1;
exports.MARK = 2;
function shuffle(arr) {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}
const rowOf = (cell, n) => Math.floor(cell / n);
const colOf = (cell, n) => cell % n;
function orthNeighbors(cell, n) {
    const r = rowOf(cell, n);
    const c = colOf(cell, n);
    const out = [];
    if (r > 0)
        out.push(cell - n);
    if (r < n - 1)
        out.push(cell + n);
    if (c > 0)
        out.push(cell - 1);
    if (c < n - 1)
        out.push(cell + 1);
    return out;
}
/**
 * Place the requested stars per row so every column reaches the same target
 * and no two stars touch (including diagonals).
 */
function placeSolution(n, starsPerLine) {
    const colCount = new Array(n).fill(0);
    const rowCols = [];
    const rowChoices = () => {
        const choices = [];
        const build = (start, picked) => {
            if (picked.length === starsPerLine) {
                choices.push([...picked]);
                return;
            }
            for (let c = start; c < n; c += 1) {
                if (colCount[c] >= starsPerLine)
                    continue;
                if (picked.length > 0 && c - picked[picked.length - 1] <= 1)
                    continue;
                picked.push(c);
                build(c + 1, picked);
                picked.pop();
            }
        };
        build(0, []);
        return choices;
    };
    const bt = (r) => {
        if (r === n)
            return colCount.every((c) => c === starsPerLine);
        const choices = rowChoices().filter((cols) => r === 0 || cols.every((c) => rowCols[r - 1].every((pc) => Math.abs(pc - c) > 1)));
        for (const cols of shuffle(choices)) {
            cols.forEach((c) => { colCount[c] += 1; });
            rowCols.push(cols);
            if (bt(r + 1))
                return true;
            rowCols.pop();
            cols.forEach((c) => { colCount[c] -= 1; });
        }
        return false;
    };
    if (!bt(0))
        return null;
    return rowCols.flatMap((cols, r) => cols.map((c) => r * n + c));
}
/**
 * Greedily pair the 2n star cells into n proximity-based pairs to seed
 * region flood-fill. Compact seed pairs → compact regions → stronger constraints.
 */
function pairStars(stars, n) {
    const rem = shuffle([...stars]);
    const pairs = [];
    while (rem.length >= 2) {
        const a = rem.shift();
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < rem.length; i++) {
            const dist = Math.abs(rowOf(a, n) - rowOf(rem[i], n)) + Math.abs(colOf(a, n) - colOf(rem[i], n));
            if (dist < bestDist) {
                bestDist = dist;
                bestIdx = i;
            }
        }
        pairs.push([a, rem[bestIdx]]);
        rem.splice(bestIdx, 1);
    }
    return pairs;
}
/**
 * Flood the grid into N connected regions, seeded by one Easy star or a pair
 * of 2-star-mode solution cells.
 */
function growRegions(n, starCells, starsPerLine) {
    const seeds = starsPerLine === 1
        ? starCells.map((cell) => [cell])
        : pairStars(starCells, n);
    const region = new Array(n * n).fill(-1);
    seeds.forEach((cells, rid) => { cells.forEach((cell) => { region[cell] = rid; }); });
    // A two-star region starts with separated seeds. Explicitly join each pair
    // through unclaimed cells before the general flood so every region is
    // connected by construction rather than by chance.
    if (starsPerLine === 2) {
        for (let rid = 0; rid < seeds.length; rid += 1) {
            const [start, target] = seeds[rid];
            const previous = new Array(n * n).fill(-1);
            const queue = [start];
            const seen = new Set([start]);
            let found = false;
            while (queue.length && !found) {
                const cell = queue.shift();
                for (const next of shuffle(orthNeighbors(cell, n))) {
                    if (seen.has(next))
                        continue;
                    if (next !== target && region[next] !== -1 && region[next] !== rid)
                        continue;
                    seen.add(next);
                    previous[next] = cell;
                    if (next === target) {
                        found = true;
                        break;
                    }
                    queue.push(next);
                }
            }
            if (!found)
                return null;
            let cell = target;
            while (cell !== start) {
                region[cell] = rid;
                cell = previous[cell];
            }
            region[start] = rid;
        }
    }
    let remaining = region.filter((rid) => rid === -1).length;
    while (remaining > 0) {
        const options = [];
        for (let cell = 0; cell < n * n; cell++) {
            if (region[cell] !== -1)
                continue;
            const adj = new Set();
            for (const nb of orthNeighbors(cell, n))
                if (region[nb] !== -1)
                    adj.add(region[nb]);
            adj.forEach((rid) => options.push([cell, rid]));
        }
        if (options.length === 0)
            break;
        const [cell, rid] = options[Math.floor(Math.random() * options.length)];
        region[cell] = rid;
        remaining -= 1;
    }
    return region;
}
/** Count valid solutions for the mode target (stops at `limit`). */
function countSolutions(region, n, starsPerLine, limit = 2) {
    const cellsByRegion = Array.from({ length: n }, () => []);
    region.forEach((rid, cell) => cellsByRegion[rid].push(cell));
    // Smaller regions first — prunes the search faster.
    const order = [...Array(n).keys()].sort((a, b) => cellsByRegion[a].length - cellsByRegion[b].length);
    const rowCount = new Array(n).fill(0);
    const colCount = new Array(n).fill(0);
    const placed = [];
    let count = 0;
    const isAdj = (cell) => {
        const r = rowOf(cell, n);
        const c = colOf(cell, n);
        return placed.some((p) => Math.abs(rowOf(p, n) - r) <= 1 && Math.abs(colOf(p, n) - c) <= 1);
    };
    const bt = (ri) => {
        if (count >= limit)
            return;
        if (ri === n) {
            if (rowCount.every((value) => value === starsPerLine) && colCount.every((value) => value === starsPerLine))
                count += 1;
            return;
        }
        const cells = cellsByRegion[order[ri]];
        const choose = (start, remaining) => {
            if (count >= limit)
                return;
            if (remaining === 0) {
                bt(ri + 1);
                return;
            }
            for (let i = start; i <= cells.length - remaining; i += 1) {
                const cell = cells[i];
                const r = rowOf(cell, n);
                const c = colOf(cell, n);
                if (rowCount[r] >= starsPerLine || colCount[c] >= starsPerLine || isAdj(cell))
                    continue;
                rowCount[r]++;
                colCount[c]++;
                placed.push(cell);
                choose(i + 1, remaining - 1);
                placed.pop();
                rowCount[r]--;
                colCount[c]--;
            }
        };
        choose(0, starsPerLine);
    };
    bt(0);
    return count;
}
// 2-star puzzles are far more constrained than 1-star, so uniqueness is common.
// Fewer layout evals needed.
const LAYOUT_BUDGET = 40;
const RANK_LIMIT = 6;
function generate(n, starsPerLine) {
    let best = null;
    let evals = 0;
    while (evals < LAYOUT_BUDGET) {
        const stars = placeSolution(n, starsPerLine);
        if (!stars)
            break;
        for (let layout = 0; layout < 8 && evals < LAYOUT_BUDGET; layout += 1) {
            const region = growRegions(n, stars, starsPerLine);
            if (!region) {
                evals += 1;
                continue;
            }
            const solCount = countSolutions(region, n, starsPerLine, RANK_LIMIT);
            evals += 1;
            if (solCount === 1)
                return { n, starsPerLine, region, solution: stars, unique: true };
            if (!best || solCount < best.solCount) {
                best = { n, starsPerLine, region, solution: stars, unique: false, solCount };
            }
        }
    }
    if (best)
        return { n: best.n, starsPerLine, region: best.region, solution: best.solution, unique: best.unique };
    const stars = placeSolution(n, starsPerLine);
    if (!stars)
        throw new Error(`Unable to generate ${n}x${n} Star Battle solution with ${starsPerLine} stars per line`);
    for (let attempt = 0; attempt < 100; attempt += 1) {
        const region = growRegions(n, stars, starsPerLine);
        if (region)
            return { n, starsPerLine, region, solution: stars, unique: false };
    }
    throw new Error(`Unable to generate connected ${n}x${n} Star Battle regions`);
}
/** Validate the player's board: returns solved + the set of offending stars. */
function validate(board, region, n, starsPerLine) {
    const stars = [];
    board.forEach((v, cell) => { if (v === exports.STAR)
        stars.push(cell); });
    const errors = new Set();
    const rowStars = Array.from({ length: n }, () => []);
    const colStars = Array.from({ length: n }, () => []);
    const regStars = Array.from({ length: n }, () => []);
    for (const cell of stars) {
        rowStars[rowOf(cell, n)].push(cell);
        colStars[colOf(cell, n)].push(cell);
        regStars[region[cell]].push(cell);
    }
    let conflict = '';
    const flagOver = (groups, label) => {
        groups.forEach((group, index) => {
            if (group.length <= starsPerLine)
                return;
            if (!conflict)
                conflict = (label === 'Region' ? label : label + ' ' + (index + 1)) + ' has too many stars';
            group.forEach(c => errors.add(c));
        });
    };
    flagOver(rowStars, 'Row');
    flagOver(colStars, 'Column');
    flagOver(regStars, 'Region');
    // Adjacency (including diagonals).
    for (let i = 0; i < stars.length; i += 1) {
        for (let j = i + 1; j < stars.length; j += 1) {
            const a = stars[i];
            const b = stars[j];
            if (Math.abs(rowOf(a, n) - rowOf(b, n)) <= 1 && Math.abs(colOf(a, n) - colOf(b, n)) <= 1) {
                conflict = 'Stars must not touch, even diagonally';
                errors.add(a);
                errors.add(b);
            }
        }
    }
    const solved = stars.length === starsPerLine * n &&
        errors.size === 0 &&
        rowStars.every((g) => g.length === starsPerLine) &&
        colStars.every((g) => g.length === starsPerLine) &&
        regStars.every((g) => g.length === starsPerLine);
    return { solved, errors, conflict };
}
return exports
})();
globalThis.tents = (()=>{
const exports = {}
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cell = cell;
exports.rowCounts = rowCounts;
exports.colCounts = colCounts;
exports.treeSet = treeSet;
exports.isTentSolved = isTentSolved;
exports.rowProgress = rowProgress;
exports.colProgress = colProgress;
exports.touchesTent = touchesTent;
exports.tentConflict = tentConflict;
exports.treeOptions = treeOptions;
function cell(r, c, n) {
    return r * n + c;
}
function rowCounts(puzzle) {
    return Array.from({ length: puzzle.n }, (_, r) => puzzle.tents.filter((i) => Math.floor(i / puzzle.n) === r).length);
}
function colCounts(puzzle) {
    return Array.from({ length: puzzle.n }, (_, c) => puzzle.tents.filter((i) => i % puzzle.n === c).length);
}
function treeSet(puzzle) {
    return new Set(puzzle.trees);
}
function isAdjacent(a, b, n) {
    const ar = Math.floor(a / n), ac = a % n;
    const br = Math.floor(b / n), bc = b % n;
    return Math.abs(ar - br) + Math.abs(ac - bc) === 1;
}
function tentsTouch(a, b, n) {
    const ar = Math.floor(a / n), ac = a % n;
    const br = Math.floor(b / n), bc = b % n;
    return Math.abs(ar - br) <= 1 && Math.abs(ac - bc) <= 1;
}
/** True if every tree can be paired with a distinct, orthogonally adjacent tent. */
function hasPerfectMatching(trees, tents, n) {
    const candidates = trees.map((t) => tents.map((s, si) => (isAdjacent(t, s, n) ? si : -1)).filter((si) => si >= 0));
    const matchedTree = new Array(tents.length).fill(-1);
    const tryMatch = (ti, seen) => {
        for (const si of candidates[ti]) {
            if (seen.has(si))
                continue;
            seen.add(si);
            if (matchedTree[si] === -1 || tryMatch(matchedTree[si], seen)) {
                matchedTree[si] = ti;
                return true;
            }
        }
        return false;
    };
    return trees.every((_, ti) => tryMatch(ti, new Set()));
}
/**
 * A placement is solved when it satisfies the actual Tents & Trees rules, not
 * just when it matches the puzzle's baked-in answer cells: right number of
 * tents in every row/column, no tent on a tree, no two tents touching (even
 * diagonally), and every tree pairable with its own distinct adjacent tent.
 */
function isTentSolved(puzzle, selected) {
    const n = puzzle.n;
    if (selected.size !== puzzle.tents.length)
        return false;
    const targetRows = rowCounts(puzzle);
    const targetCols = colCounts(puzzle);
    for (let r = 0; r < n; r++)
        if (rowProgress(puzzle, selected, r) !== targetRows[r])
            return false;
    for (let cIdx = 0; cIdx < n; cIdx++)
        if (colProgress(puzzle, selected, cIdx) !== targetCols[cIdx])
            return false;
    const trees = treeSet(puzzle);
    const arr = [...selected];
    for (const idx of arr)
        if (trees.has(idx))
            return false;
    for (let i = 0; i < arr.length; i++) {
        for (let j = i + 1; j < arr.length; j++) {
            if (tentsTouch(arr[i], arr[j], n))
                return false;
        }
    }
    return hasPerfectMatching(puzzle.trees, arr, n);
}
function rowProgress(puzzle, selected, r) {
    return [...selected].filter((i) => Math.floor(i / puzzle.n) === r).length;
}
function colProgress(puzzle, selected, c) {
    return [...selected].filter((i) => i % puzzle.n === c).length;
}
function touchesTent(selected, idx, n) {
    const r = Math.floor(idx / n);
    const c = idx % n;
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0)
                continue;
            const rr = r + dr;
            const cc = c + dc;
            if (rr >= 0 && rr < n && cc >= 0 && cc < n && selected.has(cell(rr, cc, n)))
                return true;
        }
    }
    return false;
}
/** Explain a broken rule without revealing the saved answer. */
function tentConflict(p, tents) {
    const rows = rowCounts(p), cols = colCounts(p);
    for (const i of tents) {
        if (touchesTent(tents, i, p.n))
            return 'Tents cannot touch, even diagonally.';
        if (!p.trees.some(t => isAdjacent(i, t, p.n)))
            return 'Each tent needs a tree beside it.';
        const r = Math.floor(i / p.n), c = i % p.n;
        if (rowProgress(p, tents, r) > rows[r])
            return 'Row ' + (r + 1) + ' has too many tents.';
        if (colProgress(p, tents, c) > cols[c])
            return 'Column ' + (c + 1) + ' has too many tents.';
    }
    if (tents.size === p.trees.length && !hasPerfectMatching(p.trees, [...tents], p.n)) {
        return 'Pair each tree with a different tent.';
    }
    return '';
}
function treeOptions(p, tree, tents, excluded) {
    const options = new Set();
    if (tree == null)
        return options;
    const rows = rowCounts(p), cols = colCounts(p);
    for (const i of [tree - p.n, tree + p.n, tree - 1, tree + 1]) {
        if (i < 0 || i >= p.n * p.n || !isAdjacent(i, tree, p.n))
            continue;
        if (p.trees.includes(i) || excluded.has(i) || tents.has(i) || touchesTent(tents, i, p.n))
            continue;
        const r = Math.floor(i / p.n), c = i % p.n;
        if (rowProgress(p, tents, r) < rows[r] && colProgress(p, tents, c) < cols[c])
            options.add(i);
    }
    return options;
}
return exports
})();
globalThis.shikaku = (()=>{
const exports = {}
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.clueMap = clueMap;
exports.makeRect = makeRect;
exports.rectArea = rectArea;
exports.rectCells = rectCells;
exports.cellInRect = cellInRect;
exports.solveShikaku = solveShikaku;
exports.validateShikaku = validateShikaku;
exports.rectangleCue = rectangleCue;
function clueMap(puzzle) {
    return new Map(puzzle.clues.map((clue) => [clue.cell, clue.area]));
}
function makeRect(puzzle, clue, target) {
    const clueR = Math.floor(clue / puzzle.n);
    const clueC = clue % puzzle.n;
    const targetR = Math.floor(target / puzzle.n);
    const targetC = target % puzzle.n;
    return {
        clue,
        r1: Math.min(clueR, targetR),
        c1: Math.min(clueC, targetC),
        r2: Math.max(clueR, targetR),
        c2: Math.max(clueC, targetC),
    };
}
function rectArea(rect) {
    return (rect.r2 - rect.r1 + 1) * (rect.c2 - rect.c1 + 1);
}
function rectCells(rect, n) {
    const cells = [];
    for (let r = rect.r1; r <= rect.r2; r++) {
        for (let c = rect.c1; c <= rect.c2; c++)
            cells.push(r * n + c);
    }
    return cells;
}
function cellInRect(cell, rect, n) {
    const r = Math.floor(cell / n);
    const c = cell % n;
    return r >= rect.r1 && r <= rect.r2 && c >= rect.c1 && c <= rect.c2;
}
/**
 * Rectangle-partition solver. Every clue's rectangle must have the clue cell
 * at one of its four corners (the only shape the tap-corner UI can produce)
 * and contain no other clue. Standard tiling optimization: the row-major
 * first uncovered cell must be the top-left corner of whichever rectangle
 * covers it, since any rectangle with an earlier top-left corner would
 * already have been placed. That anchors each branch to a small candidate
 * set instead of searching the full clue list freely.
 */
function solveShikaku(puzzle) {
    const n = puzzle.n;
    const clueCells = puzzle.clues.map((c) => c.cell);
    const factorPairs = (area) => {
        const pairs = [];
        for (let h = 1; h <= area; h++)
            if (area % h === 0)
                pairs.push([h, area / h]);
        return pairs;
    };
    const candidatesByClue = new Map();
    for (const clue of puzzle.clues) {
        const clueR = Math.floor(clue.cell / n);
        const clueC = clue.cell % n;
        const seen = new Set();
        const list = [];
        for (const [h, w] of factorPairs(clue.area)) {
            const orientations = [
                [clueR, clueC, clueR + h - 1, clueC + w - 1],
                [clueR, clueC - w + 1, clueR + h - 1, clueC],
                [clueR - h + 1, clueC, clueR, clueC + w - 1],
                [clueR - h + 1, clueC - w + 1, clueR, clueC],
            ];
            for (const [r1, c1, r2, c2] of orientations) {
                if (r1 < 0 || c1 < 0 || r2 >= n || c2 >= n)
                    continue;
                const key = `${r1},${c1},${r2},${c2}`;
                if (seen.has(key))
                    continue;
                const rect = { clue: clue.cell, r1, c1, r2, c2 };
                const containedClues = clueCells.filter((cc) => cellInRect(cc, rect, n)).length;
                if (containedClues !== 1)
                    continue;
                seen.add(key);
                list.push(rect);
            }
        }
        candidatesByClue.set(clue.cell, list);
    }
    const total = n * n;
    const covered = new Array(total).fill(false);
    const placed = {};
    const usedClues = new Set();
    const firstUncovered = () => {
        for (let i = 0; i < total; i++)
            if (!covered[i])
                return i;
        return -1;
    };
    const canPlace = (rect) => rectCells(rect, n).every((cell) => !covered[cell]);
    const place = (rect) => {
        for (const cell of rectCells(rect, n))
            covered[cell] = true;
        placed[rect.clue] = rect;
        usedClues.add(rect.clue);
    };
    const unplace = (rect) => {
        for (const cell of rectCells(rect, n))
            covered[cell] = false;
        delete placed[rect.clue];
        usedClues.delete(rect.clue);
    };
    function backtrack() {
        const idx = firstUncovered();
        if (idx === -1)
            return true;
        const row = Math.floor(idx / n), col = idx % n;
        for (const clue of puzzle.clues) {
            if (usedClues.has(clue.cell))
                continue;
            for (const rect of candidatesByClue.get(clue.cell) ?? []) {
                if (rect.r1 !== row || rect.c1 !== col)
                    continue;
                if (!canPlace(rect))
                    continue;
                place(rect);
                if (backtrack())
                    return true;
                unplace(rect);
            }
        }
        return false;
    }
    if (!backtrack())
        return null;
    return { ...placed };
}
function validateShikaku(puzzle, rects) {
    const clues = clueMap(puzzle);
    const invalidClues = new Set();
    const counts = new Map();
    for (const clue of puzzle.clues) {
        const rect = rects[clue.cell];
        if (!rect) {
            invalidClues.add(clue.cell);
            continue;
        }
        const clueCount = puzzle.clues.filter((other) => cellInRect(other.cell, rect, puzzle.n)).length;
        if (rectArea(rect) !== clue.area || clueCount !== 1 || !cellInRect(clue.cell, rect, puzzle.n)) {
            invalidClues.add(clue.cell);
        }
        for (const cell of rectCells(rect, puzzle.n))
            counts.set(cell, (counts.get(cell) ?? 0) + 1);
    }
    const overlapCells = new Set();
    for (const [cell, count] of counts.entries())
        if (count > 1)
            overlapCells.add(cell);
    const covered = [...counts.values()].filter((count) => count > 0).length;
    const total = puzzle.n * puzzle.n;
    return {
        solved: invalidClues.size === 0 && overlapCells.size === 0 && covered === total && puzzle.clues.every((clue) => clues.has(clue.cell)),
        covered,
        total,
        invalidClues,
        overlapCells,
    };
}
/** Local feedback for the current rectangle, without consulting the solver. */
function rectangleCue(p, rects, clue) {
    if (clue == null)
        return 'Tap a number to start a rectangle';
    const target = clueMap(p).get(clue);
    if (!target)
        return 'Select a numbered square';
    const rect = rects[clue];
    if (!rect)
        return target === 1 ? 'Tap the 1 to fill it' : 'Area ' + target + ' · Hold a corner to preview';
    const area = rectArea(rect);
    if (area !== target)
        return (rect.c2 - rect.c1 + 1) + ' × ' + (rect.r2 - rect.r1 + 1) + ' = ' + area + ' · Need ' + target;
    if (p.clues.some(c => c.cell !== clue && cellInRect(c.cell, rect, p.n)))
        return 'Only one number per rectangle';
    const cells = rectCells(rect, p.n);
    if (Object.values(rects).some(other => other && other.clue !== clue && cells.some(i => cellInRect(i, other, p.n)))) {
        return 'Rectangles cannot overlap';
    }
    return 'Area ' + area + ' fits · Pick another number';
}
return exports
})();
globalThis.packs = {"star-battle":[{"id":"star-easy-01","title":"Easy 1","mode":"easy","n":6,"starsPerLine":1,"region":[2,1,1,0,0,1,2,1,1,0,1,1,2,1,1,1,1,1,2,4,3,3,1,1,4,4,4,3,3,1,4,4,4,4,5,5],"solution":[4,8,12,21,25,35]},{"id":"star-easy-02","title":"Easy 2","mode":"easy","n":6,"starsPerLine":1,"region":[1,1,1,2,2,0,1,1,1,2,2,2,4,4,4,2,2,2,4,4,3,3,2,2,4,4,4,4,4,2,4,4,4,5,5,2],"solution":[5,7,16,20,24,33]},{"id":"star-easy-03","title":"Easy 3","mode":"easy","n":6,"starsPerLine":1,"region":[2,2,2,2,0,0,2,2,2,1,0,0,2,2,2,2,2,0,4,4,4,3,3,3,4,4,4,4,4,4,5,4,4,4,4,4],"solution":[5,9,13,22,26,30]},{"id":"star-easy-04","title":"Easy 4","mode":"easy","n":6,"starsPerLine":1,"region":[1,1,1,2,2,0,1,2,2,2,2,2,2,2,2,2,2,2,4,2,2,2,3,3,4,4,4,4,5,5,4,4,4,5,5,5],"solution":[5,6,14,22,25,33]},{"id":"star-easy-05","title":"Easy 5","mode":"easy","n":6,"starsPerLine":1,"region":[0,0,0,2,2,1,3,3,2,2,2,1,3,3,4,2,2,4,3,3,4,2,2,4,3,3,4,4,4,4,3,3,4,4,5,5],"solution":[1,11,15,18,26,34]},{"id":"star-easy-06","title":"Easy 6","mode":"easy","n":6,"starsPerLine":1,"region":[1,1,1,0,0,2,1,1,2,2,2,2,1,1,2,2,2,2,1,1,2,2,3,3,4,4,2,2,3,3,4,4,4,4,4,5],"solution":[3,6,14,22,25,35]},{"id":"star-easy-07","title":"Easy 7","mode":"easy","n":6,"starsPerLine":1,"region":[3,0,0,0,0,1,3,0,0,0,0,1,3,2,2,4,4,4,3,3,4,4,4,4,3,3,4,4,4,4,5,5,4,4,4,4],"solution":[3,11,14,18,28,31]},{"id":"star-easy-08","title":"Easy 8","mode":"easy","n":6,"starsPerLine":1,"region":[0,0,0,1,1,1,0,4,1,1,1,3,2,4,1,4,4,3,4,4,4,4,4,3,4,4,4,4,4,4,4,4,4,4,5,5],"solution":[1,9,12,23,26,34]},{"id":"star-easy-09","title":"Easy 9","mode":"easy","n":6,"starsPerLine":1,"region":[1,1,1,1,1,0,1,1,1,1,2,0,4,1,1,2,2,2,4,4,3,2,2,2,4,4,4,5,2,5,4,4,5,5,5,5],"solution":[5,7,16,20,24,33]},{"id":"star-easy-10","title":"Easy 10","mode":"easy","n":6,"starsPerLine":1,"region":[1,0,0,0,1,1,1,1,1,1,1,1,1,1,1,4,4,2,1,3,1,4,4,2,1,5,5,4,4,4,1,5,5,4,4,4],"solution":[3,6,17,19,28,32]},{"id":"star-easy-11","title":"Easy 11","mode":"easy","n":6,"starsPerLine":1,"region":[3,1,1,1,0,2,3,3,1,1,2,2,3,3,2,2,2,2,3,3,3,2,4,2,3,3,4,4,4,4,5,3,3,4,4,4],"solution":[4,8,17,19,27,30]},{"id":"star-easy-12","title":"Easy 12","mode":"easy","n":6,"starsPerLine":1,"region":[0,0,1,1,1,1,4,0,2,1,1,1,4,4,2,2,2,2,4,2,2,2,3,2,4,5,5,5,5,2,4,5,5,5,5,5],"solution":[1,11,14,22,24,33]},{"id":"extra-easy-55","title":"Easy 55","mode":"easy","n":6,"starsPerLine":1,"region":[1,1,0,0,2,2,1,1,1,2,2,2,1,1,2,2,2,2,3,3,3,2,2,2,3,3,3,2,2,4,5,3,3,3,4,4],"solution":[3,7,16,20,29,30]},{"id":"extra-easy-56","title":"Easy 56","mode":"easy","n":6,"starsPerLine":1,"region":[2,2,0,0,0,1,2,1,1,1,1,1,2,2,3,3,3,3,2,3,3,3,3,3,4,3,3,3,3,3,4,3,3,3,3,5],"solution":[2,10,13,21,24,35]},{"id":"extra-easy-57","title":"Easy 57","mode":"easy","n":6,"starsPerLine":1,"region":[1,1,1,0,0,0,1,1,1,1,0,0,1,1,1,1,2,0,1,1,3,2,2,2,4,4,5,5,5,2,5,5,5,5,5,2],"solution":[5,7,16,20,24,33]},{"id":"extra-easy-58","title":"Easy 58","mode":"easy","n":6,"starsPerLine":1,"region":[0,2,2,1,1,1,2,2,2,1,1,1,2,2,2,1,3,1,2,3,3,3,3,3,2,5,5,3,3,4,5,5,5,3,3,3],"solution":[0,10,13,21,29,32]},{"id":"extra-easy-59","title":"Easy 59","mode":"easy","n":6,"starsPerLine":1,"region":[1,0,0,0,3,3,1,1,0,0,3,3,1,1,0,2,3,3,4,4,4,3,3,3,4,4,4,5,5,3,4,4,4,4,5,5],"solution":[2,6,15,23,25,34]},{"id":"extra-easy-60","title":"Easy 60","mode":"easy","n":6,"starsPerLine":1,"region":[1,1,1,0,0,0,1,1,1,1,0,2,3,3,1,1,2,2,3,3,4,4,2,2,4,3,4,4,4,2,4,4,4,4,5,2],"solution":[3,7,17,18,26,34]},{"id":"extra-easy-61","title":"Easy 61","mode":"easy","n":6,"starsPerLine":1,"region":[2,1,1,1,1,0,2,2,2,1,1,1,2,3,3,4,4,4,2,3,3,3,4,4,2,3,3,3,4,4,5,5,3,3,4,4],"solution":[5,9,12,20,28,31]},{"id":"extra-easy-62","title":"Easy 62","mode":"easy","n":6,"starsPerLine":1,"region":[0,0,2,1,1,1,2,2,2,1,1,1,2,3,3,1,3,4,5,3,3,3,3,4,5,5,3,3,3,4,5,5,5,4,4,4],"solution":[1,10,12,21,29,32]},{"id":"extra-easy-63","title":"Easy 63","mode":"easy","n":6,"starsPerLine":1,"region":[3,0,2,2,2,1,3,2,2,2,1,1,3,3,3,2,2,2,3,3,3,4,2,4,3,3,3,4,4,4,3,3,5,5,4,4],"solution":[1,11,15,18,28,32]},{"id":"extra-easy-64","title":"Easy 64","mode":"easy","n":6,"starsPerLine":1,"region":[0,0,1,1,1,1,2,0,1,1,1,1,2,2,2,2,1,1,2,2,3,5,1,4,2,2,5,5,5,4,2,2,2,5,5,4],"solution":[1,10,12,20,29,33]},{"id":"extra-easy-65","title":"Easy 65","mode":"easy","n":6,"starsPerLine":1,"region":[1,1,1,1,1,0,1,1,1,1,1,1,2,1,1,1,1,3,2,4,3,3,3,3,4,4,3,3,3,5,4,4,3,3,5,5],"solution":[5,8,12,21,25,34]},{"id":"extra-easy-66","title":"Easy 66","mode":"easy","n":6,"starsPerLine":1,"region":[3,3,2,0,1,1,3,3,2,1,1,1,3,3,2,1,1,1,3,3,4,1,1,1,5,4,4,4,4,4,5,5,5,4,4,4],"solution":[3,11,14,18,28,31]}],"tents":[{"id":"e1","n":5,"trees":[5,13,16,17],"tents":[11,8,0,22]},{"id":"e2","n":5,"trees":[6,13,15,7],"tents":[11,20,8,18]},{"id":"e3","n":5,"trees":[21,12,10,4],"tents":[17,3,5,20]},{"id":"e4","n":5,"trees":[8,14,16,20],"tents":[11,9,19,21]},{"id":"e5","n":5,"trees":[2,13,9,15],"tents":[4,10,7,18]},{"id":"e6","n":5,"trees":[5,10,15,22],"tents":[0,20,11,23]},{"id":"e7","n":5,"trees":[3,20,0,17],"tents":[15,1,4,18]},{"id":"e8","n":5,"trees":[9,21,7,15],"tents":[10,2,22,4]},{"id":"e9","n":5,"trees":[6,10,20,3],"tents":[4,5,15,7]},{"id":"e10","n":5,"trees":[11,15,20,4],"tents":[21,3,10,12]},{"id":"e11","n":5,"trees":[14,17,15,13],"tents":[22,19,8,20]},{"id":"e12","n":5,"trees":[10,2,24,5],"tents":[7,0,23,15]},{"id":"e13","n":5,"trees":[12,1,3,7],"tents":[0,13,2,4]},{"id":"e14","n":5,"trees":[23,24,6,13],"tents":[11,8,19,22]},{"id":"e15","n":5,"trees":[5,18,11,12],"tents":[10,17,0,7]},{"id":"e16","n":5,"trees":[1,13,4,17],"tents":[3,18,6,16]},{"id":"e17","n":5,"trees":[11,12,3,22],"tents":[2,21,10,13]},{"id":"e18","n":5,"trees":[4,1,11,9],"tents":[3,14,10,0]},{"id":"e19","n":5,"trees":[22,21,24,12],"tents":[7,17,19,20]},{"id":"e20","n":5,"trees":[23,19,16,22],"tents":[14,11,21,24]},{"id":"plus-4","n":5,"trees":[23,19,12,14],"tents":[13,24,11,22]},{"id":"plus-7","n":5,"trees":[23,7,20,15],"tents":[12,10,24,21]},{"id":"plus-10","n":5,"trees":[4,18,22,7],"tents":[9,6,17,19]},{"id":"plus-5","n":5,"trees":[1,15,22,18],"tents":[20,19,2,17]}],"shikaku":[{"id":"e1","n":5,"clues":[{"cell":0,"area":1},{"cell":5,"area":1},{"cell":7,"area":4},{"cell":10,"area":2},{"cell":20,"area":1},{"cell":22,"area":6},{"cell":24,"area":10}]},{"id":"e2","n":5,"clues":[{"cell":0,"area":1},{"cell":5,"area":1},{"cell":10,"area":1},{"cell":15,"area":2},{"cell":18,"area":12},{"cell":19,"area":4},{"cell":21,"area":4}]},{"id":"e3","n":5,"clues":[{"cell":0,"area":10},{"cell":2,"area":1},{"cell":4,"area":5},{"cell":7,"area":1},{"cell":12,"area":1},{"cell":17,"area":2},{"cell":23,"area":5}]},{"id":"e4","n":5,"clues":[{"cell":0,"area":1},{"cell":4,"area":12},{"cell":5,"area":1},{"cell":10,"area":1},{"cell":18,"area":8},{"cell":19,"area":1},{"cell":24,"area":1}]},{"id":"e5","n":5,"clues":[{"cell":2,"area":10},{"cell":4,"area":5},{"cell":6,"area":4},{"cell":10,"area":1},{"cell":11,"area":3},{"cell":15,"area":1},{"cell":20,"area":1}]},{"id":"e6","n":5,"clues":[{"cell":0,"area":5},{"cell":2,"area":12},{"cell":6,"area":2},{"cell":21,"area":3},{"cell":22,"area":1},{"cell":23,"area":1},{"cell":24,"area":1}]},{"id":"e7","n":5,"clues":[{"cell":2,"area":1},{"cell":6,"area":4},{"cell":7,"area":1},{"cell":8,"area":4},{"cell":10,"area":10},{"cell":20,"area":1},{"cell":21,"area":4}]},{"id":"e8","n":5,"clues":[{"cell":0,"area":1},{"cell":1,"area":16},{"cell":5,"area":2},{"cell":15,"area":1},{"cell":20,"area":1},{"cell":21,"area":2},{"cell":23,"area":2}]},{"id":"e9","n":5,"clues":[{"cell":0,"area":1},{"cell":1,"area":6},{"cell":5,"area":2},{"cell":9,"area":2},{"cell":14,"area":12},{"cell":15,"area":1},{"cell":20,"area":1}]},{"id":"e10","n":5,"clues":[{"cell":0,"area":5},{"cell":5,"area":15},{"cell":20,"area":1},{"cell":21,"area":1},{"cell":22,"area":1},{"cell":23,"area":1},{"cell":24,"area":1}]},{"id":"e11","n":5,"clues":[{"cell":1,"area":3},{"cell":12,"area":3},{"cell":14,"area":6},{"cell":16,"area":4},{"cell":20,"area":5},{"cell":21,"area":1},{"cell":22,"area":3}]},{"id":"e12","n":5,"clues":[{"cell":0,"area":1},{"cell":1,"area":1},{"cell":2,"area":15},{"cell":6,"area":1},{"cell":11,"area":3},{"cell":15,"area":3},{"cell":20,"area":1}]},{"id":"e13","n":5,"clues":[{"cell":0,"area":5},{"cell":5,"area":1},{"cell":6,"area":1},{"cell":9,"area":6},{"cell":10,"area":2},{"cell":15,"area":5},{"cell":20,"area":5}]},{"id":"e14","n":5,"clues":[{"cell":0,"area":5},{"cell":5,"area":5},{"cell":13,"area":4},{"cell":14,"area":1},{"cell":17,"area":4},{"cell":18,"area":4},{"cell":20,"area":2}]},{"id":"e15","n":5,"clues":[{"cell":0,"area":1},{"cell":1,"area":1},{"cell":4,"area":3},{"cell":5,"area":4},{"cell":6,"area":2},{"cell":16,"area":2},{"cell":24,"area":12}]},{"id":"e16","n":5,"clues":[{"cell":0,"area":2},{"cell":1,"area":2},{"cell":2,"area":1},{"cell":7,"area":1},{"cell":8,"area":2},{"cell":9,"area":2},{"cell":24,"area":15}]},{"id":"e17","n":5,"clues":[{"cell":4,"area":16},{"cell":15,"area":4},{"cell":20,"area":1},{"cell":21,"area":1},{"cell":22,"area":1},{"cell":23,"area":1},{"cell":24,"area":1}]},{"id":"e18","n":5,"clues":[{"cell":0,"area":2},{"cell":4,"area":8},{"cell":10,"area":1},{"cell":11,"area":4},{"cell":15,"area":1},{"cell":16,"area":8},{"cell":20,"area":1}]},{"id":"e19","n":5,"clues":[{"cell":0,"area":5},{"cell":9,"area":15},{"cell":20,"area":1},{"cell":21,"area":1},{"cell":22,"area":1},{"cell":23,"area":1},{"cell":24,"area":1}]},{"id":"e20","n":5,"clues":[{"cell":0,"area":8},{"cell":10,"area":1},{"cell":11,"area":2},{"cell":13,"area":1},{"cell":14,"area":3},{"cell":19,"area":2},{"cell":23,"area":8}]},{"id":"e21","n":5,"clues":[{"cell":0,"area":4},{"cell":2,"area":1},{"cell":3,"area":2},{"cell":7,"area":3},{"cell":10,"area":12},{"cell":14,"area":2},{"cell":24,"area":1}]},{"id":"e22","n":5,"clues":[{"cell":1,"area":10},{"cell":2,"area":1},{"cell":3,"area":1},{"cell":4,"area":1},{"cell":7,"area":3},{"cell":18,"area":6},{"cell":22,"area":3}]},{"id":"e23","n":5,"clues":[{"cell":0,"area":5},{"cell":6,"area":2},{"cell":11,"area":2},{"cell":19,"area":4},{"cell":21,"area":1},{"cell":22,"area":10},{"cell":24,"area":1}]},{"id":"e24","n":5,"clues":[{"cell":2,"area":9},{"cell":3,"area":2},{"cell":4,"area":2},{"cell":15,"area":1},{"cell":20,"area":1},{"cell":21,"area":4},{"cell":23,"area":6}]}]};
