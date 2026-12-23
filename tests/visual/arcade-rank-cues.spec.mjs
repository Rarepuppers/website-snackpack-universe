import { test, expect } from "@playwright/test";

test.use({viewport:{width:320,height:640}});
test("Golf shows only ranks that can be played from exposed columns", { tag: "@game-golf-solitaire" }, async ({page})=>{
  await page.goto("/play/golf-solitaire/?daily=20801");
  for(let i=0;i<5;i++){
    const ranks=await page.locator("#gs-cols .playable .r").allTextContents();
    if(ranks.length){
      await expect(page.locator("#gs-status")).toHaveText("Play "+[...new Set(ranks)].join(" or ")+".");
      await page.locator("#gs-cols .playable").first().click();
    }else{
      await expect(page.locator("#gs-status")).toContainText("draw from the stock");
      await page.locator("#gs-draw").click();
    }
  }
});

test("Pyramid gives the matching rank and clears it on deselect", { tag: "@game-pyramid" }, async ({page})=>{
  await page.goto("/play/pyramid/");
  const card=page.locator('#py-pyramid .exposed:not([aria-label^="K "])').first();
  const rank=await card.locator(".r").textContent();
  const labels=["","A","2","3","4","5","6","7","8","9","10","J","Q"];
  const cue=rank+" + "+labels[13-labels.indexOf(rank)]+" = 13";
  await card.click();
  await expect(page.locator("#py-status")).toHaveText(cue);
  await card.click();
  await expect(page.locator("#py-status")).not.toHaveText(cue);
});
