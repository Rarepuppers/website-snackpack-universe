import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import fs from "node:fs";

test("verified deals replay in the browser across the rotation boundary", async ({page}, info) => {
  test.setTimeout(90000);
  fs.mkdirSync(info.outputDir, {recursive:true});
  execFileSync(process.execPath, ["scripts/verify-arcade-deals.mjs"], {
    env:{...process.env, PROOF_DIR:info.outputDir}
  });
  const proofs = slug => JSON.parse(fs.readFileSync(info.outputPath(slug + ".json"),"utf8"));
  const golf = proofs("golf-solitaire"), mines = proofs("minesweeper");
  for (const i of [0,729,730]) {
    for (const wrap of [false,true]) {
      await page.goto("/play/golf-solitaire/?daily=" + (20801+i) + "&wrap=" + Number(wrap));
      await expect(page.locator("#gs-wrap")).toHaveAttribute("aria-pressed",String(wrap));
      await page.evaluate(path => {
        for (const col of path) document.querySelector(col === 7 ? "#gs-draw" : '.gs-card.playable[data-col="'+col+'"]').click();
      }, golf[i%730]);
      await expect(page.locator("#gs-status")).toContainText("Cleared");
    }
    await page.goto("/play/minesweeper/?logic=1&daily=" + (20801+i));
    await page.evaluate(path => {
      for (const cell of path) {
        if (cell < 0) continue;
        const el = document.querySelector('[data-i="'+cell+'"]');
        if (!el.classList.contains("is-open")) el.click();
      }
    }, mines[i%730]);
    await expect(page.locator("#ms-status")).toContainText("Cleared");
  }
});

test("daily links resume the matching rule and board, and restart stays playable", async ({page}) => {
  await page.goto("/play/golf-solitaire/?daily=20802&wrap=1");
  await page.locator("#gs-draw").click();
  await page.reload();
  await page.getByRole("button",{name:"Resume game"}).click();
  await expect(page.locator("#gs-wrap")).toHaveAttribute("aria-pressed","true");
  await page.goto("/play/golf-solitaire/?daily=20803&wrap=0");
  await expect(page.locator("#gs-wrap")).toHaveAttribute("aria-pressed","false");
  await expect(page.getByRole("button",{name:"Resume game"})).toHaveCount(0);
  await page.goto("/play/minesweeper/?logic=1&daily=20801");
  await page.locator(".logic-start").click();
  const count = await page.locator(".is-open").count();
  await page.reload();
  await page.getByRole("button",{name:"Resume game"}).click();
  await expect(page.locator(".is-open")).toHaveCount(count);
  await page.locator(".tb-mode").click();
  await page.locator("#ms-logic").click();
  await expect(page.locator(".logic-start")).toBeVisible();
  await page.locator("#ms-new").click();
  await expect(page.locator(".logic-start")).toHaveCount(0);
});
