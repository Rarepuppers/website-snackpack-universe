// Navigation has fired load. Let fonts finish and allow resize observers
// and the next paint to run before reading geometry or taking a snapshot.
export async function waitForPaint(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}
