/* table-bar.js — one toolbar and one settings panel for every game.
 *
 * Load it in <head> without defer, so the saved table is chosen before the
 * first paint. data-table names this game's own default:
 *
 *   <link rel="stylesheet" href="../table-bar.css">
 *   <script src="../table-bar.js" data-table="navy"></script>
 *
 * Card games paint the chosen background on the table itself. Every other game
 * leaves data-table out: it starts on the plain page, and a chosen background
 * goes behind the board. One choice is used for every game unless the player
 * turns that off.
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

  // name: [label, picture, "light" when dark words read better on it]
  // Pictures in tiles/ repeat (scripts/build-table-tiles.mjs). A colour here
  // lies under the shared felt tile.
  var GROUPS = {
    "Tables": {
      mix: ["Mix it up"], plain: ["Plain page"],
      kitchen: ["Kitchen oak", "tiles/kitchen-oak", "light"],
      linen: ["Lace linen", "tiles/lace-linen", "light"],
      seaside: ["Seaside blue", "tiles/seaside-blue", "light"],
      coffee: ["Coffee table", "tiles/coffee-table"],
      quilt: ["Snack quilt", "tiles/snack-quilt", "light"],
      walnut: ["Walnut", "walnut-wood"],
      slate: ["Slate", "slate-stone"],
      oak: ["Oak and felt", "oak-felt-inlay"],
      christmas: ["Christmas", "christmas-table"]
    },
    "Themes": {
      movie: ["Movie night", "tiles/movie-night"],
      garden: ["Garden party", "tiles/garden-party"],
      dino: ["Dino dig", "tiles/dino-dig"],
      space: ["Deep space", "tiles/deep-space"],
      reef: ["Coral reef", "tiles/coral-reef"],
      autumn: ["Autumn walk", "tiles/autumn-walk"],
      snow: ["Snow day", "tiles/snow-day"]
    },
    "Plain colours": {
      green: ["Green felt", "classic-felt"],
      navy: ["Navy felt", "navy-felt"],
      burgundy: ["Burgundy", "burgundy-baize"],
      teal: ["Teal", "#1c6b68"],
      plum: ["Plum", "#5a3a63"],
      charcoal: ["Charcoal", "#363c44"],
      sky: ["Sky", "#9cc7e2", "light"],
      mint: ["Mint", "#a9d6bd", "light"],
      coral: ["Coral", "#eda18a", "light"],
      oat: ["Oat", "#e2d3b0", "light"]
    }
  };
  var ART = {};
  Object.keys(GROUPS).forEach(function (group) { Object.assign(ART, GROUPS[group]); });
  var ICONS = {
    share: '<path d="M12 15V4M8 7.5 12 3.5l4 4M6.5 11H5v9h14v-9h-1.5"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>',
    settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
    mix: '<path d="M4 7h3c5 0 5 10 10 10h3M4 17h3c1.7 0 2.8-1.1 3.7-2.6M13.3 9.6C14.2 8.1 15.3 7 17 7h3M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5"/>',
    restart: '<path d="M4.5 4.5v5h5M5 9.5a7.8 7.8 0 1 1-.6 4.5"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>'
  };
  // One choice for every game, an older one for card games only, and a flag for
  // players who would rather give each game its own.
  var EVERY = "sp-table-every", ALL = "sp-table-all", EACH = "sp-table-each";
  var script = document.currentScript;
  var base = script.src.replace(/[^/]*$/, "");
  var OWN = "sp-table-" + location.pathname.replace(/^\/play\//, "").replace(/[^a-z0-9]+/gi, "-").replace(/-+$/, "");
  var cards = "table" in script.dataset;
  var preset = cards ? (ART[script.dataset.table] ? script.dataset.table : "green") : "plain";
  var now = new Date(), festive = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6);

  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function write(key, value) {
    try { if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch (e) {}
  }
  function known(name) { return ART[name] && !(cards && name === "plain") ? name : null; }
  function each() { return read(EACH) === "1"; }
  function current() {
    var shared = known(read(EVERY)) || (cards && known(read(ALL))), own = known(read(OWN));
    return (each() ? own || shared : shared || own) || preset;
  }
  // "Mix it up" picks once per visit to a game, and not the same one twice.
  var mixed;
  function mix() {
    if (mixed) return mixed;
    var last = read("sp-table-last"), names = Object.keys(ART).filter(function (name) {
      return name !== "mix" && name !== "plain" && name !== last && (festive || (name !== "christmas" && name !== "snow"));
    });
    mixed = names[Math.floor(Math.random() * names.length)];
    write("sp-table-last", mixed);
    return mixed;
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
    var root = document.documentElement, name = current();
    if (name === "mix") name = mix();
    var picture = ART[name][1], felt = picture && picture[0] === "#", tile = felt || /^tiles/.test(picture);
    root.dataset.table = name;
    if (name === "plain") delete root.dataset.page; else if (!cards) root.dataset.page = "on";
    if (ART[name][2]) root.dataset.tone = "light"; else delete root.dataset.tone;
    if (felt) root.dataset.felt = "on"; else delete root.dataset.felt;
    if (tile) root.dataset.tile = "on"; else delete root.dataset.tile;
    if (picture) {
      root.style.setProperty("--bg-art", 'url("' + base + "table-art/" + (felt ? "tiles/felt" : picture + (tile ? "" : "-wide")) + '.webp")');
      root.style.setProperty("--bg-fit", felt ? "240px" : tile ? "480px" : "cover");
      root.style.setProperty("--bg-color", felt ? picture : ART[name][2] ? "#dccbaa" : "#2c2a2e");
    }
    if (!cards) return;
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
  function choose(name) {
    if (each()) write(OWN, name); else { write(EVERY, name); write(ALL, null); }
    paint();
  }
  // Either way, this keeps the background the player is looking at.
  function shareTable(on) {
    var name = current();
    write(EACH, on ? null : "1");
    if (on) { write(EVERY, name); write(ALL, null); } else write(OWN, name);
    paint();
  }
  paint();
  window.addEventListener("storage", function (e) { if (/^sp-table-(?!last)/.test(e.key || "") || /^sp-cards-/.test(e.key || "")) paint(); });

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
    Object.keys(GROUPS).forEach(function (group) {
      var tables = make("fieldset", "tb-tables", "<legend></legend><div></div>");
      tables.firstChild.textContent = group;
      Object.keys(GROUPS[group]).forEach(function (name) {
        if (name === "plain" && cards) return;
        if (name === "christmas" && !festive && current() !== name) return;
        var art = ART[name][1], label = make("label", "", '<input type="radio" name="sp-table">');
        var input = label.firstChild;
        input.value = name;
        input.onchange = function () { choose(name); };
        if (art) {
          var img = make("img");
          img.alt = ""; img.loading = "lazy"; img.width = 132; img.height = 84;
          img.src = base + "table-art/" + (art[0] === "#" ? "tiles/" + name : art) + "-swatch.webp";
          label.appendChild(img);
        } else label.appendChild(make("span", "tb-" + name, name === "mix" ? svg("mix") : ""));
        label.appendChild(document.createTextNode(ART[name][0]));
        tables.lastChild.appendChild(label);
        syncs.push(function () { input.checked = current() === name; });
      });
      body.appendChild(tables);
    });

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
    toggle({ id: "tb-all", label: "Use for every game", note: "Off lets each game keep its own background.", get: function () { return !each(); }, set: shareTable });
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
    // Light or dark: the same choice as the button in the page header.
    var shades = make("div", "tb-shades", '<span id="tb-shades-name">Page colour</span><div class="seg" role="group" aria-labelledby="tb-shades-name"></div>');
    ["cream", "light", "dark"].forEach(function (shade) {
      var b = make("button", "", shade[0].toUpperCase() + shade.slice(1));
      b.type = "button";
      b.onclick = function () {
        var header = document.querySelector("[data-theme-toggle]"), turns = 3;
        while (header && turns-- && document.documentElement.dataset.theme !== shade) header.click();
        syncs.forEach(function (sync) { sync(); });
      };
      shades.lastChild.appendChild(b);
      syncs.push(function () { b.setAttribute("aria-pressed", String(document.documentElement.dataset.theme === shade)); });
    });
    body.appendChild(shades);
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
    button("settings", called, function () { syncs.forEach(function (sync) { sync(); }); open(settings); body.querySelectorAll(".tb-tables :checked").forEach(function (on) { on.parentNode.scrollIntoView({ block: "nearest", inline: "center" }); }); settings.scrollTop = 0; });
    if (game.restart) button("restart", "Restart game", function () { if (game.inPlay()) open(confirm); else restart(); });
    card.appendChild(bar);
  }

  window.SnackPackTable = { mount: mount, friend: friend };
}());
