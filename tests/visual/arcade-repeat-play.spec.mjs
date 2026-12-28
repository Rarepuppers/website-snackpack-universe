import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { window.SP_EVENTS_DEBUG = []; });
  await page.clock.install({ time: new Date("2026-12-16T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-12-16T12:00:01Z"));
});

for (const width of [320,390,1280]) {
  test("Weekly five uses the same five readable leans on replay at " + width, { tag: "@game-goalkeeper-hero" }, async ({ page }) => {
    await page.setViewportSize({width, height: width === 320 ? 568 : 844});
    await page.goto("/play/goalkeeper-hero/?weekly=1");
    await page.clock.runFor(3000);
    await expect(page.locator("#gk-ready")).toBeVisible();
    await expect(page.locator("#gk-shot")).toHaveText("1/5");
    await page.locator("#gk-ready").click();
    const plays=[];
    for (let run=0;run<2;run++) {
      const moves=[];
      for (let i=0;i<5;i++) {
        const text = await page.locator("#gk-status").textContent();
        const dir = /Lean (left|centre|right)/.exec(text)[1][0].toUpperCase();
        moves.push(dir);
        await page.locator('[data-dir="'+dir+'"]').click();
        await page.clock.runFor(1410);
      }
      expect(new Set(moves).size).toBe(3);
      plays.push(moves);
      await expect(page.locator("#gk-status")).toContainText("5/5 saved");
      await expect(page.locator("#gk-score")).toHaveText("1030");
      await expect(page.locator("#after-game a")).toHaveAttribute("href","../penalty-shootout/");
      if(!run) await page.locator("[data-replay]").click();
    }
    expect(plays[0]).toEqual(plays[1]);
    await page.locator("#gk-week").click();
    await expect(page.locator("#gk-shot")).toHaveText("1/12");
    await expect(page.locator("#gk-best")).toHaveText("0");
    await expect(page.locator("#after-game")).toBeHidden();
    const events = await page.evaluate(()=>window.SP_EVENTS_DEBUG.filter(x=>x.includes("weekly-")));
    expect(events.map(x=>x.split("/").pop())).toEqual(["weekly-attempt","weekly-finish","weekly-retry","weekly-finish"]);
  });
}

test("Klondike Daily uses a verified seed for both draws and keeps free play separate", { tag: "@game-solitaire" }, async ({page})=>{
  await page.goto("/play/daily/");
  const link=page.locator('[data-game="solitaire"]');
  await expect(link).toHaveAttribute("href","../solitaire/?daily=2026-12-16");
  await link.click();
  // The static page shows deal 1 until the daily deck has been dealt.
  await expect(page.locator("#sol-tableau-row .sol-card").first()).toBeVisible();
  const seed=await page.locator("#sol-deal").innerText();
  const before=await page.locator("#sol-tableau-row").innerText();
  await page.goto("/play/solitaire/?draw=3&daily=2026-12-16");
  await expect(page.locator("#sol-deal")).toHaveText(seed);
  expect(await page.locator("#sol-tableau-row").innerText()).toEqual(before);
  await page.locator('#sol-stock [data-act="draw"]').click();
  await page.clock.runFor(600);
  await page.goto("/play/solitaire/?draw=3");
  await page.clock.runFor(50);
  await expect(page.locator("[data-resume]")).toHaveCount(0);
  await page.goto("/play/");
  await expect(page.locator('a[href*="solitaire/?draw=3&daily=2026-12-16"]').first()).toBeVisible();
  await page.goto("/play/solitaire/?draw=3&daily=2026-12-16");
  await page.clock.runFor(100);
  await page.locator("[data-resume]").click();
  await expect(page.locator("#sol-waste .sol-card")).toHaveCount(3);
  await page.getByRole("button", { name: "Restart game", exact: true }).click();
  if (await page.locator("#tb-restart").isVisible()) await page.locator("[data-restart]").click();
  await expect(page.locator("#sol-deal")).toHaveText(seed);
  await page.goto("/play/solitaire/?daily=2026-12-17");
  await expect(page.locator("#sol-deal")).not.toHaveText(seed);
});

for(const date of ["2026-12-16","2026-12-15"]) {
  test("Klondike credits only today's win and offers replay first " + date, { tag: "@game-solitaire" }, async({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.goto("/play/solitaire/?daily="+date);
    // Exercise the real last move from a valid one-card-left save.
    await page.locator('#sol-stock [data-act="draw"]').click();
    await page.clock.runFor(600);
    await page.goto("/play/daily/");
    await page.evaluate(()=>{
      const key=Object.keys(localStorage).find(k=>k.includes("solitaire") && k.includes("save"));
      const entry=JSON.parse(localStorage.getItem(key));
      const foundations=Array.from({length:4},(_,s)=>Array.from({length:13},(_,i)=>({r:i+1,s,up:true})));
      Object.assign(entry.payload,{moves:89,seconds:174,stock:[],waste:[],foundations,tableau:[[foundations[0].pop()],[],[],[],[],[],[]],history:[]});
      localStorage.setItem(key,JSON.stringify(entry));
    });
    await page.goto("/play/solitaire/?daily="+date);
    await page.clock.runFor(100);
    await page.locator("[data-resume]").click();
    await page.locator("#sol-tableau-row .sol-card").first().click();
    await page.locator('[data-pile="foundation"][data-pi="0"]').first().click();
    await expect(page.locator("#after-game")).toBeVisible();
    expect(await page.evaluate(()=>!!JSON.parse(localStorage.getItem("sp_daily_done")||"{}").games?.solitaire)).toBe(date==="2026-12-16");
    await expect(page.locator("#after-game a")).toHaveText(["FreeCell","TriPeaks"]);
    await page.locator("[data-replay]").click();
    await expect(page.locator("#after-game")).toBeHidden();
    expect(page.url()).not.toContain("daily=");
    await expect(page.locator("#sol-moves")).toHaveText("0");
  });
}
test("Weekly five rolls over on Monday UTC", { tag: "@game-goalkeeper-hero" }, async ({page})=>{
  await page.clock.setSystemTime(new Date("2026-12-20T23:59:59Z"));
  await page.goto("/play/goalkeeper-hero/?weekly=1");
  await page.locator("#gk-ready").click();
  const opening = await page.locator("#gk-status").textContent();
  await expect(page.locator("#gk-week-note")).toContainText("2026-12-14");
  await page.clock.setSystemTime(new Date("2026-12-21T00:00:00Z"));
  await page.reload();
  await page.locator("#gk-ready").click();
  await expect(page.locator("#gk-week-note")).toContainText("2026-12-21");
  await expect(page.locator("#gk-status")).not.toHaveText(opening);
});

for (const [scenario, kicks, result] of [
  ["unreachable lead after a save","LRLRLR","You win the shootout 3–0"],
  ["unreachable lead after a kick","LRLRRRL","You win the shootout 3–0"],
  ["CPU clinch","RLRLRL","computer wins 3–0"],
  ["sudden death allows a reply and another pair","RRRRRRRRRRLLLR","You win the shootout 2–1"]
]) {
  test("Penalty Shootout " + scenario, { tag: "@game-penalty-shootout" }, async ({page})=>{
    // Commit both CPU choices to the right and disable chance deflections.
    await page.addInitScript(()=>{ Math.random=()=>0.99; });
    await page.goto("/play/penalty-shootout/");
    for(const dir of kicks){
      await page.locator('#pk-pad [data-dir="'+dir+'"]').click({timeout:2000});
      await page.clock.runFor(1650);
    }
    await expect(page.locator("#pk-status")).toContainText(result);
    await expect(page.locator("#pk-pad button:enabled")).toHaveCount(0);
    await expect(page.locator(".pk-dot.current")).toHaveCount(0);
  });
}

test("Daily filter opens the same challenges as the daily hub and All restores regular play", { tag: "@game-solitaire" }, async ({page})=>{
  await page.goto("/play/daily/");
  const daily=await page.locator(".dl-card").evaluateAll(links=>links.map(a=>{
    const url = new URL(a.href);
    // Brain Games launched from the arcade must return to that hub.
    if (url.pathname.startsWith('/play/brain-games/')) url.searchParams.set('browse','hub=1');
    url.searchParams.sort();
    return url.href;
  }).sort());
  await page.goto("/play/");
  if (await page.isVisible('.hub-filter-toggle')) await page.click('.hub-filter-toggle');
  await page.locator('[data-category="daily"]').click();
  const shown=page.locator(".game-tile-wrap:not([hidden]) a.game-tile");
  const actual=await shown.evaluateAll(links=>links.map(a=>{
    const url = new URL(a.href);
    url.searchParams.sort();
    return url.href;
  }).sort());
  expect(actual).toEqual(daily);
  await page.locator('[data-category="all"]').click();
  await expect(page.locator('.game-tile[data-slug="solitaire"]')).toHaveAttribute("href","./solitaire/");
});
