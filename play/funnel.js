/* funnel.js — shared download-funnel + milestone donation prompt for the
   SnackPack web arcade. Tasteful and rate-limited: shows at most once per
   day, and never interrupts active play (only fires on a win or after a
   long, continuous dwell). */
(function () {
  "use strict";

  // The tip link carries the game it came from as Stripe's client_reference_id,
  // for example play-chess-modal (see scripts/tag-stripe-links.mjs for static links).
  var GAME_SLUG = (location.pathname.match(/\/play\/([a-z0-9-]+)/i) || [])[1];
  var STRIPE_URL = "https://buy.stripe.com/14A00k7Gi4TF3wl6AL0VO04?client_reference_id=" +
    (GAME_SLUG ? "play-" + GAME_SLUG.toLowerCase() : "play") + "-modal";
  // Default to Brain Games (Vol 1). A page can point the funnel at a different
  // app by setting window.SP_PLAY_URL before this script loads (e.g. Vol 2).
  //
  // This goes through a /go/ interstitial rather than straight to Play, so the
  // modal's clicks are countable: Cloudflare Web Analytics has no custom
  // events, so a rendered page view is the only click signal available. The
  // interstitial carries the referrer this URL used to (arcade/funnel-modal),
  // so Play attribution is unchanged -- see scripts/build-go-links.mjs.
  //
  // Keep it ABSOLUTE. playTarget() below tests /^https?:/ to decide on a new
  // tab, so a root-relative path here would silently stop the modal opening
  // Play in a new tab. build-go-links.mjs regenerates this line and
  // build-play-links.mjs asserts its shape; both fail the build if it drifts.
  var DEFAULT_PLAY_URL = "https://www.snackpackuniverse.com/go/arcade/funnel-modal/braingames/";
  var DEFAULT_PLAY_LABEL = "Get the free app on Android";
  function playUrl() { return window.SP_PLAY_URL || DEFAULT_PLAY_URL; }
  // Apps that are also on the App Store. Their /go/ pages send iPhone and iPad
  // visitors to Apple (scripts/build-go-links.mjs), so on those devices the
  // prompt names the App Store instead of promising an Android app.
  var IOS_APPS = /\/go\/[^/]+\/[^/]+\/(braingames|abcalphabet|snackhaul|sentencesspelling)\/$/;
  // iPadOS reports a Mac user agent; touch points tell the two apart.
  var APPLE_DEVICE = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  function onAppStore() { return APPLE_DEVICE && IOS_APPS.test(playUrl()); }
  function onStore() { return onAppStore() ? "on the App Store" : "on Android"; }
  // The soccer and World Cup games point the funnel at /world-cup/ rather than
  // a Play listing, so they need an honest label — the default promises an
  // Android app the link doesn't lead to.
  function playLabel() {
    // A page label can say "{store}" to get "on the App Store" or "on Android".
    if (window.SP_PLAY_LABEL) return window.SP_PLAY_LABEL.replace("{store}", onStore());
    return onAppStore() ? "Get the free app on the App Store" : DEFAULT_PLAY_LABEL;
  }
  // Only send users off-site in a new tab; internal links should stay put.
  function playTarget() { return /^https?:/i.test(playUrl()) ? ' target="_blank" rel="noopener"' : ""; }
  var DWELL_MS = 10 * 60 * 1000; // 10 minutes of continuous play
  var SHOWN_KEY = "sp_donate_shown_on";

  // The player's own calendar day. toISOString() is UTC, so "once a day"
  // reset mid-evening for anyone west of Greenwich.
  function todayStamp() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function shownToday() {
    try {
      return localStorage.getItem(SHOWN_KEY) === todayStamp();
    } catch (e) {
      return false;
    }
  }

  function markShown() {
    try {
      localStorage.setItem(SHOWN_KEY, todayStamp());
    } catch (e) {}
  }

  var modal = null;

  function buildModal() {
    if (modal) return modal;
    var backdrop = document.createElement("div");
    backdrop.className = "sp-modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", "Support SnackPack Studios");
    backdrop.innerHTML =
      '<div class="sp-modal">' +
      '<button class="sp-modal-close" type="button" aria-label="Close">&times;</button>' +
      '<div class="sp-emoji" aria-hidden="true">🍪</div>' +
      '<h2 class="sp-modal-title"></h2>' +
      '<p class="sp-modal-body"></p>' +
      '<div class="sp-modal-actions">' +
      '<a class="btn btn-primary" target="_blank" rel="noopener" href="' + STRIPE_URL + '">Tip the studio</a>' +
      '<a class="btn btn-secondary"' + playTarget() + ' href="' + playUrl() + '">' + playLabel() + "</a>" +
      '<button class="sp-dismiss-link" type="button">Maybe later</button>' +
      "</div>" +
      "</div>";

    if (document.querySelector(".brain-offer") && playUrl().endsWith("/braingames/")) {
      backdrop.querySelector(".btn-secondary").dataset.store = onAppStore() ? "apple" : "play";
    }

    function close() {
      backdrop.classList.remove("is-open");
    }
    backdrop.querySelector(".sp-modal-close").addEventListener("click", close);
    backdrop.querySelector(".sp-dismiss-link").addEventListener("click", close);
    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop) close();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") close();
    });

    document.body.appendChild(backdrop);
    modal = backdrop;
    return modal;
  }

  // Classes play here (Nov 2026: a Honduran school, weekdays around 9 am).
  // Children in a lesson should not be asked for a tip, so the prompt waits
  // for evenings and weekends in the player's own time zone. Not stamped as
  // shown, so a later home session can still see it.
  function schoolHours() {
    var d = new Date();
    var day = d.getDay(), hour = d.getHours();
    return day >= 1 && day <= 5 && hour >= 8 && hour < 15;
  }

  function openModal(title, body) {
    if (shownToday() || schoolHours()) return;
    markShown();
    var m = buildModal();
    m.querySelector(".sp-modal-title").textContent = title;
    m.querySelector(".sp-modal-body").textContent = body;
    m.classList.add("is-open");
  }

  // ── Dwell timer ──────────────────────────────────
  // Counts continuous, visible time on the page. Resets nothing; once the
  // user has spent DWELL_MS actively on the page, gently surface the prompt.
  var dwell = 0;
  var last = Date.now();
  var dwellFired = false;

  function tick() {
    var now = Date.now();
    if (!document.hidden) {
      dwell += now - last;
    }
    last = now;
    if (!dwellFired && dwell >= DWELL_MS) {
      dwellFired = true;
      openModal(
        "Enjoying the time here?",
        "You've been playing for a while — we love that. We're a tiny, ad-free studio. A small tip keeps the lights on, or grab the free app to play offline and keep your stats."
      );
    }
  }
  setInterval(tick, 15000);
  document.addEventListener("visibilitychange", function () {
    last = Date.now();
  });

  // ── Public API ───────────────────────────────────
  window.SnackPack = window.SnackPack || {};
  // "on the App Store" or "on Android", for pages that write their own prompt text.
  window.SnackPack.onStore = onStore;

  // Call on a win / milestone. Fires the prompt after a short beat so the
  // player can enjoy the win first.
  window.SnackPack.celebrate = function (opts) {
    opts = opts || {};
    setTimeout(function () {
      openModal(
        opts.title || "Nice win! 🎉",
        opts.body ||
          "Glad you're having fun. We build these calm, ad-free games as a tiny studio — a small tip helps, or try the app free with no ads " +
            onStore() + " to play offline with saved stats and streaks."
      );
    }, opts.delay != null ? opts.delay : 900);
  };

  // Anonymous game start and win counts. See game-events.js and /privacy/arcade/.
  var events = document.createElement("script");
  events.src = "/play/game-events.js";
  events.async = false;
  document.head.appendChild(events);

  // Optional profiles: does nothing unless the player has signed in. See account.js.
  var account = document.createElement("script");
  account.src = "/play/account.js";
  account.async = false;
  document.head.appendChild(account);
})();
