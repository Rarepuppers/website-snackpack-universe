import { test, expect } from "@playwright/test";

for (const width of [320, 390, 1280]) {
  test("Codex search, map and game links at " + width, async ({ page }) => {
    await page.setViewportSize({width, height: width === 320 ? 568 : 844});
    await page.goto("/snackverse/");
    const search = page.getByRole("searchbox");
    const links = page.locator("#codex-search li a");
    await search.fill("Captain Gull");
    await expect(links.first()).toHaveAttribute("href", "#captain-gullbeak");
    await links.first().click();
    await expect(page.locator("#captain-gullbeak")).toBeInViewport();
    await search.fill("Beacon Coast");
    await expect(links.first()).toHaveAttribute("href", "#honey-harbour");
    for (const [term, game] of [["Windmill Relay", "pantry-ramparts"], ["Pilot’s Return", "good-luck-parking"], ["A whale on four legs", "snackpack-11-prehistoric-pals"]]) {
      await search.fill(term);
      const result = page.locator(`#codex-search li a[href="#visit-${game}"]`);
      await result.click();
      const visit = page.locator("#visit-" + game);
      await expect(visit).toHaveAttribute("open", "");
      await expect(visit).toContainText(term);
    }
    await expect(page.locator("#visit-snackpack-11-prehistoric-pals ol li")).toHaveCount(13);
    await search.fill("no-such-game");
    await expect(page.getByRole("status")).toContainText("No matches");
    await search.fill("who's hiding");
    await links.first().click();
    const game = page.locator("#visit-whos-hiding");
    await expect(game.getByText("Captain Gull (Captain Gullbeak)")).toBeVisible();
    await search.fill("");
    await page.getByRole("link", { name: "Ovens, meet Mabel" }).click();
    await expect(page.locator("#mabel-views")).toBeInViewport();
    await expect.poll(() => page.locator(".portraits img").evaluateAll(imgs => imgs.filter(i => i.naturalWidth).length)).toBe(2);
    await page.locator(".portraits a").last().click();
    await page.locator("#visit-tabletop-hole").getByText("About Tabletop Hole").click();
    await page.locator('a[href="/snackverse/#visit-tabletop-hole"]').click();
    await expect(page.locator("#visit-tabletop-hole")).toHaveAttribute("open", "");
    await expect(page.locator("#visit-four-seats-left summary")).toContainText("Google Play");
    await expect(page.locator("#visit-hamelot summary")).toContainText("App Store");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("Codex destinations exist and every game has a way back", async ({ page }) => {
  await page.goto("/snackverse/");
  const broken = await page.evaluate(() => {
    const destinations = JSON.parse(document.querySelector("#codex-directory").textContent).map(row => row[2]);
    const links = [...document.links].map(a => a.getAttribute("href"));
    return [...destinations, ...links].filter(path => path.startsWith("#") && !document.getElementById(path.slice(1)));
  });
  expect(broken).toEqual([]);
  const data = await (await page.request.get("/data/snackverse.json")).json();
  for (const id of Object.keys(data.games)) {
    const path = data.gamePaths[id] ?? "/apps/" + id + "/";
    const entry = page.locator("#visit-" + id);
    // The public Codex links internally until a game has a published page.
    if (data.inDevelopment.includes(id) && (await entry.locator("summary").innerText()).includes("In development")) {
      await expect(page.locator('a[href="#visit-' + id + '"]').first()).toBeAttached();
      await expect(page.locator('a[href="' + path + '"]')).toHaveCount(0);
      continue;
    }
    await expect(entry.locator('a[href="' + path + '"]')).toBeAttached();
    const response = await page.request.get(path);
    expect(response.ok(), id).toBe(true);
    expect(await response.text(), id).toContain('href="/snackverse/#');
  }
});
