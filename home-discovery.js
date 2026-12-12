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
