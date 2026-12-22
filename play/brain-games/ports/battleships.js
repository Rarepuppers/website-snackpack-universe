// Generated from apps/snackpack-brain-games-vol-3/components/games/battleships/engine.ts by scripts/sync-brain-web-ports.cjs
function neighbors4(cell, n) {
    const r = Math.floor(cell / n);
    const c = cell % n;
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
function neighborDiag(cell, n) {
    const r = Math.floor(cell / n);
    const c = cell % n;
    const out = [];
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr >= 0 && rr < n && cc >= 0 && cc < n)
            out.push(rr * n + cc);
    }
    return out;
}
function components(cells, n) {
    const remaining = new Set(cells);
    const out = [];
    while (remaining.size) {
        const start = remaining.values().next().value;
        const queue = [start];
        const comp = [];
        remaining.delete(start);
        for (let i = 0; i < queue.length; i++) {
            const cell = queue[i];
            comp.push(cell);
            for (const next of neighbors4(cell, n)) {
                if (remaining.has(next)) {
                    remaining.delete(next);
                    queue.push(next);
                }
            }
        }
        out.push(comp);
    }
    return out;
}
function isStraightShip(comp, n) {
    if (comp.length === 1)
        return true;
    const rows = new Set(comp.map((cell) => Math.floor(cell / n)));
    const cols = new Set(comp.map((cell) => cell % n));
    if (rows.size !== 1 && cols.size !== 1)
        return false;
    const sorted = [...comp].sort((a, b) => a - b);
    const step = rows.size === 1 ? 1 : n;
    for (let i = 1; i < sorted.length; i++)
        if (sorted[i] - sorted[i - 1] !== step)
            return false;
    return true;
}
export function validateBattleships(puzzle, marks) {
    const shipCells = new Set();
    for (let cell = 0; cell < puzzle.n * puzzle.n; cell++)
        if (marks[cell] === 'ship')
            shipCells.add(cell);
    const rowCounts = Array(puzzle.n).fill(0);
    const colCounts = Array(puzzle.n).fill(0);
    shipCells.forEach((cell) => {
        rowCounts[Math.floor(cell / puzzle.n)]++;
        colCounts[cell % puzzle.n]++;
    });
    const invalidShipCells = new Set();
    const comps = components(shipCells, puzzle.n);
    const fleetFound = [];
    for (const comp of comps) {
        if (!isStraightShip(comp, puzzle.n))
            comp.forEach((cell) => invalidShipCells.add(cell));
        fleetFound.push(comp.length);
    }
    for (const cell of shipCells) {
        for (const diag of neighborDiag(cell, puzzle.n)) {
            if (shipCells.has(diag)) {
                invalidShipCells.add(cell);
                invalidShipCells.add(diag);
            }
        }
    }
    const sortedFound = [...fleetFound].sort((a, b) => b - a);
    const sortedFleet = [...puzzle.fleet].sort((a, b) => b - a);
    const rowsOk = rowCounts.every((count, i) => count === puzzle.rows[i]);
    const colsOk = colCounts.every((count, i) => count === puzzle.cols[i]);
    const fleetOk = sortedFound.length === sortedFleet.length && sortedFound.every((size, i) => size === sortedFleet[i]);
    return {
        solved: rowsOk && colsOk && fleetOk && invalidShipCells.size === 0,
        ships: shipCells.size,
        needed: puzzle.fleet.reduce((sum, size) => sum + size, 0),
        rowCounts,
        colCounts,
        fleetFound: sortedFound,
        invalidShipCells,
    };
}
