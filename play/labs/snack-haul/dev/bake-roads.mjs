// Run with node dev/bake-roads.mjs, then node dev/make-manifest.mjs.
import { chromium } from "playwright";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const dir = fileURLToPath(new URL("../", import.meta.url));
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
try {
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  await page.route("**/*", (r) => {
    const f = path.join(dir, new URL(r.request().url()).pathname);
    if (!f.startsWith(dir) || !fs.existsSync(f)) return r.fulfill({ status: 404 });
    if (f === dir + "app.js")
      return r.fulfill({
        contentType: "text/javascript",
        body: fs.readFileSync(f, "utf8").replace("function tick(now) {", "function tick(now) {return;"),
      });
    if (f === dir + "render3d.js")
      return r.fulfill({
        contentType: "text/javascript",
        body:
          'import { bake } from "./dev/bake-light.js";\n' +
          fs
            .readFileSync(f, "utf8")
            .replace(
              /lightStage\(this,\s*meadow,\s*roadMesh,\s*x0,\s*x1,\s*seed,\s*whenReady\);/,
              "window.baked=bake(this,meadow,roadMesh,x0,x1,seed);",
            ),
      });
    return r.fulfill({ path: f });
  });
  await page.goto("http://local.test/index.html?full=1&date=2026-10-15");
  await page.waitForFunction(() => window.__snackHaul?.assets.done);
  const jobs = await page.evaluate(() => {
    const { SH, world, assets } = window.__snackHaul;
    if (assets.failed.length) throw Error(assets.failed.join(","));
    world().setQuality("high");
    return [
      ...SH.DELIVERIES,
      ...SH.SIDE,
      ...SH.WINTER_ROUTES,
      SH.WINTER_BONUS,
      ...SH.WINTER_DOORS,
      ...SH.WINTER_ORDERS,
    ].flatMap((d) => (d.region === 0 && !d.winter ? [d.id, "winter-" + d.id] : [d.id]));
  });
  for (const file of jobs) {
    if (
      process.argv.includes("--missing") &&
      fs.existsSync(path.join(dir, "assets/art/finish/" + file + ".webp"))
    )
      continue;
    const bytes = await page.evaluate((file) => {
      const { SH, world } = window.__snackHaul;
      const snow = /^winter-(bakery|back|bonus)-/.test(file),
        id = snow ? file.slice(7) : file;
      const d = SH.findDelivery(id) || SH.winterDelivery(id);
      const g = SH.createGame({ delivery: d, truck: "pickup", upgrades: {} });
      window.baked = null;
      world().setStage(
        g.terrain,
        g.regionIndex,
        id,
        snow || d.snowy || d.winter,
        d.twist === "blizzard",
        d.light,
      );
      return window.baked;
    }, file);
    if (!bytes) throw Error(file);
    fs.writeFileSync(path.join(dir, "assets/art/finish/" + file + ".webp"), Buffer.from(bytes, "base64"));
  }
  console.log("Baked", jobs.length, "road maps");
} finally {
  await browser.close();
}
