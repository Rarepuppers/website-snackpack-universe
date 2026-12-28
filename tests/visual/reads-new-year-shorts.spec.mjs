import { test, expect } from "@playwright/test";

for (const width of [375,1280]) {
  test("New Year short books at " + width, async ({page}, info) => {
    await page.setViewportSize({width, height:840});
    await page.goto("/read/events/new-year/#short-reads");
    const covers=page.locator(".little-cover");
    await expect(covers).toHaveCount(3);
    await page.locator(".little-shelf").scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>[...document.querySelectorAll(".little-cover img")].every(img=>img.naturalWidth===500));
    await page.locator(".little-shelf").screenshot({path:info.outputPath("covers.png")});
    for (let i=0;i<3;i++) {
      await covers.nth(i).click();
      const book=page.locator(".little-book:target");
      await expect(book).toBeVisible();
      await expect(book.locator("[data-back]")).toBeDisabled();
      await expect(book.locator(".little-page")).toHaveCount(5);
      for (let n=1;n<=5;n++) {
        const active=book.locator(".little-page:visible");
        await expect(active).toHaveCount(1);
        await expect(active.locator("img")).toHaveJSProperty("naturalWidth",500);
        await expect(active.locator(".little-number")).toHaveText("Page "+n+" of 5");
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        if(n===2&&i===0) await book.screenshot({path:info.outputPath("reader.png")});
        if(n<5) await book.locator("[data-next]").click();
      }
      await expect(book.locator("[data-end]")).toBeVisible();
      await book.locator("[data-back]").click();
      await expect(book.locator(".little-page:visible .little-number")).toHaveText("Page 4 of 5");
      await book.locator("[data-mode]").click();
      await expect(book.locator(".little-page:visible")).toHaveCount(5);
      await book.locator("[data-mode]").click();
      await page.emulateMedia({media:"print"});
      await expect(book.locator(".little-page:visible")).toHaveCount(5);
      await page.emulateMedia({media:"screen"});
      await book.locator("[data-next]").click();
      await book.locator("[data-end]").click();
      if(i<2) await expect(page.locator(".little-book:target h3")).toHaveText(await covers.nth(i+1).locator("strong").innerText());
      await page.goto("/read/events/new-year/#short-reads");
    }
  });
}

test("direct poem link without scripts",async ({browser})=>{
  const page=await browser.newPage({javaScriptEnabled:false});
  await page.goto("/read/events/new-year/#ten-to-one");
  await expect(page.locator(".little-page:visible")).toHaveCount(5);
  await expect(page.getByText(/snooze for two/)).toBeVisible();
  await page.close();
});
