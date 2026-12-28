import { test, expect } from "@playwright/test";
test.use({userAgent:"Android"});
test.beforeEach(async ({context})=>{
  await context.addInitScript(()=>localStorage.setItem('sp_arcade_visit','{"back":true}'));
});
const finish = page => page.evaluate(async () => {
  const api = window.SnackPack;
  document.querySelector("#after-game").hidden = false;
  api.resetOffer?.();
  await api.roundComplete?.();
});
test("idle time and milestones never prompt, dismissal preserves replay and pauses for 30 days", { tag: "@game-2048" }, async ({page}) => {
  await page.clock.install({time:new Date("2026-12-13T12:00:00")});
  await page.goto("/play/2048/");
  await page.evaluate(() => window.SnackPack.celebrate());
  await page.clock.fastForward(610000);
  await expect(page.locator(".sp-modal-backdrop")).toHaveCount(0);
  const box = page.locator(".sp-suggestion");
  await finish(page);
  await expect(box).toBeHidden();
  await finish(page);
  await expect(box).toBeVisible();
  await box.getByText("Maybe later").click();
  await expect(page.locator("[data-replay]")).toBeFocused();
  await finish(page);
  await expect(box).toBeHidden();
  await page.clock.setFixedTime(new Date("2027-01-16T16:00:00"));
  await finish(page);
  await box.getByText("Hide suggestions").click();
  await page.clock.setFixedTime(new Date("2027-03-06T16:00:00"));
  await finish(page);
  await expect(box).toBeHidden();
});
for (const mode of ["classroom", "blocked storage", "school hours", "previous popup"]) {
  test(mode + " suppresses suggestions", { tag: "@game-2048" }, async ({page}) => {
    await page.clock.setFixedTime(new Date(mode === "school hours" ? "2026-12-14T09:00:00" : "2026-12-13T09:00:00"));
    await page.addInitScript(mode => {
      if (mode === "blocked storage") Object.defineProperty(window, "localStorage", {get(){throw Error("blocked");}});
      if (mode === "previous popup") localStorage.setItem("sp_donate_shown_on","2026-12-13");
    },mode);
    await page.goto("/play/2048/" + (mode === "classroom" ? "?classroom=1" : ""));
    await finish(page);
    await finish(page);
    await expect(page.locator(".sp-suggestion")).toBeHidden();
    await expect(page.locator(".foot-support")).toBeVisible({visible:mode !== "classroom"});
  });
}

test("shared cooldown survives replay and store clicks extend it to 90 days", { tag: ["@game-2048", "@game-thirteen"] }, async ({page}) => {
  await page.clock.setFixedTime(new Date("2026-12-13T17:00:00"));
  await page.goto("/play/2048/");
  await finish(page);
  await finish(page);
  const box = page.locator(".sp-suggestion");
  await expect(box).toBeVisible();
  await page.locator("[data-replay]").click();
  await expect(box).toBeHidden();
  await page.goto("/play/thirteen/");
  await finish(page);
  await finish(page);
  await expect(box).toBeHidden();
  await page.clock.setFixedTime(new Date("2026-12-21T17:00:00"));
  await finish(page);
  await expect(box).toBeVisible();
  await page.evaluate(() => {
    document.addEventListener("click",e=>e.preventDefault(),{once:true});
    document.querySelector(".sp-suggestion a").click();
  });
  await page.clock.setFixedTime(new Date("2027-03-01T17:00:00"));
  await finish(page);
  await expect(box).toBeHidden();
  await page.clock.setFixedTime(new Date("2027-04-01T17:00:00"));
  await finish(page);
  await expect(box).toBeVisible();
});

test("two tabs share the limit and a quick replay cancels pending display", { tag: "@game-2048" }, async ({page,context}) => {
  const other = await context.newPage();
  for (const tab of [page,other]) {
    await tab.clock.setFixedTime(new Date("2026-12-13T20:00:00"));
    await tab.goto("/play/2048/");
  }
  await finish(page);
  await page.evaluate(async () => {
    const pending = window.SnackPack.roundComplete;
    window.SnackPack.resetOffer();
    const task = pending();
    document.querySelector("[data-replay]").click();
    await task;
  });
  await expect(page.locator(".sp-suggestion")).toBeHidden();
  await Promise.all([finish(page),finish(other)]);
  const visible = await Promise.all([page,other].map(tab => tab.locator(".sp-suggestion").isVisible()));
  expect(visible.filter(Boolean)).toHaveLength(1);
});

test("Last Bastion's return link uses its own Stripe placement", async ({page,baseURL}) => {
  await page.goto("/play/", {referer:baseURL+"/play/last-bastion/"});
  await expect(page.locator(".return-tip")).toHaveAttribute("href",/play-last-bastion-return$/);
});
