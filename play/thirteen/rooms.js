/* rooms.js -- play Thirteen online: open tables and friend tables.
 *
 * The rules run on the server (workers/arcade-rooms), so each browser only ever
 * receives its own hand.
 *   Play online:       sit at an open table straight away with computer players;
 *                      other people who tap Play online take a computer seat at the
 *                      next deal.
 *   Play with friends: make a table and share its link or 6-letter code.
 * Both start from one Play online button, which opens a small dialog.
 * Players who have signed in (see /play/profile/) appear by their picked nickname,
 * avatar and badge; everyone else appears as "Player". Chat is preset lines only.
 */
(function () {
  "use strict";

  var ROOMS_URL = "https://snackpack-arcade-rooms.snackpackuniverse.workers.dev";
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) ROOMS_URL = (window.SPAccount && window.SPAccount.url) || new URLSearchParams(location.search).get("roomsUrl") || ROOMS_URL;
  if (!ROOMS_URL) return;

  var SUIT_SYMBOLS = ["spade", "club", "diamond", "heart"];
  // Same IDs as workers/arcade-rooms/src/catalog.js; the server relays only these.
  var SAYINGS = [
    { id: "hi", text: "Hi! 👋" }, { id: "gl", text: "Good luck!" }, { id: "nice", text: "Nice play!" },
    { id: "bomb", text: "Bomb! 💣" }, { id: "close", text: "So close!" }, { id: "oops", text: "Oops 😅" },
    { id: "thinking", text: "Thinking… 🤔" }, { id: "gg", text: "Good game!" }, { id: "again", text: "One more?" },
    { id: "thanks", text: "Thanks! 🙏" }
  ];
  var params = new URLSearchParams(location.search);
  var persistent = window.PrivateTables?.id;
  var submit;
  var code = (params.get("room") || "").toUpperCase();
  var stage = document.querySelector(".game-stage");
  var account = window.SPAccount || null;

  function roomLink(c) {
    var q = new URLSearchParams();
    q.set("room", c);
    if (params.get("roomsUrl")) q.set("roomsUrl", params.get("roomsUrl"));
    return location.origin + location.pathname + "?" + q.toString();
  }

  function post(path) {
    return fetch(ROOMS_URL + path, { method: "POST" }).then(function (r) {
      if (!r.ok) throw new Error("rooms");
      return r.json();
    });
  }

  function go(button, path) {
    button.disabled = true;
    post(path).then(function (data) { location.href = roomLink(data.code); }).catch(function () {
      button.disabled = false;
      button.textContent = "Couldn't connect. Try again";
    });
  }

  // ── Entry: one Play online button, opening a choice of open or friend table ──
  if (!persistent && !/^[A-Z]{6}$/.test(code)) {
    var controls = document.querySelector(".game-controls");
    var online = document.createElement("button");
    online.className = "btn-game primary"; // "primary" keeps it out of the phone Options fold (game-ui-controls.js)
    online.id = "t-open-online";
    online.type = "button";
    online.textContent = "Play online";
    online.setAttribute("aria-haspopup", "dialog");
    var dialog = document.createElement("dialog");
    dialog.className = "th-friends-dialog";
    dialog.setAttribute("aria-labelledby", "th-online-title");
    dialog.innerHTML =
      '<h2 id="th-online-title">Play online</h2>' +
      '<p>Sit at an open table now. Computer players fill the empty seats, and other people who choose Play online take a seat at the next deal.</p>' +
      '<div class="th-actions"><button class="btn-game btn-game--primary" type="button" data-open>Join an open table</button></div>' +
      '<h3>Play with friends</h3>' +
      '<p>Start a table and send the link or code to up to three friends.</p>' +
      '<div class="th-actions"><button class="btn-game" type="button" data-new>Start a friend table</button></div>' +
      '<form class="th-code-form" data-join><label for="th-code">Code or invite link</label>' +
      '<input id="th-code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="512" placeholder="6 letters or link" required>' +
      '<button class="btn-game" type="submit">Join</button></form>' +
      '<p class="game-hint" data-error role="alert"></p>' +
      '<p class="game-hint">Want a nickname, avatar and badge at the table? <a class="text-link" href="/play/profile/">Make a profile</a> (optional).</p>' +
      '<div class="th-actions"><button class="btn-game" type="button" data-close>Close</button></div>';
    document.body.appendChild(dialog);
    online.addEventListener("click", function () {
      if (dialog.showModal) dialog.showModal(); else dialog.setAttribute("open", "");
    });
    dialog.querySelector("[data-close]").addEventListener("click", function () {
      if (dialog.close) dialog.close(); else dialog.removeAttribute("open");
    });
    var openTable = dialog.querySelector("[data-open]");
    openTable.addEventListener("click", function () {
      if (window.SnackPack && window.SnackPack.countOnline) window.SnackPack.countOnline();
      go(openTable, "/lobby");
    });
    var startNew = dialog.querySelector("[data-new]");
    startNew.addEventListener("click", function () { go(startNew, "/rooms"); });
    dialog.querySelector("[data-join]").addEventListener("submit", function (event) {
      event.preventDefault();
      var value = dialog.querySelector("#th-code").value.trim();
      // Use only a verified room code. Never follow a pasted URL or copy its server settings.
      if (/^https?:/i.test(value)) {
        try {
          var invite = new URL(value);
          value = (invite.origin === location.origin || invite.origin === "https://www.snackpackuniverse.com") &&
            invite.pathname === "/play/thirteen/" ? invite.searchParams.get("room") || "" : "";
        } catch (_) { value = ""; }
      }
      value = value.replace(/\s+/g, "").toUpperCase();
      if (!/^[A-Z]{6}$/.test(value)) { dialog.querySelector("[data-error]").textContent = "Enter six letters or paste a Thirteen invite link."; return; }
      location.href = roomLink(value);
    });

    // After New game: on phones New game sits alone on its row, so this adds no height.
    controls.appendChild(online);
    // Guide links open the chooser without joining or creating a room.
    if (location.hash === "#online") online.click();
    return;
  }

  // ── Table view ──
  if (persistent) code = "Saved";
  var panel = document.createElement("div");
  panel.className = "game-stage thirteen-table";
  try { panel.classList.toggle("th-high-contrast", localStorage.getItem("sp_thirteen_contrast") === "true"); } catch (e) {}
  panel.innerHTML =
    '<div class="game-toolbar tb-row"><div class="game-readout"><span class="readout-chip"><span id="r-kind">Table</span><b>' + code + '</b></span><span class="readout-chip" id="r-me-chip" hidden></span></div>' +
    '<div class="game-controls"><button class="btn-game" id="r-copy" type="button">Invite</button><a class="btn-game" href="/play/profile/">Profile</a><a class="btn-game" href="' + location.pathname + '">Leave table</a></div></div>' +
    '<p class="game-status" id="r-status" aria-live="polite">Connecting…</p>' +
    '<p class="game-hint" id="r-series" role="status"></p>' +
    '<div id="r-lobby"></div>' +
    '<div id="r-game" hidden><div class="big-table trick-table climb-table lit-card-table lit-card-table--tableau"><div class="climb-seats" id="r-opponents"></div>' +
    '<div class="climb-center"><div class="climb-label" id="r-tablelabel">Table</div><div class="climb-pile" id="r-tablecards"></div><div class="climb-by" id="r-tableby"></div></div>' +
    '<div class="tc-hand" id="r-hand" aria-label="Your hand"></div></div>' +
    '<div class="th-actions climb-actions"><button class="btn-game btn-game--primary" id="r-play" type="button" disabled>Play</button><button class="btn-game" id="r-pass" type="button" disabled>Pass</button><button class="btn-game" id="r-sort" type="button">Sort</button></div></div>' +
    '<p class="game-hint" id="r-timer" aria-live="off"></p><p class="game-hint" id="r-hint" role="status"></p><div class="sr-only" id="r-news" role="log"></div>' +
    '<div class="th-chat" id="r-chat-log" aria-live="polite"></div>' +
    '<div class="th-quick-chat" role="group" aria-label="Quick chat" id="r-quick"></div>';
  stage.parentNode.insertBefore(panel, stage);
  stage.hidden = true;
  document.body.classList.add("th-online");

  var el = function (id) { return document.getElementById(id); };
  var statusEl = el("r-status"), lobbyEl = el("r-lobby"), gameEl = el("r-game"), handEl = el("r-hand");
  var view = null, selected = [], socket = null, retries = 0, closed = false, counted = false, togetherCounted = false;
  var table = window.SnackPackClimb({ table: handEl.parentNode, seats: el("r-opponents"), pile: el("r-tablecards"), hand: handEl, suits: SUIT_SYMBOLS });
  var stuck = false, refused = false; // nothing beats the table; the server's reason is showing
  var turnKey = "", turnStarted = 0, shownSays = {}, sending = false;

  SAYINGS.forEach(function (s) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "btn-game th-say";
    b.dataset.say = s.id;
    b.textContent = s.text;
    el("r-quick").appendChild(b);
  });
  el("r-quick").addEventListener("click", function (e) {
    var b = e.target.closest("[data-say]");
    if (!b) return;
    send({ t: "say", id: b.dataset.say });
    var buttons = el("r-quick").querySelectorAll("button");
    buttons.forEach(function (x) { x.disabled = true; });
    setTimeout(function () { buttons.forEach(function (x) { x.disabled = false; }); }, 2600);
  });

  function token() {
    var key = "sp_thirteen_room_" + code, value = null;
    try { value = localStorage.getItem(key); } catch (e) {}
    if (!value) {
      value = Array.from(crypto.getRandomValues(new Uint8Array(12)), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
      try { localStorage.setItem(key, value); } catch (e) {}
    }
    return value;
  }
  var seatToken = token();

  function send(message) { if (persistent) return submit({ ...message, revision:view.revision, roster:view.roster }); if (socket && socket.readyState === 1) socket.send(JSON.stringify(message)); }
  function who(seat) {
    return (view.who && view.who[seat]) || { name: view.seats[seat] === "cpu" ? "Computer" : "Player", icon: "", badge: null, kind: view.seats[seat] === "cpu" ? "computer" : "guest" };
  }
  function seatName(seat) {
    if (seat === view.seat) return "You";
    var w = who(seat);
    // Short for computers, so the seat number always fits at the table.
    return w.kind === "player" ? w.name : (w.kind === "computer" ? "CPU" : w.name) + " " + (seat + 1);
  }
  function seatLabel(seat) {
    var w = who(seat);
    return (w.icon ? w.icon + " " : "") + seatName(seat) + (w.badge ? " " + w.badge.icon : "");
  }
  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }

  function renderSeats() {
    var html = '<ul class="list-clean th-seat-list">';
    view.seats.forEach(function (s, i) {
      var state = s === "cpu" ? (view.open ? "computer, until an online player takes the seat" : "open, the computer plays if nobody joins")
        : s === "away" ? "reconnecting" : s === "joining" ? "joins at the next deal" : "ready";
      var badge = who(i).badge;
      html += "<li>" + escapeHtml(seatLabel(i)) + " · " + state + (i === view.host ? " · host" : "") +
        (badge ? ' <span class="th-badge-name">(' + escapeHtml(badge.name) + ")</span>" : "") + "</li>";
    });
    return html + "</ul>";
  }

  function renderLobby() {
    if (view.open) {
      var wait = view.nextDealAt ? Math.max(0, Math.ceil((view.nextDealAt - Date.now()) / 1000)) : null;
      lobbyEl.innerHTML = renderSeats() + '<p class="game-hint">' + (wait === null ? "Waiting for a player…" : "Next deal in about " + wait + " seconds.") + "</p>";
      return;
    }
    var previousMode = lobbyEl.querySelector('[data-mode][aria-pressed="true"]')?.dataset.mode || view.mode || "standard";
    var previousScoring = el("r-scoring")?.value || "";
    var previousTimer = el("r-turn")?.value || (persistent && (view.async || !view.mode) ? "0" : null) || String(view.turnLimit || 60000);
    var isHost = view.seat === view.host, html = renderSeats();
    if (isHost) {
      var nextDeal = view.series && !view.series.finished;
      html += '<div class="th-actions">';
      if (!nextDeal) {
        html += '<div class="seg" role="group" aria-label="Rules"><button type="button" data-mode="standard">Standard</button><button type="button" data-mode="classic">Classic</button></div>';
        if (view.supportsSeries) html += '<label>Table format <select id="r-scoring"><option value="">Single deal</option><option value="wins">Series · Deals Won</option><option value="cards">Series · Cards Left</option></select></label>';
        html += '<label>Turn timer <select id="r-turn"><option value="30000">30 seconds</option><option value="60000">60 seconds</option><option value="90000">90 seconds</option></select></label>';
      }
      html += '<button class="btn-game btn-game--primary" id="r-start" type="button">' +
        (nextDeal ? "Next deal" : view.winner == null ? "Start game" : "Deal again") + "</button></div>";
    }
    lobbyEl.innerHTML = html;
    if (persistent && el("r-turn")) el("r-turn").add(new Option("Play when ready", "0"),0);
    lobbyEl.querySelectorAll("[data-mode]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.mode === previousMode));
      b.addEventListener("click", function () {
        lobbyEl.querySelectorAll("[data-mode]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      });
    });
    if (el("r-scoring")) el("r-scoring").value = previousScoring;
    if (el("r-turn")) el("r-turn").value = previousTimer;
    var startBtn = el("r-start");
    if (startBtn) startBtn.addEventListener("click", function () {
      var mode = lobbyEl.querySelector('[data-mode][aria-pressed="true"]')?.dataset.mode || view.mode;
      send({ t: "start", mode: mode, scoring: el("r-scoring")?.value, turnLimit: el("r-turn") ? Number(el("r-turn").value) : undefined, revision: view.revision });
      if (!counted && window.SnackPack && window.SnackPack.countFriends) { counted = true; window.SnackPack.countFriends(); }
    });
  }

  function playSound(name) { if (window.SnackPackAudio) window.SnackPackAudio.play(name); }

  // Sound for what changed since the last message. Nothing on the first one, so
  // opening or reconnecting to a table stays silent.
  function soundChange(before) {
    if (!before || !before.counts || !view.counts || view.hand.length > before.hand.length) return;
    if (before.playing && !view.playing && view.winner != null) {
      playSound(view.winner === view.seat ? "win" : "invalid");
      if (view.winner === view.seat && window.SnackPackCards) window.SnackPackCards.party();
    }
    else if (view.counts.join() !== before.counts.join()) playSound("place");
    else if (view.turn !== before.turn) playSound("tick");
  }

  // The page's own rules, with this player as seat 0. See index.html.
  var rules = window.SnackPackThirteenRules;
  function seen(v) {
    var mode = v.mode || "standard", t = v.table;
    return { mode: mode, players: [{ hand: v.hand || [] }], lastCombo: t ? rules.combo(t.cards, mode) : null, lastPlayerIdx: t ? (t.seat - v.seat + 4) % 4 : null, isFirstTurn: !!v.firstTurn };
  }
  // A word beside whoever just passed or chopped, worked out from what changed.
  function announce(before) {
    if (!before || !before.playing || !view.counts || (view.hand || []).length > (before.hand || []).length) return;
    var was = seen(before), now = seen(view), seat = null, text = "";
    if (now.lastCombo && was.lastCombo && now.lastCombo.cards[0].id !== was.lastCombo.cards[0].id && rules.chops(now.lastCombo, was.lastCombo)) {
      seat = view.table.seat; text = "chopped with " + rules.name(now.lastCombo).toLowerCase();
    } else if (view.playing && ((!view.table && before.table) || view.passed.length > before.passed.length)) {
      // The last pass clears the table, and that player is no longer listed.
      seat = view.table ? view.passed.find(function (s) { return before.passed.indexOf(s) < 0; }) : before.turn;
      text = "passed";
    }
    if (seat == null) return;
    var rel = (seat - view.seat + 4) % 4, chop = text !== "passed";
    if (chop || rel) table.say(rel, chop ? "Chop!" : "Pass", chop);
    el("r-news").textContent = seatName(seat) + " " + text + ".";
  }

  function renderGame() {
    if (view.table) {
      el("r-tablelabel").textContent = rules.name(seen(view).lastCombo) || view.table.name;
      el("r-tableby").textContent = "played by " + seatName(view.table.seat).replace("You", "you");
    } else {
      el("r-tablelabel").textContent = "New trick";
      el("r-tableby").textContent = "";
    }
    table.draw({
      hand: view.hand || [], pile: view.table ? view.table.cards : [], by: view.table ? (view.table.seat - view.seat + 4) % 4 : null,
      seats: [1, 2, 3].map(function (i) {
        var seat = (view.seat + i) % 4, turn = view.playing && view.turn === seat, passed = view.passed.indexOf(seat) >= 0;
        return { name: seatLabel(seat), count: view.counts[seat], turn: turn, passed: passed,
          note: view.seats[seat] === "joining" ? "joins next deal" : passed ? "passed" : "" };
      })
    });
    syncSelection();
  }

  function syncSelection() {
    handEl.querySelectorAll("button.th-card").forEach(function (button) {
      var pressed = selected.includes(button.dataset.id);
      button.classList.toggle("is-selected", pressed);
      button.setAttribute("aria-pressed", String(pressed));
    });
    var mine = !view.resigned && view.playing && view.turn === view.seat && !view.pending && !sending;
    var picked = (view.hand || []).filter(function (c) { return selected.includes(c.id); }), state = seen(view), advice = rules.coach(state, picked);
    stuck = mine && rules.stuck(state);
    el("r-play").disabled = !mine || !advice.valid;
    el("r-play").textContent = rules.playLabel(mine && advice.valid ? advice.combo : null);
    el("r-pass").classList.toggle("is-best", stuck);
    if (mine && !refused) el("r-hint").textContent = advice.why;
    el("r-pass").disabled = !mine || !view.table || view.table.seat === view.seat;
  }

  function renderChat() {
    var log = el("r-chat-log");
    (view.says || []).forEach(function (s) {
      var key = s.seat + ":" + s.at;
      if (shownSays[key]) return;
      shownSays[key] = true;
      var line = SAYINGS.find(function (x) { return x.id === s.id; });
      if (!line) return;
      var p = document.createElement("p");
      p.className = "th-say-line";
      p.textContent = seatLabel(s.seat) + ": " + line.text;
      log.appendChild(p);
      while (log.children.length > 4) log.removeChild(log.firstChild);
      setTimeout(function () { p.remove(); }, 8000);
    });
  }

  function renderMe() {
    var chip = el("r-me-chip");
    if (view.seat < 0) { chip.hidden = true; return; }
    var w = who(view.seat);
    chip.hidden = false;
    chip.innerHTML = "<span>You</span><b>" + escapeHtml((w.icon ? w.icon + " " : "") + (w.kind === "player" ? w.name : "Player") + (w.badge ? " " + w.badge.icon : "")) + "</b>";
    chip.title = w.kind === "player" ? "Your profile nickname" : "Sign in on your profile page to show a nickname, avatar and badge";
  }

  function render() {
    var finished = view.winner !== null && view.winner !== undefined;
    el("r-kind").textContent = view.open ? "Open table" : "Table";
    lobbyEl.hidden = view.playing;
    gameEl.hidden = !view.playing && !finished;
    if (!view.playing) renderLobby();
    if (view.playing || finished) renderGame();
    renderChat();
    renderMe();
    var summary = "";
    if (view.series) {
      var format = view.series.scoring === "cards" ? "Cards Left" : "Deals Won";
      var scores = view.series.points.map(function (points, seat) { return seatName(seat) + " " + points; }).join(" · ");
      summary = (view.series.finished ? "Series complete" : "Deal " + view.series.deal + " of 3") + " · " + format + " · " + scores;
      if (view.series.finished) summary += (view.series.leaders.length > 1 ? " · Shared win: " : " · Winner: ") + view.series.leaders.map(seatName).join(", ");
    }
    el("r-series").textContent = summary;
    statusEl.className = "game-status";
    if (view.pending) statusEl.textContent = "You're seated. You'll be dealt in at the next deal; the computer finishes this one.";
    else if (finished && !view.playing) {
      statusEl.textContent = view.winner === view.seat ? "You win! 🏆 Hand cleared." : seatName(view.winner) + " wins this deal.";
      statusEl.className = "game-status game-status--" + (view.winner === view.seat ? "win" : "lose");
    } else if (!view.playing) statusEl.textContent = view.open ? "Dealing soon. Other online players can join this table." : view.seat === view.host ? "Share the invite link or code, then start when everyone's here." : "Waiting for the host to start.";
    else if (view.turn === view.seat) statusEl.textContent = view.firstTurn ? "Your move — you have 3♠, lead the round." : stuck ? "Your move — nothing you have beats this. Pass." : view.table ? "Your move — beat it or pass." : "Your move — lead the round.";
    else statusEl.textContent = seatName(view.turn) + " is playing…";

    if (view.playing && !togetherCounted) {
      var people = view.seats.filter(function (s) { return s === "here" || s === "away"; }).length;
      if (people >= 2 && window.SnackPack && window.SnackPack.countTogether) { togetherCounted = true; window.SnackPack.countTogether(); }
    }
  }

  // The server moves an idle player on after the table's turn limit. Count from when
  // this browser saw the turn start, because player clocks can differ from the server's.
  function trackTurn() {
    var key = view.playing ? [view.turn, view.counts.join(), view.passed.length].join("|") : "";
    if (key !== turnKey) { turnKey = key; turnStarted = Date.now(); }
    showTimer();
  }

  function showTimer() {
    var timer = el("r-timer");
    if (view && view.open && !view.playing && view.nextDealAt && !lobbyEl.hidden) renderLobby();
    if (view?.async) { timer.textContent = view.playing ? "Play when ready · No turn timer" : ""; return; }
    if (!view || !view.playing || view.seats[view.turn] !== "here") { timer.textContent = ""; return; }
    var limit = Math.round((view.turnLimit || 60000) / 1000);
    var left = Math.max(0, limit - Math.floor((Date.now() - turnStarted) / 1000));
    if (persistent && view.deadline) left = Math.max(0,Math.ceil((view.deadline-Date.now()-view.offset)/1000));
    if (view.turn === view.seat) timer.textContent = left <= 10 ? left + " seconds left, then your turn is played for you." : left + " seconds left.";
    else timer.textContent = seatName(view.turn) + " has " + left + " seconds left.";
  }
  setInterval(showTimer, 1000);

  function receive(next) {
    var before = view;
    // Someone else's chat or reconnection must not wipe the reason a play was refused.
    if (!before || next.revision !== before.revision || next.turn !== before.turn) { el("r-hint").textContent = ""; refused = false; }
    view = next;
    sending = false;
    selected = view.playing ? selected.filter(function (id) { return (view.hand || []).some(function (c) { return c.id === id; }); }) : [];
    render();
    announce(before);
    trackTurn();
    soundChange(before);
  }

  function connect() {
    var url = ROOMS_URL.replace(/^http/, "ws") + "/rooms/" + code + "?token=" + seatToken;
    socket = new WebSocket(url);
    socket.addEventListener("open", function () {
      retries = 0;
      var session = account && account.session();
      if (session) send({ t: "hello", session: session });
    });
    socket.addEventListener("message", function (event) {
      var message = JSON.parse(event.data);
      if (message.t === "error") {
        el("r-hint").textContent = message.message;
        refused = true;
        sending = false;
        if (view) syncSelection();
        if (message.fatal) { closed = true; statusEl.textContent = message.message; }
        return;
      }
      receive(message);
    });
    socket.addEventListener("close", function (event) {
      if (closed) return;
      if (event.code === 4001) {
        closed = true;
        statusEl.textContent = "This table has expired. Leave the table to start a new one.";
        lobbyEl.hidden = true;
        gameEl.hidden = true;
        return;
      }
      statusEl.textContent = "Reconnecting…";
      if (el("r-start")) el("r-start").disabled = true;
      el("r-play").disabled = true;
      el("r-pass").disabled = true;
      sending = false;
      retries++;
      setTimeout(connect, Math.min(5000, 700 * retries));
    });
  }

  // Cards can be picked while others play, ready for your turn.
  handEl.addEventListener("click", function (e) {
    var card = e.target.closest(".th-card");
    if (!card || !view || !view.playing || view.pending || view.resigned) return;
    var id = card.dataset.id, at = selected.indexOf(id);
    if (at >= 0) selected.splice(at, 1); else selected.push(id);
    playSound("pickup");
    refused = false;
    if (view.turn !== view.seat) el("r-hint").textContent = "";
    syncSelection();
  });
  // Keep the picked cards until the server answers, so a refused play can be changed
  // instead of chosen again from scratch.
  function act(message) {
    if (sending) return;
    sending = true;
    el("r-hint").textContent = "";
    syncSelection();
    send(message);
  }
  el("r-play").addEventListener("click", function () { act({ t: "play", ids: selected.slice(), revision: view.revision }); });
  el("r-pass").addEventListener("click", function () { act({ t: "pass", revision: view.revision }); });
  el("r-sort").addEventListener("click", function () { send({ t: "sort" }); });
  el("r-copy").addEventListener("click", function () {
    if (persistent) {
      window.PrivateTables.manage().catch(error=>statusEl.textContent=error.message);
      return;
    }
    var button = el("r-copy"), link = roomLink(code);
    function done() { button.textContent = "Link copied"; setTimeout(function () { button.textContent = "Invite"; }, 2000); }
    if (navigator.share && window.matchMedia && matchMedia("(pointer: coarse)").matches) {
      navigator.share({ title: "Thirteen", text: "Join my Thirteen table, code " + code, url: link }).catch(function (error) {
        if (error.name !== "AbortError") window.prompt("Copy this link", link);
      });
      return;
    }
    if (navigator.clipboard) navigator.clipboard.writeText(link).then(done, function () { window.prompt("Copy this link", link); });
    else window.prompt("Copy this link", link);
  });

  if (!persistent) connect();
  else {
    panel.classList.add("pt-saved");
    panel.querySelector(".game-controls a").remove();
    const back = panel.querySelector(".game-controls a:last-child");
    back.href = location.pathname+"#tables";
    back.textContent = "My Tables";
    el("r-copy").textContent = "Manage";
    el("r-kind").nextElementSibling.textContent = window.PrivateTables.label(persistent);
    const resign = document.createElement("button");
    resign.className = "btn-game";
    resign.textContent = "Resign";
    resign.hidden = true;
    resign.onclick = () => { if (confirm("Let the computer finish your seat for this match?")) send({t:"resign"}); };
    back.after(resign);
    submit = window.PrivateTables.connect(next=>{
      receive(next);
      resign.hidden = !(view.async && view.playing && !view.resigned && !view.series);
      if (view.resigned) statusEl.textContent="You resigned. The computer will finish this deal.";
      if (!view.playing && view.winner==null) statusEl.textContent = view.seat===view.host ?
        "Invite players through Manage, then start a deal." : "Waiting for the host to deal.";
    },(message,fatal)=>{
      statusEl.textContent=message;
      sending = false;
      if (view && !fatal) syncSelection();
      if (fatal) { gameEl.hidden=true; lobbyEl.hidden=true; handEl.replaceChildren(); }
    });
  }
})();
