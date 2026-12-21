// One fixed action per location per page. Never collect search terms, drawings,
// reading lists, visitor IDs, referring URLs or query strings.
(() => {
  const debug = Array.isArray(window.SP_EVENTS_DEBUG) ? window.SP_EVENTS_DEBUG : null;
  if (window.SPReadCount || (!debug && location.hostname !== "www.snackpackuniverse.com")) return;
  try { if (localStorage.getItem("sp.analytics.off") === "1") return; } catch (_) {}
  const n = navigator;
  if (n.globalPrivacyControl || n.doNotTrack === "1" || window.doNotTrack === "1" ||
      (!debug && (n.webdriver || /HeadlessChrome|ChromeHeadless|PhantomJS|Lighthouse/i.test(n.userAgent)))) return;
  const seen = new Set();
  function count(source, action) {
    if (![source, action].every(value => /^[a-z0-9-]{1,100}$/.test(value))) return;
    const path = "/library/" + source + "/" + action;
    if (seen.has(path)) return;
    seen.add(path);
    if (debug) return debug.push(path);
    const query = new URLSearchParams({p:path, t:path, e:"true", rnd:Math.random().toString(36).slice(2)});
    fetch("https://snackpack.goatcounter.com/count?" + query, {
      mode:"no-cors", credentials:"omit", keepalive:true, referrerPolicy:"no-referrer"
    }).catch(() => {});
  }

  const here = location.pathname;
  const book = document.querySelector(".story-page-card") && here.split("/")[2];
  const group = book || (here === "/read/" ? "shelf" : here === "/" ? "home" :
    here.includes("/guides/") ? "guide" : here.includes("/collections/") ? "collection" :
    here.includes("/events/") ? "season" : here.split("/").filter(Boolean).pop());
  // Only a visible landing counts. The QR image and clickable PDF
  // annotations deliberately have different targets, even on the same page.
  const via = location.hash === "#pdf-qr" ? "pdf-qr" : location.hash === "#pdf-link" ? "pdf-link" : null;
  if (via) {
    history.replaceState(history.state, "", location.pathname + location.search);
    const opened = () => {
      if (document.hidden) return;
      document.removeEventListener("visibilitychange", opened);
      count(group, via);
    };
    document.addEventListener("visibilitychange", opened);
    opened();
  }
  if (document.currentScript?.hasAttribute("data-pdf-only")) return;
  window.SPReadCount = count;
  const slug = a => a.pathname.split("/")[2];
  const placement = a => a.closest(".hero-preview") ? "popular" :
    a.closest(".read-season") ? "seasonal" : document.body.classList.contains("finding-books") ? "results" : "browse";
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      for (const {target,intersectionRatio} of entries) {
        if (intersectionRatio < 0.5 || document.hidden) continue;
        if (target.dataset.sheet) count(target.dataset.sheet,"sheet-view");
        else count(slug(target), placement(target) + "-view");
      }
    }, {threshold:0.5});
    document.querySelectorAll(".read-library-card,.library-popular a,.read-season-book,[data-sheet]").forEach(el=>observer.observe(el));
  }
  function click(e) {
    if (e.type === "auxclick" && e.button !== 1) return;
    const a = e.target.closest?.("a[href]");
    if (!a || (here === "/" && !a.pathname.startsWith("/read/"))) return;
    if (a.hostname === "buy.stripe.com") return count(group,"tip-click");
    if (/^(apps\.apple\.com|play\.google\.com)$/.test(a.hostname) || a.pathname.startsWith("/go/read/")) {
      return count(group, a.hostname === "apps.apple.com" ? "apple-tap" : "play-tap");
    }
    if (a.origin !== location.origin) return;
    if (via && a.pathname === "/apps/snackpack-1-abcs-alphabet/") count(group, via + "-abcs");
    if (a.pathname.startsWith("/apps/")) return count(group,"app-info");
    if (a.closest(".library-actions")) count(group, "choose-" + ["read","print","colour","teach"][Array.from(a.parentNode.children).indexOf(a)]);
    if (a.closest("#resource-results")) count("shelf","resource-open");
    if (a.closest("[data-read-continue]") || a.hasAttribute("data-resume-book")) count(group,"resume");
    if (a.closest(".story-next") && a.pathname.startsWith("/read/")) count(group,"next-book");
    if (a.closest(".read-library-card,.library-popular,.read-season")) count(slug(a),placement(a)+"-open");
    if ((a.pathname.startsWith("/read/") || a.closest(".library-actions")) && !book && !a.pathname.endsWith(".pdf")) {
      if (!seen.has("/library/"+group+"/first-action")) {
        count(group,"first-action");
        count(group,"first-"+(a.pathname === "/for-teachers/" ? "teach" : slug(a)||"shelf"));
      }
      if (slug(a)) count(group,"open-"+slug(a));
    }
    if (a.pathname.endsWith(".pdf")) {
      const name = a.pathname.split("/").pop().slice(0,-4);
      count(group,(a.hasAttribute("download") ? "download-" : "open-pdf-")+name);
    }
  }
  document.addEventListener("click",click,true);
  document.addEventListener("auxclick",click,true);
})();
