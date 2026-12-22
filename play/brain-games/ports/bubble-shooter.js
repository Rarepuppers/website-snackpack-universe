// Generated from apps/snackpack-brain-games-vol-3/components/games/bubble-shooter/engine.ts by scripts/sync-brain-web-ports.cjs
export const COLS = 8;
export const N_COLORS = 5;
export const EMPTY = -1;
export const cellExists = (r, c, rows) => {
    if (r < 0 || r >= rows || c < 0)
        return false;
    return c < (r % 2 === 0 ? COLS : COLS - 1);
};
export const idx = (r, c) => r * COLS + c;
export function makeGrid(rows) {
    return new Array(rows * COLS).fill(EMPTY);
}
export function neighbors(r, c, rows) {
    const even = r % 2 === 0;
    const cand = even
        ? [{ r, c: c - 1 }, { r, c: c + 1 }, { r: r - 1, c: c - 1 }, { r: r - 1, c }, { r: r + 1, c: c - 1 }, { r: r + 1, c }]
        : [{ r, c: c - 1 }, { r, c: c + 1 }, { r: r - 1, c }, { r: r - 1, c: c + 1 }, { r: r + 1, c }, { r: r + 1, c: c + 1 }];
    return cand.filter((n) => cellExists(n.r, n.c, rows));
}
export function sameColorGroup(grid, r, c, rows) {
    const color = grid[idx(r, c)];
    if (color === EMPTY)
        return [];
    const seen = new Set([idx(r, c)]);
    const stack = [{ r, c }];
    const out = [];
    while (stack.length) {
        const cur = stack.pop();
        out.push(cur);
        for (const n of neighbors(cur.r, cur.c, rows)) {
            const k = idx(n.r, n.c);
            if (seen.has(k))
                continue;
            if (grid[k] === color) {
                seen.add(k);
                stack.push(n);
            }
        }
    }
    return out;
}
export function connectedToTop(grid, rows) {
    const seen = new Set();
    const stack = [];
    for (let c = 0; c < COLS; c++) {
        if (cellExists(0, c, rows) && grid[idx(0, c)] !== EMPTY) {
            seen.add(idx(0, c));
            stack.push({ r: 0, c });
        }
    }
    while (stack.length) {
        const cur = stack.pop();
        for (const n of neighbors(cur.r, cur.c, rows)) {
            const k = idx(n.r, n.c);
            if (seen.has(k))
                continue;
            if (grid[k] !== EMPTY) {
                seen.add(k);
                stack.push(n);
            }
        }
    }
    return seen;
}
export function applyLanding(grid, r, c, color, rows) {
    const g = grid.slice();
    g[idx(r, c)] = color;
    let popped = 0;
    const poppedCells = [];
    const group = sameColorGroup(g, r, c, rows);
    if (group.length >= 3) {
        for (const cell of group) {
            poppedCells.push({ r: cell.r, c: cell.c, color: g[idx(cell.r, cell.c)] });
            g[idx(cell.r, cell.c)] = EMPTY;
        }
        popped = group.length;
    }
    let dropped = 0;
    const droppedCells = [];
    if (popped > 0) {
        const keep = connectedToTop(g, rows);
        for (let i = 0; i < g.length; i++) {
            if (g[i] !== EMPTY && !keep.has(i)) {
                droppedCells.push({ index: i, color: g[i] });
                g[i] = EMPTY;
                dropped++;
            }
        }
    }
    return { grid: g, popped, dropped, poppedCells, droppedCells };
}
export function isCleared(grid) {
    return grid.every((v) => v === EMPTY);
}
export function lowestRow(grid, rows) {
    for (let r = rows - 1; r >= 0; r--) {
        for (let c = 0; c < COLS; c++)
            if (cellExists(r, c, rows) && grid[idx(r, c)] !== EMPTY)
                return r;
    }
    return -1;
}
export function activeColors(grid) {
    const set = new Set();
    for (const v of grid)
        if (v !== EMPTY)
            set.add(v);
    return [...set];
}
export const rowHeight = (d) => d * 0.866;
export function cellCenter(r, c, g) {
    const offset = r % 2 === 0 ? 0 : g.d / 2;
    return { x: g.top + offset + c * g.d + g.d / 2, y: g.top + r * rowHeight(g.d) + g.d / 2 };
}
function pixelToCell(x, y, g, rows) {
    const r = Math.round((y - g.top - g.d / 2) / rowHeight(g.d));
    if (r < 0)
        return { r: 0, c: Math.max(0, Math.min(COLS - 1, Math.round((x - g.top - g.d / 2) / g.d))) };
    const offset = r % 2 === 0 ? 0 : g.d / 2;
    const c = Math.round((x - g.top - offset - g.d / 2) / g.d);
    if (!cellExists(r, c, rows))
        return null;
    return { r, c };
}
export function computeShotPath(grid, ang, g, rows) {
    const points = [{ x: g.originX, y: g.originY }];
    const settle = (landing) => {
        if (landing)
            points.push(cellCenter(landing.r, landing.c, g));
        return { landing, points };
    };
    let x = g.originX, y = g.originY;
    let dx = Math.cos(ang), dy = Math.sin(ang);
    if (dy > -0.05)
        dy = -0.05;
    const len = Math.hypot(dx, dy);
    dx /= len;
    dy /= len;
    const stepLen = g.d / 4;
    const rad = g.d / 2;
    let lastEmpty = null;
    for (let it = 0; it < 4000; it++) {
        x += dx * stepLen;
        y += dy * stepLen;
        if (x < g.top + rad) {
            x = g.top + rad;
            dx = -dx;
            points.push({ x, y });
        }
        if (x > g.top + g.fieldW - rad) {
            x = g.top + g.fieldW - rad;
            dx = -dx;
            points.push({ x, y });
        }
        if (y <= g.top + rad) {
            const cell = pixelToCell(x, g.top + rad, g, rows);
            return settle(cell && grid[idx(cell.r, cell.c)] === EMPTY ? cell : (lastEmpty ?? cell));
        }
        const here = pixelToCell(x, y, g, rows);
        if (here) {
            if (grid[idx(here.r, here.c)] !== EMPTY) {
                if (lastEmpty)
                    return settle(lastEmpty);
                const open = neighbors(here.r, here.c, rows).find((n) => grid[idx(n.r, n.c)] === EMPTY);
                return settle(open ?? null);
            }
            lastEmpty = here;
        }
    }
    return settle(lastEmpty);
}
export function computeLanding(grid, ang, g, rows) {
    return computeShotPath(grid, ang, g, rows).landing;
}
