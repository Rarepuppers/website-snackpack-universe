/* account.js -- optional arcade profiles (see /play/profile/ and /privacy/arcade/).
 *
 * Signed out, this file does nothing but expose SPAccount. Signed in (a session
 * token in this browser), each game page reports its first start and each win to
 * the profile server, which keeps per-game counts and unlocks avatars and badges.
 * Profiles hold a picked nickname, avatar, badge and play counts: no email or name.
 */
(function () {
  "use strict";
  if (window.SPAccount) return;

  var API = "https://snackpack-arcade-rooms.snackpackuniverse.workers.dev";
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (local) {
    var override = new URLSearchParams(location.search).get("roomsUrl");
    try {
      if (override) sessionStorage.setItem("sp_rooms_url", override);
      API = override || sessionStorage.getItem("sp_rooms_url") || API;
    } catch (e) { API = override || API; }
  }

  var SESSION_KEY = "sp_arcade_session";
  var AGE_BLOCK_KEY = "sp_arcade_age_block";
  var CACHE_KEY = "sp_arcade_profile";

  function get(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function set(key, value) { try { if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch (e) {} }

  function request(path, options) {
    options = options || {};
    var headers = { "Content-Type": "application/json" };
    var session = get(SESSION_KEY);
    if (session) headers.Authorization = "Bearer " + session;
    return fetch(API + path, {
      method: options.method || "GET",
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: "omit",
      referrerPolicy: "no-referrer"
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) {
        if (response.status === 401 && path !== "/auth/google") { set(SESSION_KEY, null); set(CACHE_KEY, null); }
        if (!response.ok) { var error = new Error(data.error || "Something went wrong. Try again."); error.status = response.status; throw error; }
        return data;
      });
    });
  }

  var catalogPromise = null;
  var api = {
    url: API,
    session: function () { return get(SESSION_KEY); },
    signedIn: function () { return !!get(SESSION_KEY); },
    ageBlocked: function () { return get(AGE_BLOCK_KEY) === "1"; },
    blockForAge: function () { set(AGE_BLOCK_KEY, "1"); },
    cached: function () { try { return JSON.parse(get(CACHE_KEY) || "null"); } catch (e) { return null; } },
    catalog: function () {
      if (!catalogPromise) catalogPromise = request("/catalog").catch(function (e) { catalogPromise = null; throw e; });
      return catalogPromise;
    },
    remember: function (data) {
      if (data && data.profile) set(CACHE_KEY, JSON.stringify({ profile: data.profile, unlocked: data.unlocked }));
      return data;
    },
    signInWithGoogle: function (credential) {
      return request("/auth/google", { method: "POST", body: { credential: credential } }).then(function (data) {
        set(SESSION_KEY, data.session);
        return api.remember(data);
      });
    },
    me: function () { return request("/me").then(api.remember); },
    update: function (changes) { return request("/me", { method: "POST", body: changes }).then(api.remember); },
    signOut: function () {
      return request("/auth/logout", { method: "POST" }).catch(function () {}).then(function () { set(SESSION_KEY, null); set(CACHE_KEY, null); });
    },
    deleteProfile: function () {
      return request("/me/delete", { method: "POST" }).then(function () { set(SESSION_KEY, null); set(CACHE_KEY, null); });
    },
    report: function (game, action) {
      if (!get(SESSION_KEY)) return Promise.resolve(null);
      return request("/me/event", { method: "POST", body: { game: game, action: action } }).then(function (data) {
        if (data.newlyUnlocked && data.newlyUnlocked.length) announce(data.newlyUnlocked);
        return data;
      }).catch(function () { return null; });
    }
  };
  window.SPAccount = api;

  // A small note when something new unlocks, linking to the profile.
  function announce(items) {
    api.catalog().then(function (cat) {
      var all = cat.avatars.map(function (a) { return { key: "avatar:" + a.id, icon: a.icon, name: a.name }; })
        .concat(cat.badges.map(function (b) { return { key: "badge:" + b.id, icon: b.icon, name: b.name }; }));
      var found = items.map(function (key) { return all.find(function (x) { return x.key === key; }); }).filter(Boolean);
      if (!found.length) return;
      var note = document.createElement("a");
      note.className = "sp-unlock-note";
      note.style.cssText = "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:60;max-width:calc(100% - 32px);" +
        "padding:10px 16px;border-radius:999px;background:#1f8f77;color:#fff;font-weight:700;text-decoration:none;box-shadow:0 6px 20px rgba(0,0,0,.2);";
      note.href = "/play/profile/";
      note.setAttribute("role", "status");
      note.textContent = "Unlocked: " + found.map(function (x) { return x.icon + " " + x.name; }).join(", ") + " · See your profile";
      document.body.appendChild(note);
      setTimeout(function () { note.remove(); }, 7000);
    }).catch(function () {});
  }

  // ── game pages: report the first start and each win while signed in ──
  var match = /^\/play\/([a-z0-9-]+)\/$/.exec(location.pathname);
  var NOT_GAMES = { daily: 1, stats: 1, profile: 1, "last-bastion": 1, docs: 1, labs: 1 };
  if (!match || NOT_GAMES[match[1]] || !api.signedIn()) return;
  var game = match[1];
  // Online Thirteen tables record their own wins on the server.
  var onlineTable = game === "thirteen" && /[?&]room=/.test(location.search);

  var started = false;
  function onInput(event) {
    if (started || onlineTable) return;
    var target = event.target;
    if (event.type === "keydown") {
      if (event.ctrlKey || event.metaKey || event.altKey || event.key === "Tab") return;
      if (target && target.closest && target.closest("input, textarea, select, summary, a, nav, .site-header")) return;
    } else if (!target || !target.closest || !target.closest(".game-stage") || target.closest("a")) {
      return;
    }
    started = true;
    api.report(game, "start");
  }
  document.addEventListener("pointerdown", onInput, true);
  document.addEventListener("keydown", onInput, true);

  window.SnackPack = window.SnackPack || {};
  var wonAt = 0;
  function wrapCelebrate() {
    var previous = window.SnackPack.celebrate;
    if (previous && previous.__spAccount) return;
    var wrapped = function (opts) {
      var now = Date.now();
      if (!onlineTable && now - wonAt > 5000) { wonAt = now; api.report(game, "win"); }
      if (previous) return previous.apply(this, arguments);
    };
    wrapped.__spAccount = true;
    window.SnackPack.celebrate = wrapped;
  }
  wrapCelebrate();
  // Games that define celebrate after this file loads replace the wrapper; wrap again.
  window.addEventListener("load", wrapCelebrate);
})();
