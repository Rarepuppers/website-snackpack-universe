import { waitForPaint } from "./paint.mjs";

// Playwright supplies an isolated context for each test. Explicitly disable
// Chromium's HTTP cache as well as service workers before the first request.
export async function coldLoad(page, slug, draw = false) {
  const session = await page.context().newCDPSession(page);
  await session.send("Network.enable");
  await session.send("Network.setCacheDisabled", { cacheDisabled: true });
  const bodies = new Map();
  page.on("response", response => {
    const url = response.url();
    if (bodies.has(url) || /cloudflareinsights|cdn-cgi/.test(url)) return;
    bodies.set(url, response.body().then(body => body.length).catch(() => 0));
  });
  await page.goto('/play/' + slug + '/');
  if (draw) {
    await page.mouse.move(10, 10);
    await waitForPaint(page);
  }
  await page.waitForLoadState("networkidle");
  const sizes = await Promise.all(bodies.values());
  return { kb: Math.round(sizes.reduce((sum, n) => sum + n, 0) / 1024), urls: [...bodies.keys()] };
}
