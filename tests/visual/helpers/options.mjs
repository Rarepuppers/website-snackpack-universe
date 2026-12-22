// Open the responsive controls through the same button players use.
export async function openOptions(page) {
  // Card games keep their choices in a panel behind the current mode.
  const mode = page.locator(".tb-mode");
  if (await mode.count()) { await mode.click(); return; }
  const toggle = page.locator(".sp-options-toggle");
  if (await toggle.isVisible() && await toggle.getAttribute("aria-expanded") === "false") {
    await toggle.click();
  }
}
