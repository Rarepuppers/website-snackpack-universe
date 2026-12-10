import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";

const require = createRequire(import.meta.url);
const { PDFDocument, decodePDFRawStream } = require("../../read/printables/editor/vendor/pdf-lib-1.17.1.min.js");
const route = "/read/printables/editor/?month=2026-12&paper=letter";

test("places, moves, mirrors and exports a worksheet with its original page size", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(route);
  await expect(page.getByRole("heading", { name: "A parcel for a friend" })).toBeVisible();
  await expect(page.getByLabel("Paper size")).toHaveValue("letter");
  const paper = page.getByRole("group", { name: "Drawing sheet", exact: true });
  await paper.scrollIntoViewIfNeeded();
  const bounds = await paper.boundingBox();
  await paper.click({ position: { x: bounds.width * 0.25, y: bounds.height * 0.72 } });
  const original = paper.getByRole("button", { name: "Character 1, small, original" });
  await expect(original).toHaveAttribute("aria-pressed", "true");
  const start = await original.boundingBox();
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(start.x + start.width / 2 + 20, start.y + start.height / 2 + 8);
  await page.mouse.up();
  expect((await original.boundingBox()).x).toBeGreaterThan(start.x + 15);

  await page.getByText("Large", { exact: true }).click();
  await page.getByText("Mirrored", { exact: true }).click();
  const mirrored = paper.getByRole("button", { name: "Character 1, large, mirrored" });
  await expect(mirrored).toHaveAttribute("aria-pressed", "true");
  expect((await mirrored.boundingBox()).width).toBeGreaterThan(start.width * 1.7);
  await mirrored.press("ArrowRight");
  await page.getByLabel("Paper size").selectOption("a4");
  await expect(mirrored).toBeVisible();
  await page.getByLabel("Paper size").selectOption("letter");

  const wait = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  const file = await wait;
  expect(file.suggestedFilename()).toBe("snackpack-2026-12-letter-custom.pdf");
  const bytes = [];
  for await (const chunk of await file.createReadStream()) bytes.push(chunk);
  const pdf = await PDFDocument.load(Buffer.concat(bytes));
  const [printed] = pdf.getPages();
  expect(printed.getSize()).toEqual({ width: 612, height: 792 });
  const draw = printed.node.Contents().asArray().map((stream) =>
    Buffer.from(decodePDFRawStream(pdf.context.lookup(stream)).decode()).toString()
  ).join("\n");
  expect(draw).toMatch(/-159\.12 0 0 [\d.]+ 0 0 cm/);
  await expect(page.getByText("Your PDF is ready.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("supports keyboard placement and removal with the other month's character", async ({ page }) => {
  await page.goto("/read/printables/editor/?month=2027-02&paper=a4");
  const add = page.getByRole("button", { name: "Add to drawing box" });
  await add.press("Enter");
  const stamp = page.getByRole("button", { name: "Character 1, small, original" });
  await expect(stamp).toBeFocused();
  const start = await stamp.boundingBox();
  await stamp.press("ArrowUp");
  expect((await stamp.boundingBox()).y).toBeLessThan(start.y);
  await stamp.press("Delete");
  await expect(stamp).toHaveCount(0);
  await expect(add).toBeFocused();
  await expect(page.getByRole("link", { name: "Original PDF" })).toHaveAttribute("href", "/read/printables/2027-02-a4.pdf");
});
