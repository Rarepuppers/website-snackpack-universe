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
globalThis.akari = (()=>{
const exports = {}
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.wallMap = wallMap;
exports.adjacentCells = adjacentCells;
exports.openCells = openCells;
exports.bulbSeesBulb = bulbSeesBulb;
exports.litCells = litCells;
exports.conflictBulbs = conflictBulbs;
exports.numberedWallStates = numberedWallStates;
exports.isAkariSolved = isAkariSolved;
exports.solveAkari = solveAkari;
exports.lightingCue = lightingCue;
function wallMap(puzzle) {
    return new Map(puzzle.walls.map((wall) => [wall.cell, wall.clue]));
}
function adjacentCells(cell, n) {
    const row = Math.floor(cell / n);
    const col = cell % n;
    const cells = [];
    if (row > 0)
        cells.push(cell - n);
    if (row < n - 1)
        cells.push(cell + n);
    if (col > 0)
        cells.push(cell - 1);
    if (col < n - 1)
        cells.push(cell + 1);
    return cells;
}
function openCells(puzzle) {
    const walls = wallMap(puzzle);
    return Array.from({ length: puzzle.n * puzzle.n }, (_, i) => i).filter((i) => !walls.has(i));
}
function bulbSeesBulb(a, b, puzzle, walls = wallMap(puzzle)) {
    const n = puzzle.n;
    const ar = Math.floor(a / n);
    const ac = a % n;
    const br = Math.floor(b / n);
    const bc = b % n;
    if (ar !== br && ac !== bc)
        return false;
    if (ar === br) {
        for (let c = Math.min(ac, bc) + 1; c < Math.max(ac, bc); c++) {
            if (walls.has(ar * n + c))
                return false;
        }
        return true;
    }
    for (let r = Math.min(ar, br) + 1; r < Math.max(ar, br); r++) {
        if (walls.has(r * n + ac))
            return false;
    }
    return true;
}
function litCells(puzzle, bulbs) {
    const walls = wallMap(puzzle);
    const lit = new Set();
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const bulb of bulbs) {
        lit.add(bulb);
        const row = Math.floor(bulb / puzzle.n);
        const col = bulb % puzzle.n;
        for (const [dr, dc] of dirs) {
            let r = row + dr;
            let c = col + dc;
            while (r >= 0 && r < puzzle.n && c >= 0 && c < puzzle.n) {
                const cell = r * puzzle.n + c;
                if (walls.has(cell))
                    break;
                lit.add(cell);
                r += dr;
                c += dc;
            }
        }
    }
    return lit;
}
function conflictBulbs(puzzle, bulbs) {
    const list = [...bulbs];
    const walls = wallMap(puzzle);
    const conflicts = new Set();
    for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
            if (bulbSeesBulb(list[i], list[j], puzzle, walls)) {
                conflicts.add(list[i]);
                conflicts.add(list[j]);
            }
        }
    }
    return conflicts;
}
function numberedWallStates(puzzle, bulbs) {
    const walls = wallMap(puzzle);
    return puzzle.walls
        .filter((wall) => wall.clue != null)
        .map((wall) => {
        const count = adjacentCells(wall.cell, puzzle.n).filter((cell) => !walls.has(cell) && bulbs.has(cell)).length;
        const clue = wall.clue ?? 0;
        return {
            cell: wall.cell,
            clue,
            bulbs: count,
            satisfied: count === clue,
            over: count > clue,
        };
    });
}
function isAkariSolved(puzzle, bulbs) {
    const open = openCells(puzzle);
    const lit = litCells(puzzle, bulbs);
    if (!open.every((cell) => lit.has(cell)))
        return false;
    if (conflictBulbs(puzzle, bulbs).size > 0)
        return false;
    return numberedWallStates(puzzle, bulbs).every((wall) => wall.satisfied);
}
/**
 * Backtracking light-up solver with constraint propagation. A cell can only
 * ever hold a bulb while it is unlit (placing one on an already-lit cell
 * always creates a bulb-sees-bulb conflict), so that alone prunes most of
 * the search; numbered-wall clues force/forbid their remaining neighbors
 * whenever the count is already decided.
 */
function solveAkari(puzzle) {
    const n = puzzle.n;
    const walls = wallMap(puzzle);
    const open = openCells(puzzle);
    const openSet = new Set(open);
    const numberedWalls = puzzle.walls.filter((wall) => wall.clue != null);
    const wallNeighbors = new Map();
    for (const wall of numberedWalls) {
        wallNeighbors.set(wall.cell, adjacentCells(wall.cell, n).filter((c) => openSet.has(c)));
    }
    const decided = new Map();
    const bulbs = new Set();
    const isLit = (cell) => {
        if (bulbs.has(cell))
            return true;
        for (const b of bulbs)
            if (bulbSeesBulb(cell, b, puzzle, walls))
                return true;
        return false;
    };
    function propagate() {
        const newlyDecided = new Map();
        let changed = true;
        while (changed) {
            changed = false;
            for (const wall of numberedWalls) {
                const neighbors = wallNeighbors.get(wall.cell);
                let bulbCount = 0;
                const undecided = [];
                for (const c of neighbors) {
                    if (decided.get(c) === true)
                        bulbCount++;
                    else if (!decided.has(c))
                        undecided.push(c);
                }
                if (bulbCount > wall.clue)
                    return { ok: false, newlyDecided };
                if (undecided.length === 0)
                    continue;
                if (bulbCount === wall.clue) {
                    for (const c of undecided) {
                        decided.set(c, false);
                        newlyDecided.set(c, false);
                    }
                    changed = true;
                }
                else if (bulbCount + undecided.length === wall.clue) {
                    for (const c of undecided) {
                        if (isLit(c))
                            return { ok: false, newlyDecided };
                        decided.set(c, true);
                        bulbs.add(c);
                        newlyDecided.set(c, true);
                    }
                    changed = true;
                }
            }
        }
        return { ok: true, newlyDecided };
    }
    const undo = (newlyDecided) => {
        for (const [c, val] of newlyDecided) {
            decided.delete(c);
            if (val)
                bulbs.delete(c);
        }
    };
    function backtrack(startIdx) {
        let idx = startIdx;
        while (idx < open.length && decided.has(open[idx]))
            idx++;
        if (idx >= open.length) {
            if (!open.every((c) => isLit(c)))
                return false;
            for (const wall of numberedWalls) {
                const count = wallNeighbors.get(wall.cell).filter((c) => decided.get(c) === true).length;
                if (count !== wall.clue)
                    return false;
            }
            return true;
        }
        const cell = open[idx];
        const options = isLit(cell) ? [false] : [true, false];
        for (const placeBulb of options) {
            decided.set(cell, placeBulb);
            if (placeBulb)
                bulbs.add(cell);
            const { ok, newlyDecided } = propagate();
            if (ok && backtrack(idx + 1))
                return true;
            undo(newlyDecided);
            decided.delete(cell);
            if (placeBulb)
                bulbs.delete(cell);
        }
        return false;
    }
    const initial = propagate();
    if (!initial.ok)
        return null;
    if (!backtrack(0)) {
        undo(initial.newlyDecided);
        return null;
    }
    return new Set(bulbs);
}
function lightingCue(walls, conflicts, remaining) {
    if (conflicts.size)
        return 'Two bulbs face each other. Remove one.';
    const over = walls.find(w => w.over);
    if (over)
        return 'Too many bulbs beside the ' + over.clue + ' wall.';
    const short = walls.find(w => !w.satisfied);
    if (remaining === 0 && short)
        return 'Check the ' + short.clue + ' wall. It needs more bulbs.';
    if (remaining === 0)
        return 'All lights in place!';
    return remaining === 1 ? 'One square left to light.' : remaining + ' unlit squares · Walls stop light.';
}
return exports
})();
globalThis.binairo = (()=>{
const exports = {}
"use strict";
/**
 * engine.ts -- Binairo (Takuzu) pure logic. No React.
 *
 * Fill an N×N grid (N even) with two values so that: each row and column has
 * equal counts of each value, no three of the same value sit in a line, and no
 * two rows (or two columns) are identical. Puzzles are dug from a full random
 * solution, removing cells only while a backtracking solver confirms the answer
 * stays unique.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.EMPTY = exports.MODE_CONFIG = void 0;
exports.binairoHint = binairoHint;
exports.countSolutions = countSolutions;
exports.generate = generate;
exports.validate = validate;
exports.MODE_CONFIG = {
    easy: { n: 6, label: 'Easy' },
    classic: { n: 8, label: 'Classic' },
    hard: { n: 10, label: 'Hard' },
    expert: { n: 12, label: 'Expert' },
};
exports.EMPTY = -1;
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
function getRow(grid, n, r) {
    return grid.slice(r * n, r * n + n);
}
function getCol(grid, n, c) {
    const out = [];
    for (let r = 0; r < n; r += 1)
        out.push(grid[r * n + c]);
    return out;
}
function lineComplete(line) {
    return line.every((v) => v !== exports.EMPTY);
}
function sameLine(a, b) {
    return a.every((v, i) => v === b[i]);
}
/** Whether placing v at `cell` keeps all partial constraints intact. */
function canPlace(grid, n, cell, v) {
    const r = rowOf(cell, n);
    const c = colOf(cell, n);
    grid[cell] = v;
    let ok = true;
    // No three-in-a-row through (r,c), horizontally.
    for (let s = Math.max(0, c - 2); s <= Math.min(n - 3, c) && ok; s += 1) {
        if (grid[r * n + s] === v && grid[r * n + s + 1] === v && grid[r * n + s + 2] === v)
            ok = false;
    }
    // Vertically.
    for (let s = Math.max(0, r - 2); s <= Math.min(n - 3, r) && ok; s += 1) {
        if (grid[(s) * n + c] === v && grid[(s + 1) * n + c] === v && grid[(s + 2) * n + c] === v)
            ok = false;
    }
    if (ok) {
        // Balance: neither value may exceed n/2 in a row or column.
        const half = n / 2;
        const row = getRow(grid, n, r);
        const col = getCol(grid, n, c);
        if (row.filter((x) => x === v).length > half)
            ok = false;
        else if (col.filter((x) => x === v).length > half)
            ok = false;
        else {
            // No duplicate completed rows/columns.
            if (lineComplete(row)) {
                for (let rr = 0; rr < n && ok; rr += 1) {
                    if (rr !== r) {
                        const other = getRow(grid, n, rr);
                        if (lineComplete(other) && sameLine(row, other))
                            ok = false;
                    }
                }
            }
            if (ok && lineComplete(col)) {
                for (let cc = 0; cc < n && ok; cc += 1) {
                    if (cc !== c) {
                        const other = getCol(grid, n, cc);
                        if (lineComplete(other) && sameLine(col, other))
                            ok = false;
                    }
                }
            }
        }
    }
    grid[cell] = exports.EMPTY;
    return ok;
}
// There are only 208 balanced, triple-free lines at the largest size (12).
// Cache patterns by size, never a player's marks or a particular answer.
const patterns = new Map();
function linePatterns(n) {
    const cached = patterns.get(n);
    if (cached)
        return cached;
    const lines = [];
    for (let mask = 0; mask < 2 ** n; mask++) {
        const line = Array.from({ length: n }, (_, i) => (mask >> i) & 1);
        if (line.reduce((sum, value) => sum + value, 0) !== n / 2)
            continue;
        if (line.some((v, i) => i > 1 && v === line[i - 1] && v === line[i - 2]))
            continue;
        lines.push(line);
    }
    patterns.set(n, lines);
    return lines;
}
function binairoHint(board, puzzle) {
    const { n, solution } = puzzle;
    const wrong = board.findIndex((value, i) => value !== exports.EMPTY && value !== solution[i]);
    const describe = (index, reason, value, reveal = false) => ({
        index, value, reveal, message: `Row ${rowOf(index, n) + 1}, column ${colOf(index, n) + 1} = ${value}. ${reason}`,
    });
    if (wrong >= 0)
        return describe(wrong, 'Correction from the solution.', solution[wrong], true);
    const empty = board.indexOf(exports.EMPTY);
    if (empty < 0)
        return null;
    for (let i = empty; i < board.length; i++) {
        if (board[i] !== exports.EMPTY)
            continue;
        for (const axis of ['row', 'column']) {
            const line = axis === 'row' ? getRow(board, n, rowOf(i, n)) : getCol(board, n, colOf(i, n));
            const pos = axis === 'row' ? colOf(i, n) : rowOf(i, n);
            for (const value of [0, 1]) {
                line[pos] = value;
                for (let start = Math.max(0, pos - 2); start <= Math.min(n - 3, pos); start++) {
                    if (line.slice(start, start + 3).every(v => v === value)) {
                        return describe(i, `A ${value} would make three in a line along this ${axis}.`, 1 - value);
                    }
                }
                if (line.filter(v => v === value).length > n / 2) {
                    return describe(i, `This ${axis} already has ${n / 2} ${value === 0 ? 'zeros' : 'ones'}.`, 1 - value);
                }
                if (lineComplete(line))
                    for (let j = 0; j < n; j++) {
                        const other = axis === 'row' ? getRow(board, n, j) : getCol(board, n, j);
                        if (sameLine(line, other))
                            return describe(i, `A ${value} would duplicate ${axis} ${j + 1}.`, 1 - value);
                    }
            }
        }
    }
    // Some lines force a cell even though neither adjacent pair is filled.
    const domains = [];
    for (const axis of ['row', 'column']) {
        const read = axis === 'row' ? getRow : getCol;
        const all = Array.from({ length: n }, (_, i) => read(board, n, i));
        const complete = all.filter(lineComplete);
        const available = linePatterns(n).filter(line => !complete.some(done => sameLine(done, line)));
        for (const [i, line] of all.entries()) {
            if (lineComplete(line)) {
                domains.push([line]);
                continue;
            }
            const options = available.filter(candidate => line.every((v, j) => v === exports.EMPTY || candidate[j] === v));
            domains.push(options);
            if (!options.length)
                continue;
            const j = line.findIndex((v, k) => v === exports.EMPTY && options.every(option => option[k] === options[0][k]));
            if (j < 0)
                continue;
            const index = axis === 'row' ? i * n + j : j * n + i;
            return describe(index, `Every legal pattern for ${axis} ${i + 1} puts ${options[0][j]} here.`, options[0][j]);
        }
    }
    // Propagate one hypothetical mark across intersecting lines. A bounded
    // search that runs out of work returns no conclusion, never a false proof.
    let budget = 25000;
    const contradiction = (cell, trial) => {
        const test = [...board];
        test[cell] = trial;
        const pending = new Set([rowOf(cell, n), n + colOf(cell, n)]);
        const propagated = new Set();
        while (pending.size && budget > 0) {
            const id = pending.values().next().value;
            pending.delete(id);
            const at = (j) => id < n ? id * n + j : j * n + id - n;
            budget -= domains[id].length;
            const possible = domains[id].filter(line => {
                if (!line.every((v, j) => test[at(j)] === exports.EMPTY || test[at(j)] === v))
                    return false;
                const start = id < n ? 0 : n;
                for (let other = start; other < start + n; other++) {
                    if (id === other)
                        continue;
                    if (line.every((v, j) => test[other < n ? other * n + j : j * n + other - n] === v))
                        return false;
                }
                return true;
            });
            if (!possible.length)
                return id < n ? `row ${id + 1}` : `column ${id - n + 1}`;
            for (let j = 0; j < n; j++) {
                if (test[at(j)] !== exports.EMPTY || !possible.every(line => line[j] === possible[0][j]))
                    continue;
                test[at(j)] = possible[0][j];
                pending.add(id < n ? j + n : j);
            }
            if (possible.length === 1 && !propagated.has(id)) {
                // A completed line rules out its pattern in every parallel line.
                propagated.add(id);
                const start = id < n ? 0 : n;
                for (let other = start; other < start + n; other++) {
                    if (other !== id && !propagated.has(other))
                        pending.add(other);
                }
            }
        }
        return null;
    };
    for (let i = empty; i < board.length && budget > 0; i++) {
        if (board[i] !== exports.EMPTY)
            continue;
        for (const trial of [0, 1]) {
            const blocked = contradiction(i, trial);
            if (blocked)
                return describe(i, `A ${trial} forces a chain that leaves no legal pattern for ${blocked}.`, 1 - trial);
        }
    }
    return describe(empty, 'Answer revealed from the solution.', solution[empty], true);
}
function firstEmpty(grid) {
    return grid.indexOf(exports.EMPTY);
}
/** Count solutions up to `limit`, with a node budget. */
function countSolutions(start, n, limit = 2) {
    const grid = [...start];
    let count = 0;
    let nodes = 0;
    let exhausted = false;
    const CAP = 120000;
    const bt = () => {
        if (count >= limit || exhausted)
            return;
        if (nodes++ >= CAP) {
            exhausted = true;
            return;
        }
        const cell = firstEmpty(grid);
        if (cell === -1) {
            count += 1;
            return;
        }
        for (const v of [0, 1]) {
            if (canPlace(grid, n, cell, v)) {
                grid[cell] = v;
                bt();
                grid[cell] = exports.EMPTY;
                if (count >= limit)
                    return;
            }
        }
    };
    bt();
    // Reaching the search cap is inconclusive. Return the limit so callers can
    // never mistake an interrupted search for proof that a puzzle is unique.
    return exhausted ? limit : count;
}
function generateSolution(n) {
    const grid = new Array(n * n).fill(exports.EMPTY);
    let nodes = 0;
    const CAP = 200000;
    const fill = () => {
        if (nodes++ > CAP)
            return false;
        const cell = firstEmpty(grid);
        if (cell === -1)
            return true;
        for (const v of shuffle([0, 1])) {
            if (canPlace(grid, n, cell, v)) {
                grid[cell] = v;
                if (fill())
                    return true;
                grid[cell] = exports.EMPTY;
            }
        }
        return false;
    };
    return fill() ? grid : null;
}
function generate(n) {
    let solution = generateSolution(n);
    for (let retry = 0; retry < 5 && !solution; retry += 1)
        solution = generateSolution(n);
    if (!solution)
        throw new Error(`Could not generate a valid ${n}x${n} Binairo solution`);
    const sol = solution;
    const puzzle = [...sol];
    // Dig holes in random order, keeping a unique solution at every step.
    for (const cell of shuffle([...Array(n * n).keys()])) {
        const saved = puzzle[cell];
        puzzle[cell] = exports.EMPTY;
        if (countSolutions(puzzle, n, 2) !== 1)
            puzzle[cell] = saved;
    }
    return { n, puzzle, solution: sol };
}
function validate(board, n) {
    const errors = new Set();
    let conflict = '';
    const half = n / 2;
    // Three-in-a-row (horizontal + vertical) among filled cells.
    for (let r = 0; r < n; r += 1) {
        for (let c = 0; c < n; c += 1) {
            const v = board[r * n + c];
            if (v === exports.EMPTY)
                continue;
            if (c <= n - 3 && board[r * n + c + 1] === v && board[r * n + c + 2] === v) {
                conflict = 'Three identical shapes in a line';
                errors.add(r * n + c);
                errors.add(r * n + c + 1);
                errors.add(r * n + c + 2);
            }
            if (r <= n - 3 && board[(r + 1) * n + c] === v && board[(r + 2) * n + c] === v) {
                conflict = 'Three identical shapes in a line';
                errors.add(r * n + c);
                errors.add((r + 1) * n + c);
                errors.add((r + 2) * n + c);
            }
        }
    }
    // Over-balance: too many of one value in a row/column.
    for (let r = 0; r < n; r += 1) {
        const row = getRow(board, n, r);
        if (row.filter((v) => v === 0).length > half || row.filter((v) => v === 1).length > half) {
            conflict || (conflict = 'Row ' + (r + 1) + ' needs equal counts');
            for (let c = 0; c < n; c += 1)
                if (board[r * n + c] !== exports.EMPTY)
                    errors.add(r * n + c);
        }
    }
    for (let c = 0; c < n; c += 1) {
        const col = getCol(board, n, c);
        if (col.filter((v) => v === 0).length > half || col.filter((v) => v === 1).length > half) {
            conflict || (conflict = 'Column ' + (c + 1) + ' needs equal counts');
            for (let r = 0; r < n; r += 1)
                if (board[r * n + c] !== exports.EMPTY)
                    errors.add(r * n + c);
        }
    }
    // Duplicate completed rows / columns.
    for (let a = 0; a < n; a += 1) {
        const ra = getRow(board, n, a);
        const ca = getCol(board, n, a);
        for (let b = a + 1; b < n; b += 1) {
            if (lineComplete(ra) && sameLine(ra, getRow(board, n, b))) {
                conflict || (conflict = 'Rows ' + (a + 1) + ' and ' + (b + 1) + ' match');
                for (let c = 0; c < n; c += 1) {
                    errors.add(a * n + c);
                    errors.add(b * n + c);
                }
            }
            if (lineComplete(ca) && sameLine(ca, getCol(board, n, b))) {
                conflict || (conflict = 'Columns ' + (a + 1) + ' and ' + (b + 1) + ' match');
                for (let r = 0; r < n; r += 1) {
                    errors.add(r * n + a);
                    errors.add(r * n + b);
                }
            }
        }
    }
    const solved = board.every((v) => v !== exports.EMPTY) && errors.size === 0;
    return { solved, errors, conflict };
}
return exports
})();
globalThis.packs = {"star-battle":[{"id":"star-easy-01","title":"Easy 1","mode":"easy","n":6,"starsPerLine":1,"region":[2,1,1,0,0,1,2,1,1,0,1,1,2,1,1,1,1,1,2,4,3,3,1,1,4,4,4,3,3,1,4,4,4,4,5,5],"solution":[4,8,12,21,25,35]},{"id":"star-easy-02","title":"Easy 2","mode":"easy","n":6,"starsPerLine":1,"region":[1,1,1,2,2,0,1,1,1,2,2,2,4,4,4,2,2,2,4,4,3,3,2,2,4,4,4,4,4,2,4,4,4,5,5,2],"solution":[5,7,16,20,24,33]},{"id":"star-easy-03","title":"Easy 3","mode":"easy","n":6,"starsPerLine":1,"region":[2,2,2,2,0,0,2,2,2,1,0,0,2,2,2,2,2,0,4,4,4,3,3,3,4,4,4,4,4,4,5,4,4,4,4,4],"solution":[5,9,13,22,26,30]},{"id":"star-easy-04","title":"Easy 4","mode":"easy","n":6,"starsPerLine":1,"region":[1,1,1,2,2,0,1,2,2,2,2,2,2,2,2,2,2,2,4,2,2,2,3,3,4,4,4,4,5,5,4,4,4,5,5,5],"solution":[5,6,14,22,25,33]},{"id":"star-easy-05","title":"Easy 5","mode":"easy","n":6,"starsPerLine":1,"region":[0,0,0,2,2,1,3,3,2,2,2,1,3,3,4,2,2,4,3,3,4,2,2,4,3,3,4,4,4,4,3,3,4,4,5,5],"solution":[1,11,15,18,26,34]},{"id":"star-easy-06","title":"Easy 6","mode":"easy","n":6,"starsPerLine":1,"region":[1,1,1,0,0,2,1,1,2,2,2,2,1,1,2,2,2,2,1,1,2,2,3,3,4,4,2,2,3,3,4,4,4,4,4,5],"solution":[3,6,14,22,25,35]},{"id":"star-easy-07","title":"Easy 7","mode":"easy","n":6,"starsPerLine":1,"region":[3,0,0,0,0,1,3,0,0,0,0,1,3,2,2,4,4,4,3,3,4,4,4,4,3,3,4,4,4,4,5,5,4,4,4,4],"solution":[3,11,14,18,28,31]},{"id":"star-easy-08","title":"Easy 8","mode":"easy","n":6,"starsPerLine":1,"region":[0,0,0,1,1,1,0,4,1,1,1,3,2,4,1,4,4,3,4,4,4,4,4,3,4,4,4,4,4,4,4,4,4,4,5,5],"solution":[1,9,12,23,26,34]},{"id":"star-easy-09","title":"Easy 9","mode":"easy","n":6,"starsPerLine":1,"region":[1,1,1,1,1,0,1,1,1,1,2,0,4,1,1,2,2,2,4,4,3,2,2,2,4,4,4,5,2,5,4,4,5,5,5,5],"solution":[5,7,16,20,24,33]},{"id":"star-easy-10","title":"Easy 10","mode":"easy","n":6,"starsPerLine":1,"region":[1,0,0,0,1,1,1,1,1,1,1,1,1,1,1,4,4,2,1,3,1,4,4,2,1,5,5,4,4,4,1,5,5,4,4,4],"solution":[3,6,17,19,28,32]},{"id":"star-easy-11","title":"Easy 11","mode":"easy","n":6,"starsPerLine":1,"region":[3,1,1,1,0,2,3,3,1,1,2,2,3,3,2,2,2,2,3,3,3,2,4,2,3,3,4,4,4,4,5,3,3,4,4,4],"solution":[4,8,17,19,27,30]},{"id":"star-easy-12","title":"Easy 12","mode":"easy","n":6,"starsPerLine":1,"region":[0,0,1,1,1,1,4,0,2,1,1,1,4,4,2,2,2,2,4,2,2,2,3,2,4,5,5,5,5,2,4,5,5,5,5,5],"solution":[1,11,14,22,24,33]},{"id":"extra-easy-55","title":"Easy 55","mode":"easy","n":6,"starsPerLine":1,"region":[1,1,0,0,2,2,1,1,1,2,2,2,1,1,2,2,2,2,3,3,3,2,2,2,3,3,3,2,2,4,5,3,3,3,4,4],"solution":[3,7,16,20,29,30]},{"id":"extra-easy-56","title":"Easy 56","mode":"easy","n":6,"starsPerLine":1,"region":[2,2,0,0,0,1,2,1,1,1,1,1,2,2,3,3,3,3,2,3,3,3,3,3,4,3,3,3,3,3,4,3,3,3,3,5],"solution":[2,10,13,21,24,35]},{"id":"extra-easy-57","title":"Easy 57","mode":"easy","n":6,"starsPerLine":1,"region":[1,1,1,0,0,0,1,1,1,1,0,0,1,1,1,1,2,0,1,1,3,2,2,2,4,4,5,5,5,2,5,5,5,5,5,2],"solution":[5,7,16,20,24,33]},{"id":"extra-easy-58","title":"Easy 58","mode":"easy","n":6,"starsPerLine":1,"region":[0,2,2,1,1,1,2,2,2,1,1,1,2,2,2,1,3,1,2,3,3,3,3,3,2,5,5,3,3,4,5,5,5,3,3,3],"solution":[0,10,13,21,29,32]},{"id":"extra-easy-59","title":"Easy 59","mode":"easy","n":6,"starsPerLine":1,"region":[1,0,0,0,3,3,1,1,0,0,3,3,1,1,0,2,3,3,4,4,4,3,3,3,4,4,4,5,5,3,4,4,4,4,5,5],"solution":[2,6,15,23,25,34]},{"id":"extra-easy-60","title":"Easy 60","mode":"easy","n":6,"starsPerLine":1,"region":[1,1,1,0,0,0,1,1,1,1,0,2,3,3,1,1,2,2,3,3,4,4,2,2,4,3,4,4,4,2,4,4,4,4,5,2],"solution":[3,7,17,18,26,34]},{"id":"extra-easy-61","title":"Easy 61","mode":"easy","n":6,"starsPerLine":1,"region":[2,1,1,1,1,0,2,2,2,1,1,1,2,3,3,4,4,4,2,3,3,3,4,4,2,3,3,3,4,4,5,5,3,3,4,4],"solution":[5,9,12,20,28,31]},{"id":"extra-easy-62","title":"Easy 62","mode":"easy","n":6,"starsPerLine":1,"region":[0,0,2,1,1,1,2,2,2,1,1,1,2,3,3,1,3,4,5,3,3,3,3,4,5,5,3,3,3,4,5,5,5,4,4,4],"solution":[1,10,12,21,29,32]},{"id":"extra-easy-63","title":"Easy 63","mode":"easy","n":6,"starsPerLine":1,"region":[3,0,2,2,2,1,3,2,2,2,1,1,3,3,3,2,2,2,3,3,3,4,2,4,3,3,3,4,4,4,3,3,5,5,4,4],"solution":[1,11,15,18,28,32]},{"id":"extra-easy-64","title":"Easy 64","mode":"easy","n":6,"starsPerLine":1,"region":[0,0,1,1,1,1,2,0,1,1,1,1,2,2,2,2,1,1,2,2,3,5,1,4,2,2,5,5,5,4,2,2,2,5,5,4],"solution":[1,10,12,20,29,33]},{"id":"extra-easy-65","title":"Easy 65","mode":"easy","n":6,"starsPerLine":1,"region":[1,1,1,1,1,0,1,1,1,1,1,1,2,1,1,1,1,3,2,4,3,3,3,3,4,4,3,3,3,5,4,4,3,3,5,5],"solution":[5,8,12,21,25,34]},{"id":"extra-easy-66","title":"Easy 66","mode":"easy","n":6,"starsPerLine":1,"region":[3,3,2,0,1,1,3,3,2,1,1,1,3,3,2,1,1,1,3,3,4,1,1,1,5,4,4,4,4,4,5,5,5,4,4,4],"solution":[3,11,14,18,28,31]}],"tents":[{"id":"e1","n":5,"trees":[5,13,16,17],"tents":[11,8,0,22]},{"id":"e2","n":5,"trees":[6,13,15,7],"tents":[11,20,8,18]},{"id":"e3","n":5,"trees":[21,12,10,4],"tents":[17,3,5,20]},{"id":"e4","n":5,"trees":[8,14,16,20],"tents":[11,9,19,21]},{"id":"e5","n":5,"trees":[2,13,9,15],"tents":[4,10,7,18]},{"id":"e6","n":5,"trees":[5,10,15,22],"tents":[0,20,11,23]},{"id":"e7","n":5,"trees":[3,20,0,17],"tents":[15,1,4,18]},{"id":"e8","n":5,"trees":[9,21,7,15],"tents":[10,2,22,4]},{"id":"e9","n":5,"trees":[6,10,20,3],"tents":[4,5,15,7]},{"id":"e10","n":5,"trees":[11,15,20,4],"tents":[21,3,10,12]},{"id":"e11","n":5,"trees":[14,17,15,13],"tents":[22,19,8,20]},{"id":"e12","n":5,"trees":[10,2,24,5],"tents":[7,0,23,15]},{"id":"e13","n":5,"trees":[12,1,3,7],"tents":[0,13,2,4]},{"id":"e14","n":5,"trees":[23,24,6,13],"tents":[11,8,19,22]},{"id":"e15","n":5,"trees":[5,18,11,12],"tents":[10,17,0,7]},{"id":"e16","n":5,"trees":[1,13,4,17],"tents":[3,18,6,16]},{"id":"e17","n":5,"trees":[11,12,3,22],"tents":[2,21,10,13]},{"id":"e18","n":5,"trees":[4,1,11,9],"tents":[3,14,10,0]},{"id":"e19","n":5,"trees":[22,21,24,12],"tents":[7,17,19,20]},{"id":"e20","n":5,"trees":[23,19,16,22],"tents":[14,11,21,24]},{"id":"plus-4","n":5,"trees":[23,19,12,14],"tents":[13,24,11,22]},{"id":"plus-7","n":5,"trees":[23,7,20,15],"tents":[12,10,24,21]},{"id":"plus-10","n":5,"trees":[4,18,22,7],"tents":[9,6,17,19]},{"id":"plus-5","n":5,"trees":[1,15,22,18],"tents":[20,19,2,17]}],"shikaku":[{"id":"e1","n":5,"clues":[{"cell":0,"area":1},{"cell":5,"area":1},{"cell":7,"area":4},{"cell":10,"area":2},{"cell":20,"area":1},{"cell":22,"area":6},{"cell":24,"area":10}]},{"id":"e2","n":5,"clues":[{"cell":0,"area":1},{"cell":5,"area":1},{"cell":10,"area":1},{"cell":15,"area":2},{"cell":18,"area":12},{"cell":19,"area":4},{"cell":21,"area":4}]},{"id":"e3","n":5,"clues":[{"cell":0,"area":10},{"cell":2,"area":1},{"cell":4,"area":5},{"cell":7,"area":1},{"cell":12,"area":1},{"cell":17,"area":2},{"cell":23,"area":5}]},{"id":"e4","n":5,"clues":[{"cell":0,"area":1},{"cell":4,"area":12},{"cell":5,"area":1},{"cell":10,"area":1},{"cell":18,"area":8},{"cell":19,"area":1},{"cell":24,"area":1}]},{"id":"e5","n":5,"clues":[{"cell":2,"area":10},{"cell":4,"area":5},{"cell":6,"area":4},{"cell":10,"area":1},{"cell":11,"area":3},{"cell":15,"area":1},{"cell":20,"area":1}]},{"id":"e6","n":5,"clues":[{"cell":0,"area":5},{"cell":2,"area":12},{"cell":6,"area":2},{"cell":21,"area":3},{"cell":22,"area":1},{"cell":23,"area":1},{"cell":24,"area":1}]},{"id":"e7","n":5,"clues":[{"cell":2,"area":1},{"cell":6,"area":4},{"cell":7,"area":1},{"cell":8,"area":4},{"cell":10,"area":10},{"cell":20,"area":1},{"cell":21,"area":4}]},{"id":"e8","n":5,"clues":[{"cell":0,"area":1},{"cell":1,"area":16},{"cell":5,"area":2},{"cell":15,"area":1},{"cell":20,"area":1},{"cell":21,"area":2},{"cell":23,"area":2}]},{"id":"e9","n":5,"clues":[{"cell":0,"area":1},{"cell":1,"area":6},{"cell":5,"area":2},{"cell":9,"area":2},{"cell":14,"area":12},{"cell":15,"area":1},{"cell":20,"area":1}]},{"id":"e10","n":5,"clues":[{"cell":0,"area":5},{"cell":5,"area":15},{"cell":20,"area":1},{"cell":21,"area":1},{"cell":22,"area":1},{"cell":23,"area":1},{"cell":24,"area":1}]},{"id":"e11","n":5,"clues":[{"cell":1,"area":3},{"cell":12,"area":3},{"cell":14,"area":6},{"cell":16,"area":4},{"cell":20,"area":5},{"cell":21,"area":1},{"cell":22,"area":3}]},{"id":"e12","n":5,"clues":[{"cell":0,"area":1},{"cell":1,"area":1},{"cell":2,"area":15},{"cell":6,"area":1},{"cell":11,"area":3},{"cell":15,"area":3},{"cell":20,"area":1}]},{"id":"e13","n":5,"clues":[{"cell":0,"area":5},{"cell":5,"area":1},{"cell":6,"area":1},{"cell":9,"area":6},{"cell":10,"area":2},{"cell":15,"area":5},{"cell":20,"area":5}]},{"id":"e14","n":5,"clues":[{"cell":0,"area":5},{"cell":5,"area":5},{"cell":13,"area":4},{"cell":14,"area":1},{"cell":17,"area":4},{"cell":18,"area":4},{"cell":20,"area":2}]},{"id":"e15","n":5,"clues":[{"cell":0,"area":1},{"cell":1,"area":1},{"cell":4,"area":3},{"cell":5,"area":4},{"cell":6,"area":2},{"cell":16,"area":2},{"cell":24,"area":12}]},{"id":"e16","n":5,"clues":[{"cell":0,"area":2},{"cell":1,"area":2},{"cell":2,"area":1},{"cell":7,"area":1},{"cell":8,"area":2},{"cell":9,"area":2},{"cell":24,"area":15}]},{"id":"e17","n":5,"clues":[{"cell":4,"area":16},{"cell":15,"area":4},{"cell":20,"area":1},{"cell":21,"area":1},{"cell":22,"area":1},{"cell":23,"area":1},{"cell":24,"area":1}]},{"id":"e18","n":5,"clues":[{"cell":0,"area":2},{"cell":4,"area":8},{"cell":10,"area":1},{"cell":11,"area":4},{"cell":15,"area":1},{"cell":16,"area":8},{"cell":20,"area":1}]},{"id":"e19","n":5,"clues":[{"cell":0,"area":5},{"cell":9,"area":15},{"cell":20,"area":1},{"cell":21,"area":1},{"cell":22,"area":1},{"cell":23,"area":1},{"cell":24,"area":1}]},{"id":"e20","n":5,"clues":[{"cell":0,"area":8},{"cell":10,"area":1},{"cell":11,"area":2},{"cell":13,"area":1},{"cell":14,"area":3},{"cell":19,"area":2},{"cell":23,"area":8}]},{"id":"e21","n":5,"clues":[{"cell":0,"area":4},{"cell":2,"area":1},{"cell":3,"area":2},{"cell":7,"area":3},{"cell":10,"area":12},{"cell":14,"area":2},{"cell":24,"area":1}]},{"id":"e22","n":5,"clues":[{"cell":1,"area":10},{"cell":2,"area":1},{"cell":3,"area":1},{"cell":4,"area":1},{"cell":7,"area":3},{"cell":18,"area":6},{"cell":22,"area":3}]},{"id":"e23","n":5,"clues":[{"cell":0,"area":5},{"cell":6,"area":2},{"cell":11,"area":2},{"cell":19,"area":4},{"cell":21,"area":1},{"cell":22,"area":10},{"cell":24,"area":1}]},{"id":"e24","n":5,"clues":[{"cell":2,"area":9},{"cell":3,"area":2},{"cell":4,"area":2},{"cell":15,"area":1},{"cell":20,"area":1},{"cell":21,"area":4},{"cell":23,"area":6}]}],"akari":[{"id":"e1","n":5,"walls":[{"cell":10,"clue":2},{"cell":1,"clue":2},{"cell":21,"clue":0},{"cell":14,"clue":1},{"cell":22,"clue":0},{"cell":6,"clue":1},{"cell":17,"clue":0}]},{"id":"e2","n":5,"walls":[{"cell":23,"clue":1},{"cell":7,"clue":2},{"cell":9,"clue":2},{"cell":11,"clue":2},{"cell":0,"clue":2},{"cell":19,"clue":1},{"cell":3,"clue":2}]},{"id":"e3","n":5,"walls":[{"cell":11,"clue":2},{"cell":12,"clue":1},{"cell":21,"clue":3},{"cell":8,"clue":2},{"cell":17,"clue":2},{"cell":15,"clue":2},{"cell":23,"clue":1}]},{"id":"e4","n":5,"walls":[{"cell":10,"clue":1},{"cell":2,"clue":2},{"cell":13,"clue":2},{"cell":23,"clue":2},{"cell":0,"clue":2},{"cell":15,"clue":1},{"cell":14,"clue":0}]},{"id":"e5","n":5,"walls":[{"cell":18,"clue":1},{"cell":12,"clue":0},{"cell":21,"clue":1},{"cell":17,"clue":0},{"cell":15,"clue":1},{"cell":7,"clue":2},{"cell":22,"clue":1}]},{"id":"e6","n":5,"walls":[{"cell":19,"clue":0},{"cell":11,"clue":3},{"cell":3,"clue":1},{"cell":13,"clue":1},{"cell":8,"clue":0},{"cell":21,"clue":1},{"cell":7,"clue":2}]},{"id":"e7","n":5,"walls":[{"cell":24,"clue":0},{"cell":0,"clue":2},{"cell":7,"clue":2},{"cell":16,"clue":1},{"cell":13,"clue":3},{"cell":14,"clue":0},{"cell":19,"clue":1}]},{"id":"e8","n":5,"walls":[{"cell":10,"clue":1},{"cell":23,"clue":1},{"cell":24,"clue":0},{"cell":14,"clue":0},{"cell":15,"clue":1},{"cell":22,"clue":0},{"cell":6,"clue":2}]},{"id":"e9","n":5,"walls":[{"cell":7,"clue":2},{"cell":17,"clue":2},{"cell":5,"clue":0},{"cell":23,"clue":2},{"cell":19,"clue":1},{"cell":0,"clue":1},{"cell":10,"clue":1}]},{"id":"e10","n":5,"walls":[{"cell":1,"clue":1},{"cell":6,"clue":1},{"cell":19,"clue":0},{"cell":8,"clue":4},{"cell":2,"clue":2},{"cell":5,"clue":2},{"cell":12,"clue":2}]},{"id":"e11","n":5,"walls":[{"cell":6,"clue":2},{"cell":1,"clue":1},{"cell":2,"clue":1},{"cell":16,"clue":2},{"cell":9,"clue":1},{"cell":18,"clue":1},{"cell":3,"clue":1}]},{"id":"e12","n":5,"walls":[{"cell":9,"clue":0},{"cell":1,"clue":3},{"cell":11,"clue":1},{"cell":22,"clue":1},{"cell":16,"clue":1},{"cell":20,"clue":1},{"cell":19,"clue":1}]},{"id":"e13","n":5,"walls":[{"cell":8,"clue":2},{"cell":22,"clue":1},{"cell":1,"clue":2},{"cell":11,"clue":2},{"cell":2,"clue":1},{"cell":16,"clue":1},{"cell":23,"clue":1}]},{"id":"e14","n":5,"walls":[{"cell":9,"clue":2},{"cell":15,"clue":0},{"cell":13,"clue":2},{"cell":20,"clue":0},{"cell":12,"clue":2},{"cell":6,"clue":1},{"cell":1,"clue":2}]},{"id":"e15","n":5,"walls":[{"cell":7,"clue":0},{"cell":20,"clue":0},{"cell":12,"clue":3},{"cell":8,"clue":3},{"cell":21,"clue":0},{"cell":6,"clue":1},{"cell":2,"clue":1}]},{"id":"e16","n":5,"walls":[{"cell":22,"clue":0},{"cell":1,"clue":3},{"cell":14,"clue":2},{"cell":19,"clue":0},{"cell":4,"clue":1},{"cell":8,"clue":2},{"cell":24,"clue":0}]},{"id":"e17","n":5,"walls":[{"cell":23,"clue":1},{"cell":22,"clue":1},{"cell":1,"clue":3},{"cell":5,"clue":3},{"cell":12,"clue":2},{"cell":14,"clue":2},{"cell":8,"clue":2}]},{"id":"e18","n":5,"walls":[{"cell":17,"clue":0},{"cell":24,"clue":0},{"cell":15,"clue":1},{"cell":3,"clue":2},{"cell":8,"clue":1},{"cell":18,"clue":1},{"cell":1,"clue":3}]},{"id":"e19","n":5,"walls":[{"cell":18,"clue":0},{"cell":16,"clue":1},{"cell":3,"clue":1},{"cell":4,"clue":0},{"cell":1,"clue":3},{"cell":13,"clue":1},{"cell":9,"clue":1}]},{"id":"e20","n":5,"walls":[{"cell":0,"clue":0},{"cell":4,"clue":1},{"cell":8,"clue":1},{"cell":13,"clue":0},{"cell":18,"clue":1},{"cell":1,"clue":2},{"cell":5,"clue":2}]},{"id":"e21","n":5,"walls":[{"cell":12,"clue":2},{"cell":10,"clue":2},{"cell":15,"clue":1},{"cell":3,"clue":2},{"cell":6,"clue":3},{"cell":7,"clue":1},{"cell":0,"clue":2}]},{"id":"e22","n":5,"walls":[{"cell":23,"clue":2},{"cell":8,"clue":0},{"cell":13,"clue":1},{"cell":22,"clue":0},{"cell":1,"clue":3},{"cell":3,"clue":2},{"cell":14,"clue":0}]},{"id":"e23","n":5,"walls":[{"cell":6,"clue":1},{"cell":11,"clue":1},{"cell":19,"clue":1},{"cell":4,"clue":0},{"cell":3,"clue":0},{"cell":22,"clue":1},{"cell":13,"clue":1}]},{"id":"e24","n":5,"walls":[{"cell":8,"clue":0},{"cell":20,"clue":0},{"cell":2,"clue":0},{"cell":22,"clue":1},{"cell":5,"clue":3},{"cell":23,"clue":0},{"cell":3,"clue":1}]}],"binairo":[{"n":6,"puzzle":[1,-1,-1,0,-1,-1,-1,-1,-1,-1,-1,0,-1,0,-1,-1,-1,-1,1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,0,-1,-1,1,1,-1,-1],"solution":[1,1,0,0,1,0,1,1,0,1,0,0,0,0,1,0,1,1,1,0,0,1,0,1,0,1,1,0,1,0,0,0,1,1,0,1],"id":"b1"},{"n":6,"puzzle":[-1,-1,1,-1,1,-1,-1,0,-1,-1,-1,-1,-1,-1,-1,-1,-1,1,-1,1,-1,-1,0,-1,-1,-1,0,-1,-1,-1,-1,-1,-1,-1,-1,0],"solution":[0,0,1,0,1,1,1,0,1,0,1,0,0,1,0,1,0,1,0,1,1,0,0,1,1,0,0,1,1,0,1,1,0,1,0,0],"id":"b2"},{"n":6,"puzzle":[-1,-1,-1,1,-1,-1,-1,-1,0,-1,-1,-1,-1,0,-1,-1,0,-1,1,-1,-1,-1,-1,-1,-1,0,-1,-1,-1,0,-1,-1,-1,1,-1,-1],"solution":[1,0,1,1,0,0,0,1,0,0,1,1,0,0,1,1,0,1,1,1,0,0,1,0,1,0,1,0,1,0,0,1,0,1,0,1],"id":"b3"},{"n":6,"puzzle":[-1,1,-1,0,-1,-1,0,-1,0,-1,-1,-1,-1,-1,-1,1,-1,1,-1,-1,-1,-1,-1,-1,-1,0,-1,0,1,-1,-1,-1,-1,-1,-1,-1],"solution":[1,1,0,0,1,0,0,1,0,0,1,1,0,0,1,1,0,1,1,1,0,1,0,0,0,0,1,0,1,1,1,0,1,1,0,0],"id":"b4"},{"n":6,"puzzle":[-1,-1,-1,-1,-1,0,-1,-1,-1,1,-1,-1,-1,-1,-1,-1,0,0,-1,-1,0,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,1,1,-1,0],"solution":[1,1,0,0,1,0,0,0,1,1,0,1,1,1,0,1,0,0,0,1,0,0,1,1,0,0,1,0,1,1,1,0,1,1,0,0],"id":"b5"},{"n":6,"puzzle":[-1,1,-1,-1,-1,-1,-1,-1,1,-1,-1,-1,-1,0,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,1,-1,0,0,-1,0,-1,-1,-1,-1,-1],"solution":[1,1,0,0,1,0,0,1,1,0,1,0,1,0,0,1,0,1,1,0,0,1,1,0,0,1,1,0,0,1,0,0,1,1,0,1],"id":"b6"},{"n":6,"puzzle":[-1,-1,1,-1,0,-1,-1,-1,-1,-1,-1,1,-1,1,-1,0,-1,-1,1,-1,-1,-1,0,-1,1,-1,-1,-1,-1,1,-1,-1,-1,-1,-1,-1],"solution":[1,0,1,1,0,0,0,0,1,0,1,1,0,1,0,0,1,1,1,1,0,1,0,0,1,0,1,0,0,1,0,1,0,1,1,0],"id":"b7"},{"n":6,"puzzle":[-1,-1,-1,-1,-1,-1,-1,0,-1,-1,-1,-1,-1,-1,1,-1,-1,-1,-1,-1,-1,0,0,-1,-1,-1,-1,0,-1,-1,1,-1,-1,-1,-1,1],"solution":[0,1,1,0,1,0,1,0,0,1,1,0,0,0,1,1,0,1,0,1,1,0,0,1,1,1,0,0,1,0,1,0,0,1,0,1],"id":"b8"},{"n":6,"puzzle":[-1,-1,-1,-1,1,-1,-1,-1,1,-1,1,-1,0,-1,0,-1,-1,-1,-1,-1,-1,1,-1,1,-1,0,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1],"solution":[1,0,0,1,1,0,0,1,1,0,1,0,0,1,0,1,0,1,1,0,0,1,0,1,1,0,1,0,1,0,0,1,1,0,0,1],"id":"b9"},{"n":6,"puzzle":[1,-1,1,-1,-1,-1,-1,-1,-1,-1,-1,-1,1,-1,-1,-1,1,-1,-1,-1,-1,-1,-1,0,-1,-1,0,-1,-1,-1,1,-1,-1,-1,-1,-1],"solution":[1,0,1,0,1,0,0,1,1,0,0,1,1,0,0,1,1,0,0,1,1,0,1,0,0,1,0,1,0,1,1,0,0,1,0,1],"id":"b10"},{"n":6,"puzzle":[1,-1,-1,-1,-1,-1,-1,-1,-1,-1,1,-1,-1,-1,-1,-1,1,-1,0,0,-1,-1,-1,-1,-1,-1,-1,-1,1,1,-1,-1,1,-1,-1,-1],"solution":[1,1,0,1,0,0,0,0,1,0,1,1,1,1,0,0,1,0,0,0,1,1,0,1,0,1,0,0,1,1,1,0,1,1,0,0],"id":"b11"},{"n":6,"puzzle":[-1,-1,1,-1,1,1,-1,0,-1,-1,-1,-1,-1,-1,-1,-1,-1,0,-1,-1,-1,-1,1,-1,0,-1,0,-1,-1,-1,-1,-1,-1,1,-1,-1],"solution":[0,0,1,0,1,1,0,0,1,1,0,1,1,1,0,0,1,0,1,0,1,0,1,0,0,1,0,1,0,1,1,1,0,1,0,0],"id":"b12"},{"n":6,"puzzle":[-1,-1,-1,-1,0,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,1,-1,-1,-1,-1,0,-1,-1,-1,0,-1,0,1,-1,-1,0,-1,-1,-1,-1,-1],"solution":[1,1,0,1,0,0,1,0,1,0,1,0,0,0,1,1,0,1,1,1,0,0,1,0,0,1,0,1,0,1,0,0,1,0,1,1],"id":"b13"},{"n":6,"puzzle":[-1,-1,-1,-1,0,0,-1,-1,0,1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,1,-1,0,-1,0,-1,-1,-1,-1,-1,-1,-1,-1,0],"solution":[1,0,1,1,0,0,1,0,0,1,0,1,0,1,0,0,1,1,1,0,1,0,1,0,0,1,0,1,0,1,0,1,1,0,1,0],"id":"b14"},{"n":6,"puzzle":[-1,-1,-1,-1,-1,-1,-1,-1,0,0,-1,-1,-1,-1,0,-1,0,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,0,1,1,-1,0,-1,-1],"solution":[0,0,1,1,0,1,0,1,0,0,1,1,1,1,0,1,0,0,0,0,1,0,1,1,1,0,1,1,0,0,1,1,0,0,1,0],"id":"b15"},{"n":6,"puzzle":[-1,1,-1,-1,1,1,1,1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,0,-1,-1,0,-1,0,-1,-1,-1,-1,-1,-1,-1,1],"solution":[0,1,0,0,1,1,1,1,0,0,1,0,1,0,1,1,0,0,0,1,0,1,0,1,1,0,1,0,1,0,0,0,1,1,0,1],"id":"b16"},{"n":6,"puzzle":[-1,-1,0,-1,-1,-1,0,-1,-1,1,1,-1,-1,-1,-1,-1,0,-1,-1,1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,1,-1,-1,-1,-1,1],"solution":[0,1,0,0,1,1,0,1,0,1,1,0,1,0,1,1,0,0,0,1,1,0,0,1,1,0,0,1,1,0,1,0,1,0,0,1],"id":"b17"},{"n":6,"puzzle":[-1,-1,-1,-1,-1,-1,-1,-1,1,-1,-1,1,0,-1,0,0,-1,-1,-1,-1,-1,0,-1,-1,-1,1,-1,-1,-1,-1,-1,-1,-1,-1,1,-1],"solution":[1,0,1,1,0,0,0,0,1,1,0,1,0,1,0,0,1,1,1,0,1,0,1,0,0,1,0,1,0,1,1,1,0,0,1,0],"id":"b18"},{"n":6,"puzzle":[0,0,-1,-1,-1,-1,-1,-1,1,-1,-1,1,-1,1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,0,-1,-1,1,-1,-1,-1,-1,-1,-1,0,-1],"solution":[0,0,1,0,1,1,0,0,1,1,0,1,1,1,0,0,1,0,1,0,1,0,1,0,0,1,0,1,0,1,1,1,0,1,0,0],"id":"b19"},{"n":6,"puzzle":[-1,-1,1,-1,0,-1,-1,-1,1,1,-1,1,-1,-1,-1,-1,-1,-1,-1,-1,1,-1,-1,-1,-1,-1,-1,-1,-1,-1,0,-1,-1,-1,-1,0],"solution":[1,0,1,0,0,1,0,0,1,1,0,1,1,1,0,0,1,0,1,0,1,0,1,0,0,1,0,1,0,1,0,1,0,1,1,0],"id":"b20"},{"n":6,"puzzle":[-1,1,1,-1,0,-1,-1,-1,1,-1,-1,-1,1,-1,-1,1,1,-1,-1,0,-1,0,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1],"solution":[0,1,1,0,0,1,0,1,1,0,1,0,1,0,0,1,1,0,1,0,1,0,0,1,0,1,0,1,1,0,1,0,0,1,0,1],"id":"b21"},{"n":6,"puzzle":[-1,-1,0,0,-1,0,-1,-1,-1,-1,-1,0,-1,-1,-1,-1,1,-1,-1,1,1,-1,-1,-1,-1,-1,-1,-1,-1,1,-1,-1,-1,-1,-1,-1],"solution":[1,1,0,0,1,0,1,1,0,1,0,0,0,0,1,0,1,1,0,1,1,0,1,0,1,0,0,1,0,1,0,0,1,1,0,1],"id":"b22"},{"n":6,"puzzle":[-1,-1,-1,-1,-1,-1,-1,-1,1,-1,-1,-1,-1,0,-1,0,0,-1,-1,-1,-1,0,-1,-1,0,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1],"solution":[0,1,0,1,1,0,0,0,1,1,0,1,1,0,1,0,0,1,1,1,0,0,1,0,0,1,0,1,0,1,1,0,1,0,1,0],"id":"b23"},{"n":6,"puzzle":[-1,0,-1,-1,-1,1,-1,1,-1,-1,-1,-1,0,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,1,-1,-1,1,-1,-1,-1,-1,-1,1,-1,-1,-1],"solution":[1,0,0,1,0,1,1,1,0,0,1,0,0,0,1,0,1,1,0,1,0,1,0,1,1,0,1,1,0,0,0,1,1,0,1,0],"id":"b24"}]};
