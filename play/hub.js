(function () {
  "use strict";

  // Anonymous hub tile counts. See game-events.js and /privacy/arcade/.
  var events = document.createElement("script");
  events.src = "/play/game-events.js";
  events.async = true;
  document.head.appendChild(events);

  var grid = document.querySelector("#games .game-grid");
  if (!grid) return;

  var categories = {
    cards: ["solitaire", "spider-solitaire", "freecell", "tripeaks", "pyramid", "golf-solitaire", "thirteen", "big-two", "hearts", "spades", "rummy-500"],
    puzzles: ["sokoban", "chess-puzzles", "math-facts", "atlas-quest", "sudoku", "killer-sudoku", "minesweeper", "kakuro", "picross", "water-sort", "2048", "cascade", "block-puzzle", "memory-match"],
    word: ["snackwords", "crossword", "word-search", "typing"],
    board: ["mahjong", "checkers", "chess", "connect-4", "reversi", "snakes-and-ladders", "five-dice", "backgammon"],
    arcade: ["pinball", "table-tennis", "asteroid-destroyer", "brick-breaker", "flappy-snacky", "snacky-worm"],
    soccer: ["flag-frenzy", "soccer-trivia-sprint", "keepy-uppy", "target-shooting-arena", "free-kick-curl", "crossbar-challenge", "goalkeeper-hero", "penalty-shootout", "dribble-rush", "header-hero"],
    together: ["connect-4", "checkers", "reversi", "table-tennis", "backgammon", "snakes-and-ladders", "five-dice", "thirteen"],
    daily: ["pinball", "snackwords", "sudoku", "killer-sudoku", "sokoban", "chess-puzzles", "typing", "math-facts", "word-search", "freecell", "mahjong", "pyramid", "tripeaks", "solitaire", "golf-solitaire", "memory-match", "thirteen", "five-dice", "hearts", "spades", "rummy-500", "big-two", "backgammon", "minesweeper", "water-sort", "block-puzzle", "flag-frenzy", "crossword", "kakuro", "picross"]
  };
  // Featured leads with what people actually play. Thirteen and 2048 are the
  // two games found from search (Search Console 22 Oct – 19 Nov: 139 and 9
  // clicks); Connect 4 and Snacky Worm are what classes open (GoatCounter: 75%
  // and 73% of starts from the Honduran school); Hearts replaced Pinball on
  // 26 Nov under plan rule R1 (10 starts from outside Honduras against
  // Pinball's 7 in total, 6–26 Nov). Solitaire's Cloudflare views were a bot.
  var featuredFirst = ["thirteen", "2048", "connect-4", "snacky-worm", "hearts"];
  function featuredRank(record) { var i = featuredFirst.indexOf(record.slug); return i < 0 ? featuredFirst.length : i; }
  var recentAdded = ["math-facts", "typing", "big-two", "chess", "killer-sudoku", "brick-breaker", "block-puzzle", "rummy-500", "backgammon", "hearts", "spades", "five-dice", "water-sort", "spider-solitaire", "tripeaks", "pyramid", "snackwords", "flag-frenzy", "dribble-rush", "header-hero"];
  var tiles = Array.from(grid.querySelectorAll(":scope > .game-tile"));
  var records = [];

  function slugFor(tile) {
    var url = new URL(tile.href, location.href);
    if (url.origin === "https://atlas.snackpackuniverse.com" || url.pathname === "/atlas-quest/") return "atlas-quest";
    var match = url.pathname.match(/\/play\/([^/]+)\/?$/);
    return match ? match[1] : "";
  }
  function readJSON(key, fallback) {
    try { var value = JSON.parse(localStorage.getItem(key) || "null"); return value == null ? fallback : value; }
    catch (error) { return fallback; }
  }
  function writeJSON(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) {} }

  // Count people, not CPU seats. Snakes & Ladders' four-seat mode has three bots.
  categories.local = categories.together.filter(function (slug) { return slug !== "thirteen"; });
  categories.online = ["thirteen"];
  categories.solo = Array.from(new Set([].concat(categories.cards, categories.puzzles,
    categories.board, categories.arcade, categories.word, categories.soccer)));
  var favs = readJSON("sp_favs", []);
  if (!Array.isArray(favs)) favs = [];

  tiles.forEach(function (tile, index) {
    var slug = slugFor(tile);
    var cats = Object.keys(categories).filter(function (cat) { return categories[cat].indexOf(slug) >= 0; });
    tile.dataset.cat = cats.join(" ");
    tile.dataset.slug = slug;
    var wrap = document.createElement("div");
    wrap.className = "game-tile-wrap";
    tile.parentNode.insertBefore(wrap, tile);
    wrap.appendChild(tile);
    var fav = document.createElement("button");
    fav.className = "game-favourite";
    fav.type = "button";
    fav.setAttribute("aria-label", "Add " + tile.querySelector("h3").textContent + " to favourites");
    fav.innerHTML = '<span aria-hidden="true">☆</span>';
    wrap.appendChild(fav);
    records.push({ href: tile.getAttribute("href"), tile: tile, wrap: wrap, fav: fav, slug: slug, index: index, title: tile.querySelector("h3").textContent.trim(), text: tile.textContent.toLowerCase(), cats: cats });
    fav.addEventListener("click", function () {
      if (favs.indexOf(slug) >= 0) favs = favs.filter(function (item) { return item !== slug; });
      else favs.push(slug);
      writeJSON("sp_favs", favs);
      render();
    });
  });

  var panel = document.createElement("div");
  panel.className = "arcade-tools";
  panel.innerHTML =
    '<div class="arcade-search-row">' +
      '<label class="arcade-search"><span class="sr-only">Search games</span><input type="search" placeholder="Search ' + tiles.length + ' games" autocomplete="off"></label>' +
      '<label class="arcade-sort"><span>Sort</span><select><option value="featured">Featured</option><option value="az">A to Z</option><option value="new">Recently added</option><option value="favourites">Favourites first</option></select></label>' +
      '<button class="btn-game arcade-clear" type="button">Clear filters</button>' +
    '</div>' +
    '<div class="arcade-categories" role="group" aria-label="Game categories">' +
      ['all', 'cards', 'puzzles', 'word', 'board', 'arcade', 'together', 'soccer', 'daily'].map(function (cat) {
        var name = cat === 'all' ? 'All games' : cat === 'together' ? 'With a friend' : cat.charAt(0).toUpperCase() + cat.slice(1);
        return '<button type="button" data-category="' + cat + '" aria-pressed="' + (cat === 'all') + '">' + name + '</button>';
      }).join("") +
    '</div>' +
    '<div class="arcade-categories arcade-seats" role="group" aria-label="Players">' +
      '<button type="button" data-seats="solo" aria-pressed="false">Solo</button>' +
      '<button type="button" data-seats="local" aria-pressed="false">Same device</button>' +
      '<button type="button" data-seats="online" aria-pressed="false">Online friends</button>' +
    '</div>' +
    '<p class="arcade-result-count" aria-live="polite"></p>' +
    '<p class="arcade-empty" hidden>No games match those filters. <button type="button">Show all games</button></p>';
  grid.parentNode.insertBefore(panel, grid);

  var recentPanel = document.createElement("section");
  recentPanel.className = "arcade-recent";
  recentPanel.hidden = true;
  recentPanel.innerHTML = '<div class="arcade-recent-head"><div><span class="eyebrow">On this device</span><h3>Jump back in</h3></div><a href="./stats/">Your stats →</a></div><div class="arcade-recent-grid"></div>';
  panel.parentNode.insertBefore(recentPanel, grid);

  // Two players on one screen is how classes use the arcade (Honduras, Nov
  // 2026: Connect 4 was the most-opened game). Built from the hub's own tiles,
  // so a missing game simply drops out of the row.
  var together = [
    ["connect-4", "Two players, one screen"],
    ["checkers", "Two players, one screen"],
    ["reversi", "Two players, one screen"],
    ["thirteen", "Invite friends with a link"]
  ];
  var togetherPanel = document.createElement("section");
  togetherPanel.className = "arcade-recent arcade-together";
  togetherPanel.setAttribute("aria-labelledby", "arcade-together-title");
  togetherPanel.innerHTML = '<div class="arcade-recent-head"><div><span class="eyebrow">Two players</span><h3 id="arcade-together-title">Play with a friend</h3></div></div><div class="arcade-together-grid"></div>';
  var togetherGrid = togetherPanel.querySelector(".arcade-together-grid");
  together.forEach(function (pair) {
    var record = records.filter(function (r) { return r.slug === pair[0]; })[0];
    if (!record) return;
    var link = document.createElement("a");
    link.className = "arcade-recent-card";
    link.href = record.tile.href;
    var img = record.tile.querySelector("img");
    link.innerHTML = (img ? img.outerHTML : "") + '<span><strong>' + record.title + '</strong><small>' + pair[1] + '</small></span><b aria-hidden="true">→</b>';
    togetherGrid.appendChild(link);
  });
  if (togetherGrid.children.length) panel.parentNode.insertBefore(togetherPanel, grid);

  var input = panel.querySelector("input");
  var select = panel.querySelector("select");
  var count = panel.querySelector(".arcade-result-count");
  var empty = panel.querySelector(".arcade-empty");
  var activeCategory = "all", seats = "";

  function resumeParams(slug, variant) {
    var match;
    if (slug === "solitaire" && (match = /^draw-([13])-daily-([0-9]{4}-[0-9]{2}-[0-9]{2})$/.exec(variant))) {
      return { draw: match[1], daily: match[2] };
    }
    if (slug === "solitaire" && (match = /^draw-([13])$/.exec(variant))) {
      return { draw: match[1] };
    }
    if (slug === "freecell") {
      match = /^random-cells-([124])$/.exec(variant);
      if (match) return { cells: match[1] };
      match = /^daily-(-?\d+)-cells-([124])$/.exec(variant);
      if (match && Number.isSafeInteger(Number(match[1]))) return { daily: match[1], cells: match[2] };
    }
    return null;
  }
  function renderRecent() {
    var recent = readJSON("sp_recent", []);
    if (!Array.isArray(recent)) recent = [];
    var bySlug = {};
    records.forEach(function (record) { bySlug[record.slug] = record; });
    var items = recent.filter(function (item) { return item && bySlug[item.slug]; }).slice(0, 4);
    recentPanel.hidden = items.length === 0;
    var recentGrid = recentPanel.querySelector(".arcade-recent-grid");
    recentGrid.innerHTML = "";
    items.forEach(function (item) {
      var record = bySlug[item.slug];
      var link = document.createElement("a");
      link.className = "arcade-recent-card";
      var url = new URL(record.tile.href);
      var resume = window.SnackPackResume;
      var direct = item.slug === "solitaire" || item.slug === "freecell";
      var saved = resume && resume.latest(item.slug, direct ? function (entry) {
        return entry.schemaVersion === 1 && entry.gameVersion === 1 && resumeParams(item.slug, entry.variant);
      } : null);
      var params = saved && resumeParams(item.slug, saved.variant);
      if (params) Object.entries(params).forEach(function (entry) { url.searchParams.set(entry[0], entry[1]); });
      link.href = url.href;
      var img = record.tile.querySelector("img");
      var label = params ? "Resume saved game" : saved ? "Saved progress on this device" : "Play again";
      link.innerHTML = (img ? img.outerHTML : "") + '<span><strong>' + record.title + '</strong><small>' + label + '</small></span><b aria-hidden="true">→</b>';
      recentGrid.appendChild(link);
    });
  }
  function render() {
    var query = input.value.trim().toLowerCase();
    var visible = 0;
    records.forEach(function (record) {
      var matchesCategory = activeCategory === "all" || record.cats.indexOf(activeCategory) >= 0;
      var matchesText = !query || record.text.indexOf(query) >= 0;
      var daily = activeCategory === "daily" && matchesCategory;
      record.tile.setAttribute("href", record.href + (daily
        ? "?daily=" + new Date().toISOString().slice(0, 10) + (record.slug === "thirteen" ? "&featured=1" : "")
        : ""));
      record.wrap.hidden = !(matchesCategory && matchesText && (!seats || record.cats.includes(seats)));
      if (!record.wrap.hidden) visible++;
      var starred = favs.indexOf(record.slug) >= 0;
      record.fav.classList.toggle("is-favourite", starred);
      record.fav.querySelector("span").textContent = starred ? "★" : "☆";
      record.fav.setAttribute("aria-pressed", String(starred));
      record.fav.setAttribute("aria-label", (starred ? "Remove " : "Add ") + record.title + (starred ? " from favourites" : " to favourites"));
    });
    var ordered = records.slice();
    if (select.value === "az") ordered.sort(function (a, b) { return a.title.localeCompare(b.title); });
    else if (select.value === "new") ordered.sort(function (a, b) { return (recentAdded.indexOf(b.slug) >= 0) - (recentAdded.indexOf(a.slug) >= 0) || a.index - b.index; });
    else if (select.value === "favourites") ordered.sort(function (a, b) { return (favs.indexOf(b.slug) >= 0) - (favs.indexOf(a.slug) >= 0) || a.index - b.index; });
    else ordered.sort(function (a, b) { return featuredRank(a) - featuredRank(b) || a.index - b.index; });
    ordered.forEach(function (record) { grid.appendChild(record.wrap); });
    count.textContent = visible + (visible === 1 ? " game" : " games") + " shown" +
      (seats === "local" ? " · 2 people sharing one screen" :
       seats === "online" ? " · 2–4 people by invitation" :
       seats === "solo" ? " · 1 person, including games against the computer" : "");
    empty.hidden = visible !== 0;
    var searching = !!seats || !!query || activeCategory !== "all" || select.value !== "featured";
    recentPanel.hidden = searching || !recentPanel.querySelector("a.arcade-recent-card");
    togetherPanel.hidden = searching;
  }
  function clearFilters() {
    seats = "";
    panel.querySelectorAll("[data-seats]").forEach(function (b) { b.setAttribute("aria-pressed","false"); });
    input.value = ""; select.value = "featured"; activeCategory = "all";
    panel.querySelectorAll("[data-category]").forEach(function (button) { button.setAttribute("aria-pressed", String(button.dataset.category === "all")); });
    render(); input.focus();
  }
  panel.querySelectorAll("[data-category]").forEach(function (button) {
    button.addEventListener("click", function () {
      activeCategory = button.dataset.category;
      panel.querySelectorAll("[data-category]").forEach(function (item) { item.setAttribute("aria-pressed", String(item === button)); });
      render();
    });
  });
  panel.querySelectorAll("[data-seats]").forEach(function (button) {
    button.addEventListener("click", function () {
      seats = seats === button.dataset.seats ? "" : button.dataset.seats;
      panel.querySelectorAll("[data-seats]").forEach(function (item) {
        item.setAttribute("aria-pressed", String(item.dataset.seats === seats));
      });
      render();
    });
  });
  input.addEventListener("input", render);
  select.addEventListener("change", render);
  panel.querySelector(".arcade-clear").addEventListener("click", clearFilters);
  empty.querySelector("button").addEventListener("click", clearFilters);
  renderRecent(); render();
}());
