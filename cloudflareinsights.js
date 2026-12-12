// Keep per-page settings (including spa:false on readers) on the loader.
(function (loader) {
  "use strict";
  function skip() {
    // Store redirects listen for a blocked beacon so they can proceed immediately.
    loader.dispatchEvent(new Event("error"));
  }
  var nav = navigator;
  if (location.hostname !== "www.snackpackuniverse.com" || nav.webdriver ||
      /HeadlessChrome|ChromeHeadless|Lighthouse|PhantomJS/i.test(nav.userAgent) ||
      nav.globalPrivacyControl || nav.doNotTrack === "1" || window.doNotTrack === "1") return skip();
  try { if (localStorage.getItem("sp.analytics.off") === "1") return skip(); } catch (_) {}
  var script = document.createElement("script");
  script.src = "https://static.cloudflareinsights.com/beacon.min.js";
  script.setAttribute("data-cf-beacon", loader.getAttribute("data-cf-beacon"));
  script.onerror = skip;
  document.head.appendChild(script);
})(document.currentScript);
