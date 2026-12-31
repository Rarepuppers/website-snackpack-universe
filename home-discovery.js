(function () {
  "use strict";
  var actions = document.querySelector(".hero-actions");
  function stored(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (_) { return null; }
  }
  var recent = stored("sp_recent");
  var book = stored("snackpack.reading.position.v1");
  function resume(label, href) {
    var link = document.createElement("a");
    link.className = "text-link";
    link.href = href;
    link.textContent = label;
    document.querySelector(".hero-quick").appendChild(link);
  }
  if (Array.isArray(recent) && recent.length) resume("Recent games →", "/play/#games");
  if (book && !book.completed && /^[a-z0-9-]+$/.test(book.slug) && Number.isInteger(book.page) && book.page > 0)
    resume("Continue reading →", "/read/" + book.slug + "/#page-" + book.page);

  // Resolve only fixed destinations. Never send the URL, stored progress or query string.
  var debug = Array.isArray(window.SP_EVENTS_DEBUG) && window.SP_EVENTS_DEBUG;
  if (stored("sp.analytics.off") === 1 || navigator.globalPrivacyControl ||
      navigator.doNotTrack === "1" || window.doNotTrack === "1") return;
  if (!debug && (location.hostname !== "www.snackpackuniverse.com" || navigator.webdriver ||
      /HeadlessChrome|ChromeHeadless|Lighthouse|PhantomJS/i.test(navigator.userAgent))) return;
  var destinations = {"/play/":"play", "/read/":"read", "/apps/":"apps",
    "/play/thirteen/":"thirteen", "/play/2048/":"2048", "/play/table-tennis/":"table-tennis",
    "/play/pinball/":"pinball", "/read/pip-sits/":"pip-sits",
    "/read/panda-cake-discovers-her-abcs/":"abcs"};
  document.addEventListener("click", function (event) {
    var link = event.target.closest(".hero-actions a, .pick-row a");
    if (!link || !destinations[link.pathname]) return;
    var path = "/home/" + (actions.contains(link) ? "destination/" : "pick/") + destinations[link.pathname];
    if (debug) { debug.push(path); return; }
    var params = new URLSearchParams({p:path, t:path, e:"true", rnd:Math.random().toString(36).slice(2)});
    fetch("https://snackpack.goatcounter.com/count?" + params, {
      mode:"no-cors", credentials:"omit", referrerPolicy:"no-referrer", keepalive:true
    }).catch(function () {});
  });
})();

// All visitors ring in 2027 together at midnight in New York.
(() => {
  const card = document.querySelector('[data-home-feature="new-year"]');
  const midnight = Date.parse("2027-01-01T00:00:00-05:00");
  if (!card || Date.now() < Date.parse("2026-12-31T00:00:00-05:00") ||
      Date.now() >= Date.parse("2027-01-08T00:00:00-05:00")) return;

  const art = card.querySelector(".home-event-art");
  const title = card.querySelector("strong");
  const caption = title.nextElementSibling;
  art.style.aspectRatio = "2 / 1";
  art.setAttribute("role", "img");
  art.setAttribute("aria-label", "Countdown to 2027. Corgi-on-the-Cob, Panda-Cake and Sub-Zero hold up 3, 2, 1.");
  art.style.backgroundImage = 'url("/assets/2027-countdown.webp")';
  card.closest(".hero-card").classList.add("new-year-2027");
  title.setAttribute("role", "timer");
  caption.textContent = "Until midnight in New York";
  const fireworks = new Image();
  fireworks.src = "/assets/2027-celebration.webp";
  let timer;

  function update() {
    clearTimeout(timer);
    const remaining = midnight - Date.now();
    if (remaining <= 0) {
      art.style.backgroundImage = 'url("' + fireworks.src + '")';
      art.setAttribute("aria-label", "Happy New Year 2027! The friends cheer under fireworks.");
      title.removeAttribute("role");
      title.textContent = "New Year around the World";
      caption.textContent = "Happy 2027 from all of us at SnackPack Studios!";
      document.removeEventListener("visibilitychange", update);
      return;
    }
    const seconds = Math.ceil(remaining / 1000);
    title.textContent = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map(value => String(value).padStart(2, "0")).join(":");
    timer = setTimeout(update, remaining % 1000 || 1000);
  }
  document.addEventListener("visibilitychange", update);
  update();
})();
