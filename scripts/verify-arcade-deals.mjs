// Build and replay proofs against the engines actually shipped in the HTML.
// Only seed numbers ship. No solver runs on a player's device.
import fs from "node:fs";
import assert from "node:assert/strict";

const read = slug => fs.readFileSync("play/" + slug + "/index.html","utf8");
function section(html, a, b) {
  const start = html.indexOf(a), end = html.indexOf(b, start);
  assert(start >= 0 && end > start, a);
  return html.slice(start, end);
}
const golf = read("golf-solitaire"), mines = read("minesweeper");
const {deal, mulberry32, canPlay} = Function(section(golf, "function mulberry32(seed)", "// ════ State") +
  "return {deal,mulberry32,canPlay}")();

function proveGolf(seed) {
  const {tableau, stock, waste} = deal(mulberry32(seed));
  const height = tableau.map(c => c.length), seen = new Set(), path = [];
  function search(cards, top, left) {
    if (!cards) return true;
    // Reject expensive candidates, never infer they are impossible.
    if (seen.size >= 10000) return false;
    const id = (height.reduce((a,n) => a * 6 + n, 0) * 17 + left) * 14 + top.r;
    if (seen.has(id)) return false;
    seen.add(id);
    for (let col=0; col<7; col++) {
      const card = tableau[col][height[col]-1];
      if (!card || !canPlay(card,top,false)) continue;
      path.push(col); height[col]--;
      if (search(cards-1,card,left)) return true;
      height[col]++; path.pop();
    }
    if (left) {
      path.push(7);
      if (search(cards,stock[left-1],left-1)) return true;
      path.pop();
    }
    return false;
  }
  if (!search(35,waste[0],stock.length)) return null;
  for (const wrap of [false,true]) {
    const board = deal(mulberry32(seed));
    for (const col of path) {
      const card = col === 7 ? board.stock.pop() : board.tableau[col].pop();
      assert(card && (col === 7 || canPlay(card,board.waste.at(-1),wrap)));
      board.waste.push(card);
    }
    assert(board.tableau.every(c => !c.length));
  }
  return path;
}

const makeBoard = Function("dailySeed",
  section(mines,"var LEVELS =", "};") + "}; const {rows,cols,mines:mineCount}=LEVELS.beginner;" +
  "var mineSet={},adj=[],placed=false,dailyActive=true,seededRnd,logicMode=false;" +
  section(mines,"function mulberry32(seed)", "var VERIFIED_SEEDS =") +
  section(mines,"function rnd()", "function reset(") +
  section(mines,"function idx(r, c)", "function startTimer()") +
  "return {rows,cols,mineSet,adj,neighbours,placeMines,mineCount}");
function proveMines(seed) {
  const {rows,cols,mineSet,adj,neighbours,placeMines,mineCount} = makeBoard(seed);
  const start = Math.floor(rows * cols / 2);
  placeMines(start);
  const open = new Set([start]), flagged = new Set(), steps = [start];
  assert(!mineSet[start] && adj[start] === 0);
  let changed = true;
  while (changed) {
    changed = false;
    for (const source of open) {
      const near = neighbours(source);
      const cells = near.filter(c => !open.has(c) && !flagged.has(c));
      const left = adj[source] - near.filter(c => flagged.has(c)).length;
      if (!cells.length || (left !== 0 && left !== cells.length)) continue;
      // Decisions use revealed clues only. Consult the mine map solely as an assertion.
      for (const c of cells) {
        assert.equal(!!mineSet[c],!!left);
        (left ? flagged : open).add(c);
        steps.push(left ? -c-1 : c);
        changed = true;
      }
    }
  }
  return open.size === rows * cols - mineCount ? steps : null;
}

for (const [slug,html,prove] of [["golf-solitaire",golf,proveGolf],["minesweeper",mines,proveMines]]) {
  const file = "play/" + slug + "/index.html";
  const marker = /var VERIFIED_SEEDS = \[[\d,\s]*\];/;
  let seeds = JSON.parse(html.match(marker)[0].split(" = ")[1].slice(0,-1));
  if (process.argv.includes("--write")) {
    for (let seed=20801; seeds.length < 730 && seed<50000; seed++) {
      if (!seeds.includes(seed) && prove(seed)) seeds.push(seed);
    }
    fs.writeFileSync(file, html.replace(marker, "var VERIFIED_SEEDS = [\n    " +
      seeds.join(",").replace(/((?:\d+,){16})/g,"$1\n    ") + "\n  ];"));
  }
  assert.equal(new Set(seeds).size,730);
  const paths = seeds.map(seed => { const path=prove(seed); assert(path,slug+" seed "+seed); return path; });
  if (process.env.PROOF_DIR) fs.writeFileSync(process.env.PROOF_DIR+"/"+slug+".json",JSON.stringify(paths));
  console.log(slug,paths.length,"proofs replayed");
}
