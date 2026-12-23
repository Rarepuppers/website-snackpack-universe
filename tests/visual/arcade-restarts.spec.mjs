import { test, expect } from "@playwright/test";

test.use({ viewport: {width: 390, height: 844}, serviceWorkers: "block" });

for (const [slug,id] of [["dribble-rush","dr"],["flappy-snacky","fl"]]) {
  test(slug+" opens with the playing field visible on a small phone", { tag: "@game-" + slug }, async ({page})=>{
    await page.setViewportSize({width:320,height:568});
    await page.goto("/play/"+slug+"/");
    const canvas=page.locator("#"+id+"-canvas");
    await canvas.evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
    await page.evaluate(()=>window.scrollBy({top:-220,behavior:"instant"}));
    await canvas.click({position:{x:65,y:90}});
    const top=(await canvas.boundingBox()).y;
    const bottom=await (id==="dr"?page.locator(".dr-actions"):canvas).boundingBox();
    expect(top).toBeGreaterThanOrEqual(60);
    expect(bottom.y+bottom.height).toBeLessThanOrEqual(568);
  });
}

for (const [slug, id, play, count, total] of [
  ["goalkeeper-hero","gk","#gk-pad button:first-child","shot",12],
  ["free-kick-curl","fk","#fk-shoot","kick",10]
]) {
  for (const delay of [150, 950]) {
    test(slug+" clears unfinished callbacks on restart at "+delay+"ms", { tag: "@game-" + slug }, async ({page})=>{
      await page.clock.install();
      await page.goto("/play/"+slug+"/");
      await page.locator(play).click();
      await page.clock.runFor(delay);
      await page.locator("#"+id+"-new").click();
      await page.clock.runFor(1650);
      await expect(page.locator("#"+id+"-"+count)).toHaveText("1/"+total);
      await expect(page.locator("#"+id+"-score")).toHaveText("0");
      await expect(page.locator("#"+id+"-status")).toContainText(id==="fk"?"Aim inside":"Shot 1");
      await expect(page.locator(play)).toBeEnabled();
    });
  }
}

test("Flag Frenzy accepts accents and punctuation through Enter", { tag: "@game-flag-frenzy" }, async ({page})=>{
  await page.goto("/play/flag-frenzy/");
  const field=page.locator("#ff-input");
  for (const name of ["Côte d’Ivoire","Curaçao","Türkiye","U.S.A."]) {
    await page.locator("#ff-practice").click();
    await field.fill(name);
    await field.press("Enter");
    await expect(page.locator("#ff-guess-count")).toHaveText("1/6");
    await page.locator("#ff-practice").click();
  }
});

test("Crossword keeps the active clue above the phone keys", { tag: "@game-crossword" }, async ({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.goto("/play/crossword/");
  await page.locator("#cw-keys").evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  const bar=await page.locator(".cw-cluebar").boundingBox();
  const keys=await page.locator("#cw-keys").boundingBox();
  expect(bar.y).toBeGreaterThanOrEqual(0);
  expect(bar.y+bar.height).toBeLessThanOrEqual(keys.y);
  expect(keys.y+keys.height).toBeLessThanOrEqual(568);
});
