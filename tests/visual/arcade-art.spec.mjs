import { test, expect } from "@playwright/test";

test.use({serviceWorkers: "block", viewport: {width: 390, height: 844}});

for (const format of ["webp", "png", "css"]) {
  test("Sokoban stays playable with " + format + " pieces", { tag: "@game-sokoban" }, async ({page}) => {
    if (format !== "webp") await page.route("**/game-ui/sokoban/png/*.webp", route => route.abort());
    if (format === "css") await page.route("**/game-ui/sokoban/png/*.png", route => route.abort());
    await page.goto("/play/sokoban/");
    const board = page.locator("#sk-board");
    if (format === "css") {
      await page.waitForLoadState("networkidle");
      await expect(board).not.toHaveClass(/has-art/);
    } else {
      await expect(board).toHaveClass(/has-art/);
      await expect(page.locator(".sk-player")).toHaveCSS("background-image", new RegExp("player\\."+format));
    }
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".sk-box.on-target")).toHaveCount(1);
    await expect(page.locator("#sk-best")).toHaveText("1");
  });
}

test("Sokoban keeps all 53 rooms available with the new artwork", { tag: "@game-sokoban" }, async ({page}) => {
  await page.goto("/play/sokoban/");
  await expect(page.locator("#sk-board")).toHaveClass(/has-art/);
  const count = await page.evaluate(() => {
    const pack = document.querySelector("#sk-pack"), room = document.querySelector("#sk-room");
    let total = 0;
    for (const option of pack.options) {
      pack.value = option.value;
      pack.dispatchEvent(new Event("change"));
      for (const item of room.options) {
        room.value = item.value;
        room.dispatchEvent(new Event("change"));
        if (document.querySelectorAll(".sk-player").length !== 1 ||
            document.querySelectorAll(".sk-box").length !== document.querySelectorAll(".sk-cell.is-target").length)
          throw Error(option.text + " " + item.text);
        total++;
      }
    }
    return total;
  });
  expect(count).toBe(53);
});

for (const fallback of [false, true]) {
  test("Flag Frenzy hides the answer until the result and resets " + (fallback ? "with fallback" : "with art"), { tag: "@game-flag-frenzy" }, async ({page}) => {
    if (fallback) await page.route("**/mystery.webp", route => route.abort());
    await page.goto("/play/flag-frenzy/");
    const image = page.locator("#ff-flag-img");
    const field = page.locator("#ff-input");
    await expect(field).toBeEnabled();
    const hidden = fallback ? /^data:image\/svg/ : /mystery\.webp$/;
    await expect(image).toHaveAttribute("src", hidden);
    const original = await image.getAttribute("src");
    await image.evaluate(el => el.decode());
    for (const name of ["Mexico","Canada","Australia","Germany","Brazil","Japan"]) {
      if (await field.isDisabled()) break;
      await expect(image).toHaveAttribute("src", original);
      await field.fill(name);
      await field.press("Enter");
    }
    await expect(field).toBeDisabled();
    await expect(image).not.toHaveAttribute("src", original);
    await image.evaluate(el => el.decode());
    await page.locator("#ff-practice").click();
    await expect(image).toHaveAttribute("src", original);
  });
}
