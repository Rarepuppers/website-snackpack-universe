/* game-events.js -- anonymous arcade counts.
 *
 * Cloudflare Web Analytics only sees page arrivals, so it cannot say which
 * games get played. This sends fixed event names and nothing else: no IDs,
 * scores or free text. Repeat play uses a local completion flag.
 *
 * On a game page (loaded by funnel.js):
 *   start             first real input in the game area (a page view is not a game)
 *   first-move        first solo play or pass (Thirteen), first successful slide (2048) or grid digit edit (Killer Sudoku) or launch (Snacky Worm)
 *   app-reminder-shown  the Thirteen app reminder was displayed
 *   store-badge-click   the Thirteen Google Play badge was opened
 *   store-reminder-click  the Thirteen reminder's Google Play link was opened
 *   store-badge-apple / store-result-apple  the same on the App Store (Brain Games Vol 1, iPhone and iPad)
 *   win               SnackPack.celebrate was called (losses are not counted)
 *   daily             today's daily puzzle completed (daily-state.js)
 *   class-start      play began after opening a teacher link
 *   class-daily      today's daily was completed after opening a teacher link
 *   friends           a Thirteen friend table was used (rooms.js)
 *   online            "Join an open table" was chosen on Thirteen (rooms.js)
 *   together          a Thirteen online deal started with 2+ people seated (rooms.js)
 *   time-<bucket>     after a start, how long the page was in view, sent once
 *                     when the page is hidden: under-1m, 1-5m, 5-15m, 15m-plus
 * On the /play/ hub (loaded by hub.js):
 *   hub/<slug>        a game tile was opened
 *   hub-position/<p>  where that tile sat: 1-5, 6-12, 13-plus, recent, featured or together
 *
 * On the Thirteen rules guide:
 *   guide-to-play     first click to the browser game in a guide page visit
 *
 * Browsers that send Global Privacy Control or Do Not Track, and automated
 * browsers, send nothing. Keep /privacy/arcade/ in step with anything sent here.
 * Tests set window.SP_EVENTS_DEBUG = [] to collect paths instead of sending.
 */
(function () {
  "use strict";

  var ENDPOINT = "https://snackpack.goatcounter.com/count";
  var debug = Array.isArray(window.SP_EVENTS_DEBUG) ? window.SP_EVENTS_DEBUG : null;
  if (!debug && location.hostname !== "www.snackpackuniverse.com") return;
  if (window.__spGameEvents) return; // never wire twice
  window.__spGameEvents = true;

  var nav = window.navigator || {};
  try { if (localStorage.getItem("sp.analytics.off") === "1") return; } catch (_) {}
  var optedOut = nav.globalPrivacyControl === true || [nav.doNotTrack, window.doNotTrack].some(function (value) { return value === "1" || value === "yes"; });
  var automated = nav.webdriver === true || /HeadlessChrome|ChromeHeadless|PhantomJS|Lighthouse/i.test(nav.userAgent || "");
  if (optedOut || (automated && !debug)) return;

  function send(path, title, keepalive) {
    try { if (localStorage.getItem("sp.analytics.off") === "1") return; } catch (_) {}
    path = "/arcade/" + path;
    if (debug) { debug.push(path); return; }
    var query = "p=" + encodeURIComponent(path) + "&t=" + encodeURIComponent(title) +
      "&e=true&rnd=" + Math.random().toString(36).slice(2);
    var url = ENDPOINT + "?" + query;
    if (keepalive && window.fetch) {
      window.fetch(url, { mode: "no-cors", keepalive: true, credentials: "omit", referrerPolicy: "no-referrer" }).catch(function () {});
    } else {
      new Image().src = url;
    }
  }

  // The collection serves several games on each page. Never use a URL fragment
  // or search string as an event name, and never count a restored final screen.
  var seen = new Set(), observer, surface;
  var sourceViews = new Set();
  function sourceOf(tile) {
    return ["search", "rotation", "suggested"].includes(tile.dataset.discovery) ? tile.dataset.discovery : "";
  }
  function observe(root, name) {
    if (!root || !window.IntersectionObserver) return;
    surface = name;
    if (observer) observer.disconnect();
    observer = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        var tile = entry.target, id = tile.dataset.catalogId || tile.dataset.slug;
        if (entry.intersectionRatio < 0.5 || !entry.isIntersecting || document.hidden ||
            !tile.isConnected || !id) return;
        var source = sourceOf(tile);
        if (source && !sourceViews.has(id + "/" + source)) {
          sourceViews.add(id + "/" + source);
          send(id + "/" + source + "-view", id + " " + source + " view");
        }
        if (seen.has(id)) return;
        seen.add(id);
        if (name !== "hub") observer.unobserve(tile);
        send(id + "/" + surface + "-view", id + " " + surface + " view");
      });
    }, {threshold: 0.5});
    root.querySelectorAll("a[data-catalog-id],a.game-tile[data-slug]").forEach(function(tile) {
      if (name === "hub" || !seen.has(tile.dataset.catalogId || tile.dataset.slug)) observer.observe(tile);
    });
  }
  document.addEventListener("visibilitychange", function() {
    if (surface && !document.hidden) observe(document.querySelector(surface === "hub" ? "#games .game-grid" : "#list"), surface);
  });

  if (location.pathname.startsWith("/play/together/")) {
    // The caller selects the fixed slug from the Game Night catalogue, never the URL.
    window.gameNightEvent = function (id, action) {
      if (!/^[a-z0-9-]+$/.test(id) || !["start", "complete", "tip-line-shown", "tip-line-click", "tip-line-dismiss", "tip-line-hide"].includes(action)) return;
      send(id + "/" + action, id + " " + action, true);
    };
    return;
  }

  if (location.pathname.startsWith("/play/brain-games/")) {
    window.observeArcadeTiles = function(root) { observe(root, "catalog"); };
    var playing = new Set();
    var collection = new Set((window.arcadeGames || []).map(function (g) { return g.id; }));
    window.brainEvent = function (id, action) {
      if (!collection.has(id) || !["discover","complete","start","app-info","store-play","store-apple"].includes(action)) return;
      try {
        if (localStorage.getItem("sp.analytics.off") === "1") return;
      } catch (_) {}
      if (action === "start") {
        if (playing.has(id)) return;
        playing.add(id);
        try {
          if (localStorage.getItem("sp.brain.completed." + id) === "1")
            send(id + "/replay-start", id + " replay start", true);
        } catch (_) {}
      }
      if (action === "complete") playing.delete(id);
      send(id + "/" + action, id + " " + action, true);
      if (action !== "complete") return;
      try {
        var key = "sp.brain.completed." + id;
        if (localStorage.getItem(key) === "1") send(id + "/repeat", id + " repeat", true);
        else localStorage.setItem(key, "1");
      } catch (_) {}
    };
    return;
  }

  if (location.pathname === "/guides/thirteen-tien-len-rules/") {
    var guidePlaySent = false;
    function countGuidePlay(event) {
      if (guidePlaySent || (event.type === "auxclick" && event.button !== 1)) return;
      var link = event.target?.closest?.("main a[href]");
      if (!link || link.origin !== location.origin || link.pathname !== "/play/thirteen/") return;
      guidePlaySent = true;
      send("thirteen/guide-to-play", "Thirteen rules guide to game", true);
    }
    document.addEventListener("click", countGuidePlay);
    document.addEventListener("auxclick", countGuidePlay);
    return;
  }

  window.SnackPack = window.SnackPack || {};

  // Fixed, non-identifying placement counts, once per page. A tap says
  // nothing about whether an install or payment completed.
  var placement = document.querySelector(".brain-offer")?.dataset.arcadeSource ||
    location.pathname.match(/^\/play\/([a-z0-9-]+)\/$/)?.[1];
  if (placement && document.querySelector(".foot-support")) {
    var seen = new Set();
    window.SnackPack = window.SnackPack || {};
    window.SnackPack.offerEvent = function (action) {
      if (!["offer-eligible", "offer-shown", "offer-dismiss", "offer-hide", "offer-replay",
          "tip-menu-open", "tip-menu-click", "tip-footer-view", "tip-footer-click", "tip-return-click",
          "tip-line-shown", "tip-line-click", "tip-line-dismiss", "tip-line-hide"].includes(action) || seen.has(action)) return;
      seen.add(action);
      send(placement + "/" + action, placement + " " + action, true);
    };
    var record = window.SnackPack.offerEvent;
    if (window.IntersectionObserver) {
      var views = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (document.hidden || !entry.isIntersecting || entry.intersectionRatio < 0.5 || !entry.target.isConnected) return;
          record(entry.target.matches(".sp-suggestion") ? "offer-shown" : "tip-footer-view");
          views.unobserve(entry.target);
        });
      }, {threshold: 0.5});
      // No threshold crossing is guaranteed when a background tab becomes visible.
      function watchPlacements() {
        views.disconnect();
        if (document.hidden) return;
        document.querySelectorAll(".foot-support a, .sp-suggestion").forEach(function (node) {
          if (!seen.has(node.matches(".sp-suggestion") ? "offer-shown" : "tip-footer-view")) views.observe(node);
        });
      }
      watchPlacements();
      document.addEventListener("visibilitychange", watchPlacements);
    }
    function placementTap(event) {
      if (event.type === "auxclick" && event.button !== 1) return;
      if (event.target.closest?.(".foot-support a")) record("tip-footer-click");
      if (event.target.closest?.(".return-tip")) record("tip-return-click");
      if (seen.has("offer-shown") && event.target.closest?.("[data-replay]")) record("offer-replay");
    }
    document.addEventListener("click", placementTap, true);
    document.addEventListener("auxclick", placementTap, true);
  }

  // Fixed source labels from the Brain Games card. Count once per placement
  // and store on each visit, even if a link is opened several times.
  var source = document.querySelector(".brain-offer")?.dataset.arcadeSource;
  if (source && /^[a-z0-9-]+$/.test(source)) {
    var tapped = new Set();
    function countBrainStore(event) {
      if (event.type === "auxclick" && event.button !== 1) return;
      var link = event.target.closest?.("a[data-store]");
      if (!link || !["apple", "play"].includes(link.dataset.store)) return;
      var place = link.closest(".brain-offer") ? "badge" : link.closest(".sp-suggestion") ? "result" : null;
      if (!place) return;
      var action = "store-" + place + "-" + link.dataset.store;
      // Thirteen kept its older names for Google Play; App Store taps use the shared ones.
      if (source === "thirteen" && link.dataset.store === "play") action = place === "badge" ? "store-badge-click" : "store-reminder-click";
      if (tapped.has(action)) return;
      tapped.add(action);
      send(source + "/" + action, source + " " + action, true);
    }
    document.addEventListener("click", countBrainStore);
    document.addEventListener("auxclick", countBrainStore);
  }

  if (location.pathname === "/play/") { hub(); return; }
  // Standalone canvas games have no .game-stage. Keep these counters apart
  // from the general input listener and never count boot, menus or page loads.
  if (location.pathname === "/play/labs/peg-pop-pinball/") {
    var activeRun;
    window.addEventListener("peg-shot", function () {
      if (!activeRun) send("peg-pop-pinball/start", "Peg Pop first shot");
      activeRun = true;
    });
    window.addEventListener("peg-end", function () {
      if (activeRun) send("peg-pop-pinball/complete", "Peg Pop finish");
      activeRun = false;
    });
    window.addEventListener("peg-reset", function () { activeRun = false; });
    return;
  }
  if (location.pathname === "/play/last-bastion/") {
    document.addEventListener("pointerdown", function firstCanvasInput(event) {
      if (!event.target.closest?.("#game-root canvas")) return;
      send("last-bastion/start", "Last Bastion first canvas input");
      document.removeEventListener("pointerdown", firstCanvasInput, true);
    }, true);
    return;
  }

  var match = /^\/play\/([a-z0-9-]+)\/$/.exec(location.pathname);
  var RESERVED = { daily: 1, stats: 1, profile: 1, "last-bastion": 1, docs: 1 };
  if (!match || RESERVED[match[1]]) return;
  var game = match[1];
  var query = new URLSearchParams(location.search);
  var classroom = (game === "typing" || game === "math-facts") &&
    query.get("daily") === "today" && query.get("classroom") === "1";
  function count(action) { send(game + "/" + action, game + " " + action); }

  var endPanel = document.getElementById("after-game");
  // One optional response per page. No room, deal, score or free text.
  if (endPanel && !query.has("classroom") && ["2048", "solitaire", "thirteen"].includes(game)
      && typeof IntersectionObserver === "function") {
    var feedback = document.createElement("div");
    feedback.className = "arcade-feedback";
    feedback.setAttribute("role", "group");
    feedback.setAttribute("aria-label", "Optional game feedback");
    feedback.textContent = "Feedback (optional)";
    var feedbackSeen = false;
    function note(action) {
      send(game + "/feedback-" + action, game + " feedback " + action, true);
    }
    function expose() {
      if (!feedbackSeen) { feedbackSeen = true; note("shown"); }
    }
    var observer = new IntersectionObserver(function (entries) {
      if (entries.some(function (entry) { return entry.intersectionRatio >= 0.5; })) {
        expose();
        observer.disconnect();
      }
    }, {threshold: 0.5});
    [["controls","Controls"],["rules","Rules"],["bug","Bug"],["enjoyed","Enjoyed it"]].forEach(function (pair) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "btn-game";
      button.textContent = pair[1];
      button.onclick = function () {
        expose();
        observer.disconnect();
        note(pair[0]);
        feedback.setAttribute("role", "status");
        feedback.textContent = "Thanks for the feedback!";
      };
      feedback.appendChild(button);
    });
    endPanel.appendChild(feedback);
    observer.observe(feedback);
  }
  if (endPanel) endPanel.addEventListener("click", function (event) {
    var choice = event.target.closest("a,button");
    if (!choice || choice.closest(".arcade-feedback")) return;
    var action = choice.hasAttribute("data-replay") ? "replay" :
      choice.hasAttribute("data-invite") ? "invite-choice" :
      choice.pathname === "/play/" ? "return-hub" : "next-game";
    send(game + "/" + action, game + " " + action, true);
  }, true);

  // ── start ──
  var started = false;
  var visibleMs = 0, visibleSince = 0, timeSent = false;
  function onInput(event) {
    if (started || document.hidden || event.target?.closest?.(".arcade-feedback, .sp-suggestion, .brain-offer, .foot-support, .sp-tip-line")) return;
    var target = event.target;
    if (event.type === "keydown") {
      if (event.ctrlKey || event.metaKey || event.altKey || /^(Tab|Control|Meta|Shift|Alt|AltGraph|CapsLock|NumLock|ScrollLock|PageUp|PageDown|F[0-9]{1,2})$/.test(event.key)) return;
      if (target && target.closest && target.closest("input, textarea, select, summary, a, nav, .site-header")) return;
    } else if (!target || !target.closest || !target.closest(".game-stage") || target.closest("a")) {
      return;
    }
    started = true;
    visibleSince = document.hidden ? 0 : Date.now();
    count("start");
    if (classroom) count("class-start");
    document.removeEventListener("pointerdown", onInput, true);
    document.removeEventListener("keydown", onInput, true);
    document.removeEventListener("input", onInput, true);
  }
  document.addEventListener("pointerdown", onInput, true);
  document.addEventListener("keydown", onInput, true);
  // Snack Typer takes keystrokes and IME text through its game textarea.
  if (game === "typing") document.addEventListener("input", onInput, true);

  // ── time in view after the start, sent once ──
  function bucket(ms) {
    var m = ms / 60000;
    return m < 1 ? "under-1m" : m < 5 ? "1-5m" : m < 15 ? "5-15m" : "15m-plus";
  }
  function onHide() {
    if (!started || timeSent) return;
    if (visibleSince) { visibleMs += Date.now() - visibleSince; visibleSince = 0; }
    timeSent = true;
    var action = "time-" + bucket(visibleMs);
    send(game + "/" + action, game + " " + action, true);
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) onHide();
  });
  window.addEventListener("pagehide", onHide);

  // Keep the established start count separately from these gameplay milestones.
  if (game === "solitaire" || game === "rummy-500") {
    const actions = new Set();
    window.SnackPack.countCardResult = function (action) {
      if (["match-finish", "replay-start"].includes(action)) count(action);
    };
    window.SnackPack.countCardAction = function (action) {
      if (!["draw", "placement"].includes(action) || actions.has(action)) return;
      actions.add(action);
      count("first-" + action);
    };
  }
  if (game === "2048") {
    var quickMoved = false;
    window.SnackPack.countQuickMove = function () {
      if (quickMoved) return;
      quickMoved = true;
      count("quick-move");
    };
  }
  if (game === "thirteen" || game === "2048") {
    window.SnackPack.countRoundFinish = function (quickWin) {
      count(game === "2048" && quickWin ? "quick-win" : "round-finish");
    };
  }
  if (game === "thirteen" || game === "solitaire" || game === "2048" || game === "killer-sudoku" || game === "snacky-worm") {
    var firstMoveSent = false;
    window.SnackPack.countFirstMove = function () {
      if (firstMoveSent) return;
      firstMoveSent = true;
      count("first-move");
    };
  }
  if (game === "snacky-worm") {
    var replaySent = false;
    window.SnackPack.countFirstReplay = function () {
      if (replaySent) return;
      replaySent = true;
      count("first-replay");
    };
  }
  if (game === "thirteen") {
    // Separate deliberate solo actions from toolbar and multiplayer interactions.
    var soloSteps = new Set();
    window.SnackPack.countSoloStep = function (step) {
      if (!["solo-select", "solo-hint"].includes(step) || soloSteps.has(step)) return;
      soloSteps.add(step);
      count(step);
    };
    var reminderSent = false;
    window.SnackPack.countAppReminderShown = function () {
      if (reminderSent) return;
      reminderSent = true;
      count("app-reminder-shown");
    };
  }

  // ── friends, daily ──
  window.SnackPack.countFriends = function () { count("friends"); };
  window.SnackPack.countOnline = function () { count("online"); };
  window.SnackPack.countTogether = function () { count("together"); };
  if (game === "goalkeeper-hero") {
    var keeperAttempts = { weekly: 0, classic: 0 };
    window.SnackPack.countKeeper = function (weekly, finished) {
      var mode = weekly ? "weekly" : "classic";
      if (!finished) keeperAttempts[mode]++;
      count(mode + (finished ? "-finish" : keeperAttempts[mode] === 1 ? "-attempt" : "-retry"));
    };
  }
  var dailySent = false;
  window.SnackPack.countDaily = function () {
    if (dailySent) return;
    dailySent = true;
    count("daily");
    if (classroom) count("class-daily");
  };

  // ── win: every game that has a win calls SnackPack.celebrate, however it renders ──
  var wonAt = 0;
  var celebrate = window.SnackPack.celebrate;
  window.SnackPack.celebrate = function (opts) {
    var now = Date.now();
    if (now - wonAt > 5000) { wonAt = now; count("win"); }
    if (celebrate) return celebrate.call(this, opts);
  };

  // ── hub tile clicks ──
  function hub() {
    var grid = document.querySelector("#games .game-grid");
    observe(grid, "hub");
    // A visible tile can change placement without crossing the observer threshold.
    var refresh;
    function refreshPlacement() {
      clearTimeout(refresh);
      refresh = setTimeout(function () { observe(grid, "hub"); }, 180);
    }
    var tools = document.querySelector(".arcade-tools");
    ["click", "change", "input"].forEach(function (type) { tools?.addEventListener(type, refreshPlacement); });
    function slugOf(href) {
      var url = new URL(href, location.href);
      if (url.origin === "https://atlas.snackpackuniverse.com" || url.pathname === "/atlas-quest/") return "atlas-quest";
      var m = /^\/play\/([a-z0-9-]+)\/$/.exec(url.pathname);
      return m ? m[1] : "";
    }
    document.addEventListener("click", function (event) {
      var tile = event.target && event.target.closest && event.target.closest(".hero-preview a, .arcade-recent-grid a, .arcade-together-grid a, .hub-picker a, a.game-tile");
      if (!tile) return;
      var slug = tile.dataset.slug || slugOf(tile.href);
      if (!slug) return;
      var place;
      var source = sourceOf(tile);
      if (source) send(slug + "/" + source + "-open", slug + " " + source + " open", true);
      if (tile.closest(".hub-picker")) {
        place = "picker";
        send(slug + "/picker-open", slug + " picker open", true);
      }
      else if (tile.closest(".hero-preview")) place = "featured";
      else if (tile.closest(".arcade-recent-grid")) place = "recent";
      else if (tile.closest(".arcade-together-grid")) place = "together";
      else {
        var shown = Array.prototype.filter.call(document.querySelectorAll("#games .game-grid a.game-tile"), function (t) {
          return t.offsetParent !== null;
        });
        var i = shown.indexOf(tile) + 1;
        place = i < 1 || i > 12 ? "13-plus" : i <= 5 ? "1-5" : "6-12";
      }
      if (tile.closest(".game-grid")) send(slug + "/grid-open", slug + " grid open", true);
      send("hub/" + slug, "hub " + slug, true);
      send("hub-position/" + place, "hub position " + place, true);
    }, true);
  }
})();
