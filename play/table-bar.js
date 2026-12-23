/* table-bar.js — one toolbar and one settings panel for every game.
 *
 * Load it in <head> without defer, so the saved table is chosen before the
 * first paint. data-table names this game's own default:
 *
 *   <link rel="stylesheet" href="../table-bar.css">
 *   <script src="../table-bar.js" data-table="navy"></script>
 *
 * Board and dice games leave data-table out. They get the same toolbar and
 * panels, without the table pictures and the choices about cards.
 *
 * Then, once the page's markup exists:
 *
 *   SnackPackTable.mount({
 *     title: "FreeCell",
 *     help: "<ul>…</ul>",              // trusted markup from the page
 *     rules: "#how-to-play",           // optional: the full rules further down
 *     switches: [{ label, note, get, set }],
 *     extra: "#id",                    // optional: more settings from the page
 *     inPlay: function () {},          // true when a restart would lose moves
 *     restart: function () {},         // optional: leave out for one puzzle a day
 *     restartNote: "…",               // optional, what a restart does
 *     shareUrl: function () {},        // optional, defaults to this page
 *     details: function () {},         // optional line for problem reports
 *     onOpen, onClose                  // optional, e.g. to hold the clock
 *   });
 *
 * A page can also hold a control row (.game-toolbar.tb-row) with a .tb-mode
 * button, and a hidden .tb-game with the choices that button opens. The button
 * names the current choices; data-short on a choice gives it a shorter name.
 *
 * A game that uses pause.js is paused while a panel is open. A run in progress
 * then waits behind its Resume button; one that has not started carries on.
 *
 * Choices stay in this browser. Nothing is sent anywhere: a problem report is
 * a draft in the player's own email app.
 */
(function () {
  "use strict";

  var ART = {
    green: ["Green felt", "classic-felt"],
    navy: ["Navy felt", "navy-felt"],
    burgundy: ["Burgundy", "burgundy-baize"],
    walnut: ["Walnut", "walnut-wood"],
    slate: ["Slate", "slate-stone"],
    oak: ["Oak and felt", "oak-felt-inlay"],
    christmas: ["Christmas", "christmas-table"]
  };
  var ICONS = {
    share: '<path d="M12 15V4M8 7.5 12 3.5l4 4M6.5 11H5v9h14v-9h-1.5"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>',
    settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
    restart: '<path d="M4.5 4.5v5h5M5 9.5a7.8 7.8 0 1 1-.6 4.5"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>'
  };
  var ALL = "sp-table-all";
  var script = document.currentScript;
  var base = script.src.replace(/[^/]*$/, "");
  var OWN = "sp-table-" + location.pathname.replace(/^\/play\//, "").replace(/[^a-z0-9]+/gi, "-").replace(/-+$/, "");
  var cards = "table" in script.dataset;
  var preset = ART[script.dataset.table] ? script.dataset.table : "green";

  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function write(key, value) {
    try { if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch (e) {}
  }
  function current() {
    var all = read(ALL), own = read(OWN);
    return ART[all] ? all : ART[own] ? own : preset;
  }
  // Choices that follow the player to every card game. Each is an attribute on
  // <html>: styles are in table-bar.css, timing in card-motion.js.
  var LOOKS = { fast: "sp-cards-fast", suits: "sp-cards-four-suits", numbers: "sp-cards-big-numbers", friends: "sp-cards-friends" };
  var ON = { fast: "yes", suits: "four", numbers: "large", friends: "on" };
  function look(name) { return read(LOOKS[name]) === "1"; }
  // SnackPack characters: off unless chosen. The styles, and through them the
  // pictures, are only fetched once a player turns the setting on.
  var FRIENDS = [null, "Foxy-Lox", "Hop-Tart", "Nutmeg"];
  // The name for computer player 1 to 3, or null while the setting is off.
  function friend(seat) { return look("friends") ? FRIENDS[seat] || null : null; }
  function dress() {
    if (!look("friends") || document.getElementById("tb-friends-css")) return;
    var link = document.createElement("link");
    link.id = "tb-friends-css"; link.rel = "stylesheet"; link.href = base + "card-friends.css?v=1";
    document.head.appendChild(link);
  }
  function paint() {
    if (!cards) return;
    var root = document.documentElement;
    root.dataset.table = current();
    Object.keys(LOOKS).forEach(function (name) {
      if (look(name)) root.dataset[name] = ON[name]; else delete root.dataset[name];
    });
    dress();
  }
  function setLook(name, on) {
    write(LOOKS[name], on ? "1" : null);
    paint();
    window.dispatchEvent(new Event("resize")); // tables redraw their cards
    if (name === "friends") window.dispatchEvent(new Event("sp-friends")); // and their players' names
  }
  function choose(name) { write(ART[read(ALL)] ? ALL : OWN, name); paint(); }
  // Turning this off keeps the table the player is looking at.
  function shareTable(on) {
    var name = current();
    write(ALL, on ? name : null);
    if (!on) write(OWN, name);
    paint();
  }
  paint();
  window.addEventListener("storage", function (e) { if (e.key === ALL || e.key === OWN || /^sp-cards-/.test(e.key || "")) paint(); });

  function make(tag, cls, html) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (html) el.innerHTML = html;
    return el;
  }
  function svg(name) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + "</svg>"; }

  function mount(game) {
    var card = document.querySelector(".page-hero-card");
    if (!card || document.querySelector(".tb-bar")) return;
    var bar = make("div", "tb-bar"), toast = make("div", "tb-toast"), toastTimer;
    bar.setAttribute("role", "toolbar");
    bar.setAttribute("aria-label", game.title + " tools");
    toast.setAttribute("role", "status");
    document.body.appendChild(toast);

    function say(message) {
      toast.textContent = message;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toast.textContent = ""; }, 2200);
    }

    function panel(id, title) {
      var box = make("dialog", "tb-dialog");
      box.id = id;
      box.setAttribute("aria-labelledby", id + "-title");
      box.innerHTML = '<div class="tb-head"><h2 id="' + id + '-title"></h2><button type="button" class="tb-close" aria-label="Close">' +
        svg("close") + '</button></div><div class="tb-body"></div>';
      box.querySelector("h2").textContent = title;
      box.querySelector(".tb-close").onclick = function () { box.close(); };
      // Only the backdrop itself is the dialog element; content is its children.
      box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
      // Keys typed in a panel must not steer, fire or fill squares behind it.
      // Focus lingers here for a frame after closing; those keys are the game's.
      box.addEventListener("keydown", function (e) { if (box.open) e.stopPropagation(); });
      box.addEventListener("close", function () { release(); if (game.onClose) game.onClose(); });
      document.body.appendChild(box);
      return box;
    }
    // ── Real-time games wait while a panel is open.
    var watching = null, held = false, running = false;
    function pauser() { return window.SnackPackPause && window.SnackPackPause.current; }
    function hold() {
      var p = pauser();
      if (!p) return;
      running = !!(game.inPlay && game.inPlay()); held = false;
      // A shot already in the air cannot be paused. Catch the moment it lands.
      function attempt() { if (!p.isPaused()) { p.pause(); if (p.isPaused()) held = true; } }
      attempt();
      clearInterval(watching);
      watching = setInterval(attempt, 60);
    }
    function release() {
      var p = pauser();
      clearInterval(watching);
      if (!p) return;
      if (held && !running) p.resume(); else p.focusResume();
      held = false;
    }
    function open(box) {
      if (box.open) return;
      hold();
      if (game.onOpen) game.onOpen();
      box.showModal();
    }
    function button(icon, label, action) {
      var b = make("button", "tb-icon", svg(icon));
      b.type = "button"; b.title = label; b.setAttribute("aria-label", label);
      b.onclick = function (e) {
        // After a tap, Space belongs to the game again, not to this button.
        if (e.detail && pauser()) b.blur();
        action();
      };
      bar.appendChild(b);
    }
    bar.addEventListener("keydown", function (e) {
      if (e.key === " " || e.key === "Enter") { e.stopPropagation(); return; }
      // Closing a panel leaves its icon focused. A letter, digit or arrow is
      // meant for the game, so let go: the Enter that follows is the game's too.
      if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key.length === 1 || e.key.indexOf("Arrow") === 0 || e.key === "Backspace")) e.target.blur();
    });

    // ── How to play
    var help = panel("tb-help", "How to play " + game.title);
    help.querySelector(".tb-body").innerHTML = game.help;
    if (game.rules && document.querySelector(game.rules)) {
      var more = make("a", "tb-link", "Full rules and tips");
      more.href = game.rules;
      more.onclick = function () { help.close(); };
      help.querySelector(".tb-body").appendChild(more);
    }

    // ── Settings
    var called = cards ? "Table settings" : "Game settings";
    var settings = panel("tb-settings", called), body = settings.querySelector(".tb-body"), syncs = [];
    var tables = make("fieldset", "tb-tables", "<legend>Table</legend>");
    var now = new Date(), festive = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6);
    if (cards) Object.keys(ART).forEach(function (name) {
      if (name === "christmas" && !festive && current() !== name) return;
      var label = make("label", "", '<input type="radio" name="sp-table"><img alt="" loading="lazy" width="132" height="84">');
      var input = label.firstChild;
      input.value = name;
      input.onchange = function () { choose(name); };
      label.lastChild.src = base + "table-art/" + ART[name][1] + "-swatch.webp";
      label.appendChild(document.createTextNode(ART[name][0]));
      tables.appendChild(label);
      syncs.push(function () { input.checked = current() === name; });
    });
    if (cards) body.appendChild(tables);

    function toggle(item) {
      var b = make("button", "tb-switch", "<span></span><i></i>");
      b.type = "button"; b.setAttribute("role", "switch");
      b.firstChild.textContent = item.label;
      if (item.note) b.firstChild.appendChild(make("small", "", "")).textContent = item.note;
      function sync() { b.setAttribute("aria-checked", String(!!item.get())); }
      b.onclick = function () { item.set(!item.get()); sync(); };
      if (item.id) b.id = item.id;
      body.appendChild(b);
      syncs.push(sync);
    }
    if (cards) toggle({ id: "tb-all", label: "Use this table for every card game", get: function () { return !!ART[read(ALL)]; }, set: shareTable });
    // Audio loads with the page, so look it up when it is needed.
    toggle({
      id: "tb-sound", label: "Sound effects",
      get: function () { return !!window.SnackPackAudio && !window.SnackPackAudio.isMuted(); },
      set: function (on) {
        if (!window.SnackPackAudio) return;
        window.SnackPackAudio.setMuted(!on);
        if (on) window.SnackPackAudio.play("place");
      }
    });
    if (cards) [["fast", "Faster animations", "Cards move in half the time."],
      ["suits", "Four-colour suits", "Diamonds are blue and clubs are green."],
      ["numbers", "Large numbers", "Bigger ranks, with one large suit."],
      ["friends", "SnackPack characters", "Friends on the jacks, queens and kings, and as the computer players."]].forEach(function (item) {
      toggle({ id: "tb-" + item[0], label: item[1], note: item[2], get: function () { return look(item[0]); }, set: function (on) { setLook(item[0], on); } });
    });
    (game.switches || []).forEach(toggle);
    var extra = game.extra && document.querySelector(game.extra);
    if (extra) { body.appendChild(extra); extra.hidden = false; }

    var report = make("a", "tb-link", "Report a problem");
    report.onclick = function () {
      var lines = ["What went wrong?", "", "", "—", "Game: " + game.title];
      if (game.details) lines.push(game.details());
      lines.push("Screen: " + innerWidth + " × " + innerHeight, "Page: " + location.origin + location.pathname);
      report.href = "mailto:support@snackpackuniverse.com?subject=" + encodeURIComponent(game.title + " problem") +
        "&body=" + encodeURIComponent(lines.join("\n"));
    };
    report.href = "mailto:support@snackpackuniverse.com";
    body.appendChild(report);

    syncs.forEach(function (sync) { sync(); });

    // ── Game options: the page's own .tb-game, opened by its mode button
    var choices = document.querySelector(".tb-game"), mode = document.querySelector(".tb-mode");
    if (choices && mode) {
      var options = panel("tb-options", "Game options"), picks = choices.querySelectorAll(".seg").length;
      options.querySelector(".tb-body").appendChild(choices);
      choices.hidden = false;
      var describe = function () {
        var on = Array.from(choices.querySelectorAll(".seg [aria-pressed=true]"), function (b) { return b.dataset.short == null ? b.textContent : b.dataset.short; }).filter(Boolean).join(" · ");
        on = choices.dataset.now || on; // a fixed choice, such as a daily deal
        if (on) mode.textContent = on;
        mode.setAttribute("aria-label", "Game options" + (on ? ": " + on : ""));
      };
      describe();
      new MutationObserver(describe).observe(choices, { attributes: true, subtree: true, attributeFilter: ["aria-pressed", "data-now"] });
      mode.onclick = function () { open(options); };
      // One choice is one tap. Two groups stay open so both can be set.
      choices.addEventListener("click", function (e) {
        if (e.isTrusted && e.target.closest(picks === 1 ? ".seg button, [data-tb-close]" : "[data-tb-close]")) options.close();
      });
    }

    // ── Restart. A game with one puzzle a day has nothing to restart.
    if (game.restart) {
      var confirm = panel("tb-restart", "Start again?");
      confirm.querySelector(".tb-body").innerHTML = "<p>" + (game.restartNote || "This goes back to the start of the same game. Your moves will be cleared.") + "</p>" +
        '<div class="tb-actions"><button type="button" class="btn-game" data-keep>Keep playing</button><button type="button" class="btn-game btn-game--primary" data-restart>Start again</button></div>';
      confirm.querySelector("[data-keep]").onclick = function () { running = false; confirm.close(); };
      confirm.querySelector("[data-restart]").onclick = function () { clearInterval(watching); held = false; restart(); confirm.close(); };
    }

    function restart() {
      if (pauser()) pauser().drop();
      game.restart();
    }
    button("share", "Share this game", function () {
      var url = game.shareUrl ? game.shareUrl() : location.origin + location.pathname;
      window.SnackPackShare.send("Play " + game.title + " free, with no ads or sign-in.\n" + url, {
        title: game.title, onStatus: function (message) { say(message === "Copied!" ? "Link copied" : url); }
      });
    });
    button("help", "How to play", function () { open(help); });
    button("settings", called, function () { syncs.forEach(function (sync) { sync(); }); open(settings); });
    if (game.restart) button("restart", "Restart game", function () { if (game.inPlay()) open(confirm); else restart(); });
    card.appendChild(bar);
  }

  window.SnackPackTable = { mount: mount, friend: friend };
}());
