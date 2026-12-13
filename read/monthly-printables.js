/* Display the current and following calendar months in the visitor's timezone. */
(() => {
  const shelves = [...document.querySelectorAll("[data-monthly-printables]")];
  if (!shelves.length) return;

  const padding = (month) => String(month).padStart(2, "0");
  const monthKey = (date) => `${date.getFullYear()}-${padding(date.getMonth() + 1)}`;
  const nav = window.navigator;
  const debug = Array.isArray(window.SP_EVENTS_DEBUG) ? window.SP_EVENTS_DEBUG : null;
  let disabled = false;
  try { disabled = localStorage.getItem("sp.analytics.off") === "1"; } catch (_) {}
  const optedOut = disabled || nav.globalPrivacyControl === true || nav.doNotTrack === "1" || window.doNotTrack === "1";
  const automated = nav.webdriver === true || /HeadlessChrome|ChromeHeadless|PhantomJS|Lighthouse/i.test(nav.userAgent || "");
  const countOnThisPage = !optedOut && (debug || (location.hostname === "www.snackpackuniverse.com" && !automated));
  const sent = new Set();

  function count(card, action) {
    if (!countOnThisPage) return;
    const shelf = card.closest("[data-monthly-printables]");
    const path = `/printables/${card.dataset.printableMonth}/${shelf.dataset.monthlyPrintables}/${action}`;
    if (sent.has(path)) return;
    sent.add(path);
    if (debug) {
      debug.push(path);
      return;
    }
    const params = new URLSearchParams({ p: path, t: path, e: "true", rnd: Math.random().toString(36).slice(2) });
    new Image().src = `https://snackpack.goatcounter.com/count?${params}`;
  }

  const observer = countOnThisPage && "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.intersectionRatio < 0.5 || entry.target.hidden) continue;
          count(entry.target, "view");
          observer.unobserve(entry.target);
        }
      }, { threshold: 0.5 })
    : null;

  let timer;
  function refresh() {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const months = new Set([monthKey(now), monthKey(next)]);
    for (const shelf of shelves) {
      let visible = false;
      for (const card of shelf.querySelectorAll("[data-printable-month]")) {
        card.hidden = !months.has(card.dataset.printableMonth);
        if (card.hidden) {
          observer?.unobserve(card);
        } else {
          visible = true;
          observer?.observe(card);
        }
      }
      shelf.hidden = !visible;
      if (shelf.dataset.monthlyPrintables !== "book") {
        let fallback = shelf.parentNode.querySelector(".colouring-fallback");
        if (!fallback) {
          fallback = document.createElement("a");
          fallback.className = "shell text-link colouring-fallback";
          fallback.href = "/read/colouring/";
          fallback.textContent = "Free colouring sheets and drawing activities";
          shelf.after(fallback);
        }
        fallback.hidden = visible;
      }
    }
    clearTimeout(timer);
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    timer = setTimeout(refresh, midnight - now + 100);
  }

  for (const shelf of shelves) {
    shelf.addEventListener("click", (event) => {
      const link = event.target.closest("a[download]");
      const card = link?.closest("[data-printable-month]");
      if (card && !card.hidden) count(card, "download");
    });
  }
  window.addEventListener("pageshow", refresh);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });
  refresh();
})();
