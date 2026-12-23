import {test,expect} from "@playwright/test";

test("short shelves expand with the keyboard and search reaches hidden books", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/read/");
  const shelf=page.locator("#numbers"), cards=shelf.locator(".read-library-card");
  await expect(shelf.locator(".read-library-card:visible")).toHaveCount(6);
  const toggle=shelf.locator(".shelf-toggle");
  await toggle.press("Enter");
  await expect(cards.nth(6)).toBeFocused();
  await toggle.click();
  await expect(cards.nth(6)).toBeHidden();
  await page.locator("#read-search").fill(await cards.nth(6).locator("h3").innerText());
  await expect(cards.nth(6)).toBeVisible();
  await expect(toggle).toBeHidden();
  await page.getByRole("button",{name:"Clear search and filters"}).click();
  await expect(cards.nth(6)).toBeVisible();
  await page.getByRole("button",{name:"Shorten all shelves"}).click();
  await expect(cards.nth(6)).toBeHidden();
});

test("reading history needs opt-in and can be cleared",async({page})=>{
  async function finish() {
    await page.goto("/read/pip-sits/");
    await page.evaluate(()=>document.dispatchEvent(new CustomEvent("snackpack:reading-page",{detail:{index:5,completed:true}})));
    await page.goto("/read/");
    await page.locator(".reading-list summary").click();
  }
  await finish();
  await expect(page.locator(".reading-list li")).toHaveCount(0);
  await page.getByText("Keep a reading list").click();
  await finish();
  await expect(page.locator(".reading-list li")).toContainText("Pip Sits · Finished");
  await page.getByText("Turn off and clear list").click();
  await page.reload();
  await expect(page.locator(".reading-list li")).toHaveCount(0);
});

test("Connect 4 replay clears suggestions without changing players", { tag: "@game-connect-4" }, async({page})=>{
  await page.addInitScript(()=>{window.SP_EVENTS_DEBUG=[];});
  await page.goto("/play/connect-4/");
  if (!await page.locator("[data-players='2']").isVisible()) await page.locator(".sp-options-toggle").click();
  await page.locator("[data-players='2']").click();
  const panel=page.locator("#after-game");
  await expect(panel).toBeHidden();
  for (const col of [0,1,0,1,0,1,0]) await page.locator("#c-btns button").nth(col).click();
  await expect(panel).toBeVisible();
  if(process.env.CAPTURE_PANEL) await panel.screenshot({path:process.env.CAPTURE_PANEL});
  await panel.locator("[data-replay]").click();
  await expect(panel).toBeHidden();
  await expect(page.locator("#c-status")).toContainText("Player 1");
  expect(await page.evaluate(()=>window.SP_EVENTS_DEBUG)).toContain("/arcade/connect-4/replay");
});

test("2048 game over, undo and replay use the original board controls", { tag: "@game-2048" }, async({page})=>{
  await page.goto("/play/2048/");
  await page.locator("[data-size='3']").click();
  const finish = ()=>page.evaluate(()=>{
    for(let i=0;i<2000 && document.querySelector("#after-game").hidden;i++){
      window.dispatchEvent(new KeyboardEvent("keydown",{key:["ArrowDown","ArrowRight","ArrowUp","ArrowLeft"][i%4]}));
    }
  });
  await finish();
  await expect(page.locator("#after-game")).toBeVisible();
  await page.locator("#g-undo").click();
  await expect(page.locator("#after-game")).toBeHidden();
  await finish();
  await page.locator("[data-replay]").click();
  await expect(page.locator("#after-game")).toBeHidden();
  await expect(page.locator(".g2048-tile")).toHaveCount(2);
});

test("Table Tennis finishes a match and can start another", { tag: "@game-table-tennis" }, async({page})=>{
  await page.clock.install();
  await page.goto("/play/table-tennis/");
  // A win may open the optional support dialog just before the replay click.
  const dismiss = page.locator(".sp-modal-backdrop.is-open .sp-dismiss-link");
  await page.addLocatorHandler(dismiss, async () => { await dismiss.click(); });
  await page.locator("#tt-start").click();
  const panel=page.locator("#after-game");
  for(let i=0;i<20 && !await panel.isVisible();i++) await page.clock.runFor(5000);
  await expect(panel).toBeVisible();
  await panel.locator("[data-replay]").click();
  await expect(panel).toBeHidden();
  await expect(page.locator("#tt-start")).toBeHidden();
});
