/* read/shelf-filter.js — type and age filters plus "New" badges on /read/.
 *
 * Why: the shelf passed 25 books (29 on 2026-10-15), which is a long scroll on
 * a phone. Parents arrive asking "what suits a 5-year-old?" or "any maths?".
 * Each card carries data-kind (phonics / stories / maths), data-age ("min-max")
 * and data-added (YYYY-MM-DD), all generated from SHELF by
 * scripts/build-read-shelf.mjs.
 *
 * Progressive enhancement: the filter bar ships `hidden` and is revealed here,
 * so without JavaScript the full shelf shows. The choice lives in the URL
 * (?type=maths&age=7-8) so a filtered shelf can be shared, and needs no storage.
 * "New" is worked out from today's date in the reader's browser, so the badge
 * never goes stale between site builds.
 */
(function () {
  "use strict";

  var bar = document.querySelector(".read-filters");
  var cards = Array.prototype.slice.call(document.querySelectorAll(".read-library-card[data-kind]"));
  if (!bar || !cards.length) return;

  var favourite = document.createElement("button");
  favourite.type = "button";
  favourite.className = "read-filter-btn";
  favourite.textContent = "Favourites";
  bar.querySelector("[data-filter-saved]").after(favourite);
  function isFavourite(card) {
    try { return localStorage.getItem("snackpack.favourite." + new URL(card.href).pathname.split("/")[2]) === "1"; }
    catch (_) { return false; }
  }
  window.addEventListener("pageshow", function () { if (state.favourites) apply(false); });
  var NEW_DAYS = 30;
  var status = bar.querySelector("[data-filter-status]");
  var empty = document.querySelector("[data-filter-empty]");
  var groups = Array.prototype.slice.call(document.querySelectorAll(".read-shelf-group"));
  var allOpen = false;
  var allButton = document.createElement("button");
  allButton.type = "button";
  allButton.className = "text-link shelf-toggle";
  bar.after(allButton);
  var shelves = groups.map(function (group) {
    var items = Array.from(group.querySelectorAll(".read-library-card"));
    if (items.length <= 6) return null;
    var button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-secondary shelf-toggle";
    var grid = group.querySelector(".read-library-grid");
    grid.id = group.id + "-items";
    button.setAttribute("aria-controls", grid.id);
    group.appendChild(button);
    var shelf = {items:items, button:button, open:false,
      title:group.querySelector("h2").textContent.split(" · ")[0]};
    button.onclick = function () {
      if (allOpen) {
        shelves.forEach(function (s) { s.open = true; });
        allOpen = false;
      }
      shelf.open = !shelf.open;
      apply(false);
      if (shelf.open) items[6].focus();
      else button.scrollIntoView({block:"nearest"});
    };
    return shelf;
  }).filter(Boolean);
  allButton.onclick = function () {
    allOpen = !allOpen;
    shelves.forEach(function (s) { s.open = false; });
    apply(false);
  };
  function showShelves(filtered) {
    allButton.hidden = !!filtered || !shelves.length;
    allButton.textContent = allOpen ? "Shorten all shelves" : "Expand all shelves";
    allButton.setAttribute("aria-expanded", String(allOpen));
    shelves.forEach(function (s) {
      var open = allOpen || s.open;
      s.button.hidden = !!filtered;
      s.button.setAttribute("aria-expanded", String(open));
      s.button.textContent = open ? "Show fewer books" : "View all " + s.items.length + " books";
      s.button.setAttribute("aria-label", s.button.textContent + " · " + s.title);
      if (!filtered && !open) s.items.slice(6).forEach(function (card) { card.hidden = true; });
    });
  }
  var params = new URLSearchParams(location.search);
  var search = bar.querySelector("[data-read-search]");
  var state = { kind: params.get("type") || "all", age: params.get("age") || "all", saved: params.get("saved") === "1", query: (params.get("q") || "").slice(0, 120) };
  if (search) search.value = state.query;
  function folded(text) {
    return String(text).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }

  function range(text) {
    var p = String(text).split("-");
    return [parseInt(p[0], 10), parseInt(p[1], 10)];
  }

  const resources = [
    [/\b(dinosaurs?|handwriting|activity|activities|colou?ring|colou?r|draw|drawing|worksheets?|printables?|pdfs?)\b/, "/read/colouring/", "Colouring sheets & drawing activities"],
    [/\b(print|printing|printables?|pdfs?|worksheets?)\b/, "/read/collections/", "Printable book packs"],
    [/\b(phonics|decodable|sound|sounds|worksheets?|pdfs?)\b/, "/guides/free-printable-decodable-readers/#phonics-pack", "Five-minute phonics worksheets"],
    [/\b(phonics|decodable|pdfs?|first readers)\b/, "/read/collections/first-phonics/", "Seven first readers in one PDF"],
    [/\b(bedtime|quiet|sleep)\b/, "/read/collections/bedtime/", "Quiet stories for bedtime"],
    [/\b(teacher|teachers|lesson|classroom)\b/, "/for-teachers/", "Teacher resources"]
  ];
  function showResources() {
    const box = document.getElementById("resource-results");
    if (!box) return false;
    box.replaceChildren();
    if (!state.saved && !state.favourites) {
      for (const [pattern,href,label] of resources) {
        if (!pattern.test(folded(state.query))) continue;
        const a = document.createElement("a");
        a.href = href;
        a.textContent = label;
        a.className = "text-link";
        box.append(a);
      }
    }
    box.hidden = !box.childElementCount;
    return !box.hidden;
  }
  function matches(card) {
    if (state.favourites && !isFavourite(card)) return false;
    if (state.saved && card.getAttribute("data-saved-state") !== "saved") return false;
    if (state.kind !== "all" && card.getAttribute("data-kind") !== state.kind) return false;
    var text = folded(card.getAttribute("data-search") || card.textContent);
    const aliases = {phonics:"phonics", maths:"math maths mathematics", stories:"story stories", alphabet:"alphabet abcs", animals:"animals animal science"};
    text += " " + aliases[card.dataset.kind];
    if (/\/(ted-e-bears-blanket-fort|meow-inaras-moonlight-story)\/$/.test(card.pathname)) text += " bedtime quiet sleep";
    var words = folded(state.query).split(/\s+/).filter(Boolean);
    if (!words.every(function (word) { return text.indexOf(word) !== -1 || text.replace(/ /g, "").indexOf(word) !== -1; })) return false;
    if (state.age === "all") return true;
    var book = range(card.getAttribute("data-age"));
    var want = range(state.age);
    return book[0] <= want[1] && book[1] >= want[0]; // the ranges overlap
  }

  function syncButtons(attr, value) {
    Array.prototype.forEach.call(bar.querySelectorAll("[" + attr + "]"), function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute(attr) === value));
    });
  }

  function apply(updateUrl) {
    // An unknown value in a shared link (e.g. a typo) falls back to "all",
    // and the address bar is tidied so the bad value is not passed on.
    function valid(attr, value) { return Array.prototype.some.call(bar.querySelectorAll("[" + attr + "]"), function (b) { return b.getAttribute(attr) === value; }); }
    if (!valid("data-filter-kind", state.kind)) { state.kind = "all"; updateUrl = true; }
    if (!valid("data-filter-age", state.age)) { state.age = "all"; updateUrl = true; }
    var savedButton = bar.querySelector("[data-filter-saved]"); if(savedButton) savedButton.setAttribute("aria-pressed",String(state.saved));
    syncButtons("data-filter-kind", state.kind);
    syncButtons("data-filter-age", state.age);
    var shown = 0;
    cards.forEach(function (c) {
      var ok = matches(c);
      c.hidden = !ok;
      if (ok) shown++;
    });
    groups.forEach(function (g) {
      var any = g.querySelector(".read-library-card[data-kind]:not([hidden])");
      g.hidden = !any;
      var chip = document.querySelector('.read-jump-chip[href="#' + g.id + '"]');
      if (chip) chip.hidden = !any;
    });
    favourite.setAttribute("aria-pressed", String(!!state.favourites));
    var filtered = state.favourites || state.saved || state.kind !== "all" || state.age !== "all" || state.query.trim();
    showShelves(filtered);
    document.body.classList.toggle("finding-books", !!filtered);
    status.textContent = filtered ? "Showing " + shown + " of " + cards.length + " books" + (state.saved ? ". Saved results depend on this device." : "") : "";
    var clear = bar.querySelector('[data-read-reset]'); if (clear) clear.hidden = !filtered;
    const hasResources = showResources();
    if (hasResources && !shown) status.textContent = "Matching resources above";
    if (empty) empty.hidden = shown > 0 || hasResources;
    if (updateUrl && window.history && history.replaceState) {
      var q = new URLSearchParams(location.search);
      if(state.saved) q.set("saved","1"); else q.delete("saved");
      if (state.kind === "all") q.delete("type"); else q.set("type", state.kind);
      if (state.age === "all") q.delete("age"); else q.set("age", state.age);
      q.delete("q"); // Keep typed searches out of URLs and referrers.
      var qs = q.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
    }
  }

  bar.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-read-reset")) { allOpen = true; state = { kind: "all", age: "all", saved: false, query: "" }; if (search) { search.value = ""; search.focus(); } }
    else if (b === favourite) state.favourites = !state.favourites;
    else if (b.hasAttribute("data-filter-saved")) state.saved = !state.saved;
    else if (b.hasAttribute("data-filter-kind")) state.kind = b.getAttribute("data-filter-kind");
    else if (b.hasAttribute("data-filter-age")) state.age = b.getAttribute("data-filter-age");
    else return;
    apply(true);
  });

  let searchTimer;
  if (search) search.addEventListener("input", function () {
    state.query = search.value.slice(0, 120);
    apply(true);
    clearTimeout(searchTimer);
    if (state.query.trim()) searchTimer = setTimeout(() => {
      if (state.query.trim()) window.SPReadCount?.("shelf", empty.hidden ? "search-match" : "search-empty");
    }, 600);
  });
  window.addEventListener("popstate", function () {
    var p = new URLSearchParams(location.search);
    state = { kind: p.get("type") || "all", age: p.get("age") || "all", saved: p.get("saved") === "1", query: (p.get("q") || "").slice(0, 120) };
    if (search) search.value = state.query;
    apply(false);
  });

  if (empty) {
    var reset = empty.querySelector("[data-filter-reset]");
    if (reset) reset.addEventListener("click", function () {
      allOpen = true;
      state = { kind: "all", age: "all", saved: false, query: "" };
      if (search) search.value = "";
      apply(true);
      var first = bar.querySelector("button");
      if (first) first.focus();
    });
  }

  // "New" badges: added within the last NEW_DAYS days, by the reader's own clock.
  var today = new Date();
  today.setHours(0, 0, 0, 0);
  cards.forEach(function (c) {
    var parts = (c.getAttribute("data-added") || "").split("-");
    if (parts.length !== 3) return;
    var added = new Date(+parts[0], +parts[1] - 1, +parts[2]);
    var days = (today - added) / 86400000;
    if (days < 0 || days > NEW_DAYS) return;
    var eyebrow = c.querySelector(".eyebrow");
    if (!eyebrow || c.querySelector(".read-new-badge")) return;
    var badge = document.createElement("span");
    badge.className = "read-new-badge";
    badge.textContent = "New";
    eyebrow.parentNode.insertBefore(badge, eyebrow);
  });

  window.addEventListener("read-saved-status", function(event) {
    cards.forEach(function(card) {
      var slug = new URL(card.href).pathname.split("/")[2];
      var value = event.detail && event.detail[slug] || "unavailable";
      card.setAttribute("data-saved-state",value);
      var label = card.querySelector("[data-saved-label]");
      if(label) label.textContent = {saved:"Saved on this device",incomplete:"Incomplete or needs update",unsaved:"Not saved on this device",unavailable:"Saved status unavailable"}[value];
    });
    apply(false);
  });
  bar.hidden = false;
  apply(false);
})();
