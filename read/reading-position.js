/* Device-only reading position and text size. Reading works without storage. */
(function () {
  "use strict";
  var KEY = "snackpack.reading.position.v1";
  var SIZE_KEY = "snackpack.reading.text-size.v1";
  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function write(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }
  function forget() { try { localStorage.removeItem(KEY); } catch (e) {} }
  function position() {
    try {
      var p = JSON.parse(read(KEY));
      if (!p || p.version !== 1 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug) ||
          !Number.isInteger(p.page) || !Number.isInteger(p.total) || p.total < 1 || p.total > 200 ||
          p.page < 1 || p.page > p.total || typeof p.completed !== "boolean") return null;
      return p;
    } catch (e) { return null; }
  }
  var size = read(SIZE_KEY) === "larger" ? "larger" : "normal";
  document.documentElement.setAttribute("data-read-text", size);
  var sizeButtons = [];
  function syncSize() {
    document.documentElement.setAttribute("data-read-text", size);
    sizeButtons.forEach(function (b) {
      b.textContent = size === "larger" ? "Text: larger" : "Text: normal";
      b.setAttribute("aria-pressed", String(size === "larger"));
      b.setAttribute("aria-label", size === "larger" ? "Use normal story text" : "Use larger story text");
    });
  }
  function addTextControl(parent) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "read-text-size read-speed-btn";
    b.addEventListener("click", function () { size = size === "normal" ? "larger" : "normal"; write(SIZE_KEY, size); syncSize(); });
    sizeButtons.push(b); parent.appendChild(b); syncSize();
  }
  window.SnackPackReading = { addTextControl: addTextControl };

  var saved = position();
  var resumeBox = document.querySelector("[data-read-continue]");
  if (resumeBox && saved && !saved.completed) {
    // Resolve stored slugs against the actual shelf; never trust a stored URL/title.
    var book = Array.prototype.find.call(document.querySelectorAll(".read-library-card"), function (a) {
      return a.getAttribute("href") === "./" + saved.slug + "/";
    });
    if (book && Number(book.getAttribute("data-pages")) === saved.total) {
      var heading = document.createElement("h2"); heading.textContent = "Continue reading";
      var link = document.createElement("a"); link.className = "text-link";
      link.href = book.getAttribute("href") + "#page-" + saved.page;
      link.textContent = book.querySelector("h3").textContent + " — page " + saved.page;
      var clear = document.createElement("button"); clear.type = "button"; clear.className = "text-link";
      clear.textContent = "Forget reading position";
      clear.addEventListener("click", function () {
        forget(); resumeBox.hidden = true;
        var target = document.querySelector("#read-search, .read-jump a"); if (target) target.focus();
      });
      resumeBox.appendChild(heading); resumeBox.appendChild(link); resumeBox.appendChild(clear); resumeBox.hidden = false;
    }
  }

  // A shared device may have several readers. Keep only the single resume
  // position by default. A reader can choose to keep a short local list.
  var listKey = "snackpack.reading.list.v1";
  function historyItems() {
    try {
      var items = JSON.parse(read(listKey));
      return Array.isArray(items) ? items.filter(function (item) {
        return item && typeof item.slug === "string" && typeof item.complete === "boolean";
      }).slice(0,20) : null;
    } catch (_) { return null; }
  }
  if (resumeBox) {
    var historyBox = document.createElement("details");
    historyBox.className = "read-start reading-list";
    resumeBox.after(historyBox);
    function renderList() {
      var items = historyItems();
      var title = document.createElement("summary");
      title.textContent = "Recently read and finished books";
      historyBox.replaceChildren(title);
      var info = document.createElement("p");
      info.textContent = "Optional on this device. Anyone using this browser can see the last 20 books. Turning this off clears the list. Your current reading position is separate.";
      historyBox.appendChild(info);
      if (items) {
        var books = Array.from(document.querySelectorAll(".read-library-card"));
        var list = document.createElement("ul");
        items.forEach(function (item) {
          var book = books.find(function (a) { return a.getAttribute("href") === "./" + item.slug + "/"; });
          if (!book) return;
          var row = document.createElement("li"), link = document.createElement("a");
          link.href = book.href;
          link.textContent = book.querySelector("h3").textContent;
          row.append(link, item.complete ? " · Finished" : " · Recently read");
          list.appendChild(row);
        });
        historyBox.appendChild(list);
      }
      var control = document.createElement("button");
      control.type = "button"; control.className = "btn btn-secondary";
      control.textContent = items ? "Turn off and clear list" : "Keep a reading list";
      control.onclick = function () {
        try {
          if (items) localStorage.removeItem(listKey);
          else localStorage.setItem(listKey,"[]");
          renderList();
          historyBox.querySelector("button").focus();
        } catch (_) { info.textContent = "Browser storage is unavailable."; }
      };
      historyBox.appendChild(control);
    }
    renderList();
    window.addEventListener("pageshow",renderList);
  }
  var cards = Array.prototype.slice.call(document.querySelectorAll(".story-page-card"));
  var route = location.pathname.match(/^\/read\/([a-z0-9-]+)\/$/);
  if (!cards.length || !route) return;
  if (saved && saved.slug === route[1] && saved.total === cards.length && !saved.completed) {
    window.SnackPackReading.resumeIndex = saved.page - 1;
  }
  var share = document.querySelector(".story-share");
  if (share) {
    var favourite = document.createElement("button");
    var key = "snackpack.favourite." + route[1];
    favourite.type = "button";
    favourite.className = "btn btn-secondary";
    function syncFavourite() {
      var on = read(key) === "1";
      favourite.textContent = on ? "Remove from favourites" : "Add to favourites";
      favourite.setAttribute("aria-pressed", String(on));
    }
    favourite.onclick = function () {
      try {
        if (read(key) === "1") localStorage.removeItem(key);
        else localStorage.setItem(key, "1");
        syncFavourite();
      } catch (_) { favourite.textContent = "Storage unavailable"; }
    };
    syncFavourite();
    share.appendChild(favourite);
  }
  // Anonymous book counts. See read-events.js and /privacy/arcade/.
  var events = document.createElement("script");
  events.src = "/read/read-events.js"; events.async = true;
  document.head.appendChild(events);
  var slug = route[1], finished = false, timer = null;
  function record(index, complete) {
    if (index < 0 || index >= cards.length) return;
    if (cards[index].hasAttribute("data-advent-locked")) return;
    if (finished && !complete) return;
    if (!complete && index + 1 >= Math.ceil(cards.length / 2)) window.SPReadCount?.(slug, "halfway");
    if (slug === "twenty-four-letters-before-christmas") window.SPReadCount?.(slug, "advent-open");
    if (complete) finished = true;
    var recent = historyItems();
    if (recent) {
      var done = complete || recent.some(function (item) { return item.slug === slug && item.complete; });
      var rest = recent.filter(function (item) { return item.slug !== slug; });
      write(listKey, JSON.stringify([{slug:slug, complete:!!done}].concat(rest.slice(0,19))));
    }
    write(KEY, JSON.stringify({ version: 1, slug: slug, page: index + 1, total: cards.length, completed: !!complete }));
    // read-events.js loads async, so it also replays this list on arrival.
    (window.__spReadProgress = window.__spReadProgress || []).push(!!complete);
    document.dispatchEvent(new CustomEvent("snackpack:reading-progress", { detail: { completed: !!complete } }));
  }
  function go(index) {
    if (index < 0 || index >= cards.length) return;
    finished = false;
    history.replaceState(null, "", location.pathname + location.search + "#" + cards[index].id);
    cards[index].scrollIntoView({ block: "start" });
    cards[index].setAttribute("tabindex", "-1"); cards[index].focus({ preventScroll: true });
    record(index, false);
  }
  var hero = document.querySelector(".story-title-grid>div");
  if (hero) {
    var tools = document.createElement("div"); tools.className = "read-comfort";
    tools.setAttribute("role", "group"); tools.setAttribute("aria-label", "Reading preferences");
    addTextControl(tools);
    if (saved && saved.slug === slug && saved.total === cards.length && saved.page <= cards.length && (saved.page > 1 || saved.completed)) {
      if (!saved.completed) {
        var resume = document.createElement("a"); resume.className = "text-link";
        resume.dataset.resumeBook = ""; resume.href = "#page-" + saved.page; resume.textContent = "Resume at page " + saved.page;
        resume.addEventListener("click", function (e) { e.preventDefault(); go(saved.page - 1); }); tools.appendChild(resume);
      }
      var restart = document.createElement("a"); restart.className = "text-link";
      restart.href = "#page-1"; restart.textContent = "Start again";
      restart.addEventListener("click", function (e) { e.preventDefault(); go(0); }); tools.appendChild(restart);
    }
    hero.appendChild(tools);
  }
  document.addEventListener("snackpack:reading-page", function (event) {
    if (timer) clearTimeout(timer);
    if (!event.detail.completed) finished = false;
    record(event.detail.index, event.detail.completed);
  });
  // A short dwell on visible story content counts as reading; opening the hero does not.
  function watchScroll() {
    if (document.body.classList.contains("reader-mode") || finished) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () {
      if (document.visibilityState === "hidden") return;
      var best = -1, amount = 0;
      cards.forEach(function (card, i) {
        var r = card.getBoundingClientRect();
        var visible = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
        if (visible > amount && visible >= Math.min(r.height * 0.35, innerHeight * 0.35)) { amount = visible; best = i; }
      });
      if (best >= 0) record(best, false);
      var end = document.querySelector(".story-finish-card");
      if (end) { var r = end.getBoundingClientRect(); if (r.top < innerHeight * 0.65 && r.bottom > 0) record(cards.length - 1, true); }
    }, 650);
  }
  window.addEventListener("scroll", watchScroll, { passive: true });
  window.addEventListener("resize", watchScroll);
  watchScroll();
})();
