import { test, expect } from "@playwright/test";
import fs from "node:fs";

function extract(game, start, end, names) {
  const page = fs.readFileSync("play/" + game + "/index.html", "utf8");
  const body = page.slice(page.indexOf(start), page.indexOf(end, page.indexOf(start)));
  const load = new Function("location", body + "\nreturn {" + names + "}");
  return day => load({ search: "?daily=" + day });
}

const kakuro = extract("kakuro", "var TEMPLATES =", "// ════ UI", "createPuzzle,isSolved,fillCells,completeBoard");
for (const mode of ["starter", "classic", "expert"]) {
  test("Kakuro " + mode + " has 24 different valid boards", { tag: "@game-kakuro" }, () => {
    const layouts = new Set();
    for (let day = 21000; day < 21024; day++) {
      const e = kakuro(day);
      const board = e.createPuzzle(mode);
      layouts.add(JSON.stringify(board.cells.map(c => [c.across, c.down, c.value])));
      const givens = new Map(e.fillCells(board).filter(c => c.locked).map(c => [c.id,c.value]));
      const hint = e.completeBoard(board, givens);
      expect(hint).toBeInstanceOf(Map);
      for (const cell of e.fillCells(board)) cell.value = hint.get(cell.id);
      expect(e.isSolved(board)).toBe(true);
      for (const cell of e.fillCells(board)) cell.value = cell.solution;
      expect(e.isSolved(board)).toBe(true);
    }
    expect(layouts.size).toBe(24);
  });
}

test("Kakuro accepts an alternate, preserves it on Hint and flags a duplicate", { tag: "@game-kakuro" }, async ({ page }) => {
  await page.goto("/play/kakuro/?daily=10");
  const digit = async (id, value) => {
    await page.locator('#k-grid [data-id="' + id + '"]').click();
    await page.keyboard.press(value);
  };
  await digit("1:2", "2");
  await page.locator("#k-hint").click();
  await expect(page.locator('#k-grid [data-id="1:2"]')).toHaveText("2");
  await digit("1:3", "2");
  await page.locator("#k-check").click();
  await expect(page.locator("#k-status")).toContainText("highlighted");
  const rows = ["######","##231#","#1423#","#2318#","#3186#","######"];
  for (const [r,row] of rows.entries()) for (const [c,d] of [...row].entries()) {
    if (d !== "#" && !["2:1","4:4","1:2"].includes(r + ":" + c)) await digit(r + ":" + c, d);
  }
  await expect(page.locator("#k-status")).toContainText("Solved");
});

const mahjong = extract("mahjong", "var LAYOUTS =", "  var UX =", "createBoard,availablePairs,remaining,shuffleRemaining");
for (const layout of ["classic", "garden", "fortress"]) {
  test("Mahjong " + layout + " clears across two years and after a rescue", { tag: "@game-mahjong" }, () => {
    const start = Date.UTC(2025,11,14) / 86400000;
    for (let day = start; day < start + 730; day++) {
      const e = mahjong(day);
      const board = e.createBoard(layout);
      if (day % 30 === 0) {
        expect(e.createBoard(layout)).toEqual(board);
        const partial = structuredClone(board);
        for (let n = 0; n < 7; n++) for (const tile of e.availablePairs(partial)[0]) tile.removed = true;
        const faces = () => partial.filter(t => !t.removed).map(t => t.pairKey).sort();
        const before = faces();
        e.shuffleRemaining(partial);
        expect(faces()).toEqual(before);
        clear(partial);
      }
      clear(board);
      function clear(tiles) {
        while (e.remaining(tiles)) {
          const pair = e.availablePairs(tiles)[0];
          if (!pair) throw Error(layout + " stuck on " + day);
          for (const tile of pair) tile.removed = true;
        }
      }
    }
  });
}

const chess = extract("chess-puzzles", "// BEGIN generated chess-puzzles", "// END generated", "PUZZLE_SETS,fromFen,legalMoves,forcesMate")();
const sets = chess.PUZZLE_SETS.filter(set => !set.pro);
function solution(puzzle) {
  const pos = chess.fromFen(puzzle.fen);
  return chess.legalMoves(pos).find(m => chess.forcesMate(pos,m,puzzle.mateIn || 1));
}
test("Every free chess puzzle has a move that wins against all replies", { tag: "@game-chess-puzzles" }, () => {
  for (const set of sets) for (const p of set.puzzles) expect(solution(p), p.id).toBeTruthy();
});
test("A clean retry retires a hinted puzzle without adding first-solve credit", { tag: "@game-chess-puzzles" }, async ({page}) => {
  const first = sets[0].puzzles[0];
  await page.addInitScript(id => localStorage.setItem("sp_chesspz_done_" + id, "hint"), first.id);
  await page.goto("/play/chess-puzzles/");
  await page.locator("#pz-review").click();
  const m = solution(first);
  for (const sq of [m.from, m.to]) await page.locator('#pz-board [data-sq="' + sq + '"]').click();
  await expect(page.locator("#pz-status")).toContainText("Checkmate");
  await expect(page.locator("#pz-review")).toBeHidden();
  await expect(page.locator("#pz-clean")).toHaveText("0");
});

test("Sokoban shows an improved room record", { tag: "@game-sokoban" }, async ({page}) => {
  await page.goto("/play/sokoban/");
  await page.locator(".sp-options-toggle").click();
  await page.locator("#sk-corner").click();
  await expect(page.locator("#sk-status")).toContainText("No crates");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#sk-best")).toHaveText("1");
  await page.evaluate(() => localStorage.setItem(Object.keys(localStorage).find(key => key.startsWith("sp_sokoban_best_")), "3"));
  await page.reload();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#sk-status")).toContainText("New best");
});

test.describe("Touch starts", () => {
  test.use({hasTouch:true, viewport:{width:390,height:844}});
  test("2048 dismisses swipe help on a successful slide", { tag: "@game-2048" }, async ({page}) => {
    await page.goto("/play/2048/");
    const board = page.locator("#g-board");
    await expect(board).toHaveAttribute("data-swipe","");
    await board.evaluate(el => {
      for (const x of [100, -100]) {
        for (const [name, clientX] of [["touchstart",0],["touchend",x]]) {
          el.dispatchEvent(Object.assign(new Event(name), { changedTouches:[{clientX, clientY:0}] }));
        }
      }
    });
    await expect(board).not.toHaveAttribute("data-swipe","");
  });
  test("Cascade buttons fit below the board on short and tall screens", { tag: "@game-cascade" }, async ({page}) => {
    await page.goto("/play/cascade/");
    for (const [width,height] of [[320,568],[375,812],[390,844]]) {
      await page.setViewportSize({width,height});
      const pad = await page.locator(".cs-pad").boundingBox();
      expect(pad.y + pad.height).toBeLessThanOrEqual(height);
    }
  });
  test("Worm retries from a tap after a wall collision", { tag: "@game-snacky-worm" }, async ({page}) => {
    await page.addInitScript(() => { window.SP_EVENTS_DEBUG = []; });
    await page.goto("/play/snacky-worm/");
    await page.waitForFunction(() => window.SnackPack?.countFirstMove);
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#sw-status")).toContainText("Game over");
    await page.locator("#sw-canvas").tap();
    await expect(page.locator("#sw-status")).toContainText("First goal");
    expect(await page.evaluate(() => window.SP_EVENTS_DEBUG.filter(path => path.includes("/first-")))).toEqual([
      "/arcade/snacky-worm/first-move", "/arcade/snacky-worm/first-replay"
    ]);
  });
});

test("Thirteen retains old practice results alongside the expanded curriculum", { tag: "@game-thirteen" }, async ({page}) => {
  await page.addInitScript(() => localStorage.setItem("sp_thirteen_practice", JSON.stringify({opening:"complete","shed-run":"solo"})));
  await page.goto("/play/thirteen/");
  await expect(page.locator("#t-lessons button")).toHaveCount(8);
  await expect(page.locator("#t-challenge-list button")).toHaveCount(8);
  await expect(page.locator("#t-practice-opening")).toContainText("Complete");
  await expect(page.locator("#t-practice-shed-run")).toContainText("Cleared unaided");
});

// Exercise the real move chooser before any search or Easy randomness.
test("Connect 4 takes immediate wins and blocks single threats at each depth", { tag: "@game-connect-4" }, () => {
  const html = fs.readFileSync("play/connect-4/index.html", "utf8");
  const engine = new Function(
    "var ROWS=6, COLS=7, HUMAN=1, CPU=2, board, depth;" +
    html.match(/function lowestRow\(b, col\) \{[^]*?\n  \}/)[0] +
    html.slice(html.indexOf("function winner(b"),html.indexOf("function humanMove(")) +
    html.slice(html.indexOf("var ORDER ="), html.indexOf("btnsEl.addEventListener(")) +
    "return { drop, winner, validCols, choose(b,d) { board=b; depth=d; return bestMove(); } };"
  )();
  let seed = 1412, wins = 0, blocks = 0;
  for (let i = 0; i < 2000; i++) {
    let board = Array.from({length:6}, () => Array(7).fill(0)), over = false;
    for (let j = 0; j < 5 + (i % 13) * 2; j++) {
      const cols = engine.validCols(board), player = 1 + j % 2;
      seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
      board = engine.drop(board, cols[seed % cols.length], player);
      if (engine.winner(board, player)) { over = true; break; }
    }
    if (over) continue;
    const winning = p => engine.validCols(board).filter(c => engine.winner(engine.drop(board,c,p),p));
    const attack = winning(2), defend = winning(1);
    if (!attack.length && defend.length !== 1) continue;
    if (attack.length) wins++; else blocks++;
    for (const depth of [2,4,6]) expect(attack.length ? attack : defend).toContain(engine.choose(board,depth));
  }
  expect([wins,blocks]).toEqual([288,259]);
});

const pictures = extract("picross","var PUZZLES =","var CELL =", "PUZZLES,OLD_DAILY")();
const picross = extract("picross","function clues(line)", "function hint()", "solutions,forcedHint")();
const asGrid = strings => strings.map(row => [...row].map(x => x === "1"));
test("Every new Picross board has one solution and old daily hints respect alternatives", { tag: "@game-picross" }, () => {
  const all = Object.values(pictures.PUZZLES).flat();
  expect(all).toHaveLength(55);
  for (const {t,g} of all) expect(picross.solutions(asGrid(g)), t).toEqual([g]);
  for (const old of Object.values(pictures.OLD_DAILY)) {
    const picture = asGrid(old), answers = picross.solutions(picture);
    expect(answers.length).toBeGreaterThan(1);
    for (const answer of answers) {
      const marks = answer.map((row,r) => [...row].map((bit,c) => bit === old[r][c] ? 0 : bit === "1" ? 1 : 2));
      const pick = picross.forcedHint(picture, marks);
      expect(marks[pick.r][pick.c]).toBe(0);
      expect(answer[pick.r][pick.c]).toBe(pick.mode === "fill" ? "1" : "0");
    }
  }
});
test("Picross zoom preserves the board and a hint can be undone", { tag: "@game-picross" }, async ({page}) => {
  await page.setViewportSize({width:390, height:844});
  await page.goto("/play/picross/?daily=12");
  await page.locator("#p-hint").click();
  const marked = page.locator("#p-grid .is-fill");
  await expect(marked).toHaveCount(1);
  await page.locator("#p-zoom").click();
  await expect(marked).toHaveCSS("width","32px");
  await page.locator("#p-undo").click();
  await expect(marked).toHaveCount(0);
});
