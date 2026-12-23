import {test,expect} from "@playwright/test";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

test("Chess advanced and hard finish immediately even without search time", { tag: "@game-chess" }, async()=>{
  const html=readFileSync("play/chess/index.html","utf8");
  const engine={setTimeout};
  runInNewContext(html.slice(html.indexOf("const colorOf ="),html.indexOf("const DIFFICULTY_LABEL"))+
    html.slice(html.indexOf("async function webAction"),html.indexOf("function cpuTurn")),engine);
  for(const level of ["advanced","hard"])for(const fen of ["7k/8/5KQ1/8/8/8/8/8 w - - 0 1","8/8/8/8/8/5kq1/8/7K b - - 0 1"]){
    const pos=engine.fromFen(fen);
    const action=await engine.webAction(pos,level,{earlier:[],budgetMs:0,cancelled:()=>false});
    expect(engine.gameStatus(engine.makeMove(pos,action.move),[])).toBe("checkmate");
    expect(await engine.webAction(pos,level,{earlier:[],cancelled:()=>true})).toBeNull();
  }
});

test("Sudoku daily level, replay, resume and credit stay separate", { tag: "@game-sudoku" }, async({page})=>{
  await page.clock.install({time:new Date("2026-12-16T12:00:00Z")});
  const path="/play/sudoku/?daily=2026-12-16&level=expert";
  await page.goto(path);
  const cells=page.locator(".su-cell");
  const board=await cells.allTextContents();
  await expect(page.locator('[data-diff="expert"]')).toHaveAttribute("aria-pressed","true");
  await page.locator(".su-cell:not(.given)").first().click();
  await page.locator('[data-act="hint"]').click();
  const progress=await cells.allTextContents();
  expect(progress).not.toEqual(board);
  await page.clock.runFor(800);
  await page.reload();
  await page.locator("[data-resume]").click();
  expect(await cells.allTextContents()).toEqual(progress);
  const finish=()=>page.evaluate(()=>{
    for(const cell of document.querySelectorAll(".su-cell:not(.given)")){
      cell.click();
      document.querySelector('[data-act="hint"]').click();
    }
    return !!JSON.parse(localStorage.getItem("sp_daily_done")||"{}").games?.sudoku;
  });
  expect(await finish()).toBe(true);
  await expect(page.locator("#su-status")).toContainText("Solved");
  await page.evaluate(()=>localStorage.removeItem("sp_daily_done"));
  await page.locator("#su-new").click();
  expect(page.url()).not.toContain("daily=");
  expect(await cells.allTextContents()).not.toEqual(board);
  expect(await finish()).toBe(false);
  await expect(page.locator("#su-status")).toContainText("Solved");
  await page.goto(path);
  expect(await cells.allTextContents()).toEqual(board);
});

test("Memory Match ignores extra taps during a mismatch", { tag: "@game-memory-match" }, async({page})=>{
  await page.clock.install();
  await page.goto("/play/memory-match/");
  const cards=page.locator(".mem-card");
  await cards.evaluateAll(items=>{
    const a=items[0], b=items.find(item=>item.dataset.sym!==a.dataset.sym);
    a.click();b.click();
    items.find(item=>item!==a&&item!==b).click();
  });
  await expect(page.locator(".mem-card.is-flipped")).toHaveCount(2);
  await page.clock.runFor(900);
  await expect(page.locator(".mem-card.is-flipped")).toHaveCount(0);
  await cards.first().click();
  await expect(page.locator(".mem-card.is-flipped")).toHaveCount(1);
});
