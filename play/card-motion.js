/* card-motion.js — movement for card tables whose cards are persistent elements.
 *
 * The game owns the rules and the DOM. This file only animates a card from
 * where the player last saw it to where it now sits:
 *
 *   var before = SnackPackCards.measure(cards);   // read positions
 *   ...move the elements between piles...
 *   SnackPackCards.fly(cards, before);            // glide into place
 *
 * Positions are read from the screen, so a card interrupted mid-flight carries
 * on from that spot. Nothing here delays the game state: input, saves and undo
 * never wait for an animation. Everything is skipped for reduced motion.
 */
(function () {
  "use strict";

  var EASE = "cubic-bezier(.22,.9,.3,1)";
  var EASE_FLIP = "cubic-bezier(.35,.5,.35,1)";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var active = new WeakMap();
  var layer = 100;

  function enabled() {
    return !reduced.matches && typeof Element.prototype.animate === "function";
  }

  // "Faster animations" in Table settings halves every duration and delay.
  function pace() { return document.documentElement.dataset.fast ? .5 : 1; }
  function timed(options) {
    return Object.assign({}, options, { duration: options.duration * pace(), delay: (options.delay || 0) * pace() });
  }

  function stop(el) {
    var animation = active.get(el);
    if (!animation) return;
    active.delete(el);
    animation.cancel();
    settle(el);
  }

  function settle(el) {
    el.style.zIndex = el.style.pointerEvents = "";
    var cover = el.querySelector(":scope > .card-cover");
    if (cover) cover.remove();
  }

  function run(el, frames, options) {
    stop(el);
    var animation = el.animate(frames, timed(options));
    active.set(el, animation);
    animation.onfinish = function () {
      if (active.get(el) !== animation) return;
      active.delete(el);
      settle(el);
    };
  }

  function measure(els) {
    var rects = new Map();
    els.forEach(function (el) { if (el.isConnected) rects.set(el, el.getBoundingClientRect()); });
    return rects;
  }

  // Cards later in the list land later and on top, so a run stays in order.
  function fly(els, before) {
    els.forEach(stop);
    if (!enabled()) return;
    var after = measure(els), order = 0;
    els.forEach(function (el) {
      var a = before.get(el), b = after.get(el);
      if (!a || !b) return;
      var dx = a.left - b.left, dy = a.top - b.top, distance = Math.hypot(dx, dy);
      if (distance < 1) return;
      run(el, [{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }], {
        duration: Math.min(320, 190 + distance * .2), delay: order++ * 16, easing: EASE, fill: "backwards"
      });
      el.style.zIndex = ++layer;
    });
  }

  // Fan cards out from one point, in the order given.
  function deal(els, origin, quick) {
    els.forEach(stop);
    if (!enabled()) return;
    var after = measure(els);
    els.forEach(function (el, i) {
      var b = after.get(el);
      if (!b) return;
      var dx = origin.x - b.left - b.width / 2, dy = origin.y - b.top - b.height / 2;
      var tilt = (i * 37 % 17) - 8;
      run(el, [
        { transform: "translate(" + dx + "px," + dy + "px) rotate(" + tilt + "deg)" },
        { transform: "none" }
      ], { duration: quick ? 240 : 340, delay: i * (quick ? 4 : 9), easing: EASE, fill: "backwards" });
      el.style.zIndex = ++layer;
    });
  }

  // Turn a card over on its way from an earlier position. `cover` is the side
  // the player saw before; it hides the new side until the card is edge-on.
  function flip(el, from, cover, delay) {
    stop(el);
    if (!enabled() || !from) return;
    var to = el.getBoundingClientRect();
    var dx = from.left - to.left, dy = from.top - to.top, far = Math.hypot(dx, dy) > 1;
    var lift = far ? to.height * .1 : 0, size = far ? 1.07 : 1;
    function at(x, y, turn, scale) {
      return "translate(" + x + "px," + y + "px) perspective(900px) rotateY(" + turn + "deg) scale(" + scale + ")";
    }
    var timing = { duration: far ? 340 : 240, delay: delay || 0, easing: far ? EASE_FLIP : "ease-out", fill: "backwards" };
    cover.classList.add("card-cover");
    cover.setAttribute("aria-hidden", "true");
    cover.removeAttribute("style");
    el.appendChild(cover);
    cover.animate([{ opacity: 1 }, { opacity: 1, offset: .499 }, { opacity: 0, offset: .5 }, { opacity: 0 }],
      timed(Object.assign({}, timing, { fill: "both" })));
    run(el, [
      { transform: at(dx, dy, 0, 1) },
      { transform: at(dx / 2, dy / 2 - lift, 90, size), offset: .499 },
      { transform: at(dx / 2, dy / 2 - lift, -90, size), offset: .5 },
      { transform: at(0, 0, 0, 1) }
    ], timing);
    el.style.zIndex = ++layer;
    // A second tap on the pile must reach the pile, not the card leaving it.
    el.style.pointerEvents = "none";
  }

  function shake(els) {
    if (!enabled()) return;
    els.forEach(function (el) {
      run(el, [0, -5, 5, -3, 2, 0].map(function (x) { return { transform: "translateX(" + x + "px)" }; }),
        { duration: 260, easing: "ease-out" });
    });
  }

  // Animate copies of cards that are leaving, above the page, then drop them.
  // frames(rect, index, rects) gives the keyframes for each card.
  function away(els, o) {
    if (!enabled() || !els.length) return;
    var holder = document.createElement("div"), rects = els.map(function (el) { return el.getBoundingClientRect(); });
    holder.className = o.cls + (o.rich ? " card-rich" : "");
    holder.setAttribute("aria-hidden", "true");
    holder.style.setProperty("--cw", rects[0].width + "px");
    holder.style.setProperty("--ch", rects[0].height + "px");
    els.forEach(function (el, i) {
      var copy = el.cloneNode(true);
      ["id", "style", "data-id", "data-idx", "data-face", "disabled", "aria-label", "role"].forEach(function (name) { copy.removeAttribute(name); });
      copy.classList.remove("selected", "is-selected", "is-picked", "hinted", "exposed", "covered");
      if (copy.lastElementChild && copy.lastElementChild.classList.contains("card-cover")) copy.lastElementChild.remove();
      copy.style.left = rects[i].left + "px"; copy.style.top = rects[i].top + "px"; copy.style.width = rects[i].width + "px";
      holder.appendChild(copy);
      copy.animate(o.frames(rects[i], i, rects), timed({ duration: o.duration, easing: "cubic-bezier(.3,.7,.3,1)", fill: "both" }));
    });
    document.body.appendChild(holder);
    setTimeout(function () { holder.remove(); }, o.duration + 20);
  }

  // For tables that rebuild their cards on every move: note where each card is
  // by a data attribute, redraw, then glide the new elements from those spots.
  function spots(root, key) {
    var seen = {};
    if (enabled()) root.querySelectorAll("[data-" + key + "]").forEach(function (el) { seen[el.dataset[key]] = el.getBoundingClientRect(); });
    return seen;
  }
  function glide(root, key, seen) {
    var before = new Map(), els = [];
    root.querySelectorAll("[data-" + key + "]").forEach(function (el) {
      if (seen[el.dataset[key]]) { before.set(el, seen[el.dataset[key]]); els.push(el); }
    });
    fly(els, before);
  }

  // A short burst of cards over the table and a ribbon, for a win. The game
  // plays its own sound. It never takes a tap, and the next tap or key clears it. Reduced motion keeps the ribbon still.
  var partyAt = 0, clearParty = null;
  function party() {
    if (Date.now() - partyAt < 1500) return;
    partyAt = Date.now();
    if (clearParty) clearParty();
    var stage = document.querySelector(".game-stage"), box = stage ? stage.getBoundingClientRect() : null;
    var top = box ? Math.max(0, box.top) : 0, bottom = box ? Math.min(innerHeight, box.bottom) : innerHeight;
    if (bottom - top < 160) { top = 0; bottom = innerHeight; }
    var x = box ? box.left + box.width / 2 : innerWidth / 2, y = top + (bottom - top) * .42;
    var wide = Math.min(box ? box.width : innerWidth, 900), life = enabled() ? 2300 * pace() : 2300;
    var holder = document.createElement("div"), ribbon = document.createElement("div");
    holder.className = "win-party"; holder.setAttribute("aria-hidden", "true");
    ribbon.className = "win-ribbon"; ribbon.textContent = "You win!";
    ribbon.style.left = x + "px"; ribbon.style.top = y + "px";
    if (enabled()) for (var i = 0; i < 30; i++) {
      var card = document.createElement("i"), side = (i * 53 % 101) / 50 - 1, high = .35 + (i * 37 % 60) / 100;
      var dx = side * wide * .5, up = high * (bottom - top) * .55, turn = side * 380 + (i % 2 ? 90 : -90);
      card.textContent = "♠♥♣♦"[i % 4]; card.className = i % 2 ? "red" : "";
      card.style.left = x + "px"; card.style.top = y + "px";
      card.animate([
        { transform: "translate(-50%,-50%) scale(.3)", opacity: 0, easing: "cubic-bezier(.15,.7,.4,1)" },
        { transform: "translate(calc(-50% + " + dx * .6 + "px),calc(-50% - " + up + "px)) rotate(" + turn * .5 + "deg)", opacity: 1, offset: .38, easing: "cubic-bezier(.5,0,.9,.6)" },
        { opacity: 1, offset: .8 },
        { transform: "translate(calc(-50% + " + dx + "px),calc(-50% + " + (bottom - y) + "px)) rotate(" + turn + "deg)", opacity: 0 }
      ], timed({ duration: 1750 + i * 37 % 300, delay: i * 9, fill: "both" }));
      holder.appendChild(card);
    }
    holder.appendChild(ribbon);
    document.body.appendChild(holder);
    if (enabled()) ribbon.animate([
      { transform: "translate(-50%,-50%) scale(.6)", opacity: 0 },
      { transform: "translate(-50%,-50%) scale(1.06)", opacity: 1, offset: .12 },
      { transform: "translate(-50%,-50%)", opacity: 1, offset: .2 },
      { transform: "translate(-50%,-50%)", opacity: 1, offset: .85 },
      { transform: "translate(-50%,-50%)", opacity: 0 }
    ], { duration: life, fill: "both" });
    var timer = setTimeout(done, life);
    function done() {
      clearTimeout(timer); holder.remove(); clearParty = null;
      removeEventListener("pointerdown", done, true); removeEventListener("keydown", done, true);
    }
    addEventListener("pointerdown", done, true); addEventListener("keydown", done, true);
    clearParty = done;
  }

  // Every card game already calls celebrate() when the player wins.
  var pack = window.SnackPack = window.SnackPack || {}, earlier = pack.celebrate;
  pack.celebrate = function () {
    party();
    if (earlier) return earlier.apply(this, arguments);
  };

  window.SnackPackCards = { enabled: enabled, measure: measure, fly: fly, deal: deal, flip: flip, shake: shake, spots: spots, glide: glide, away: away, timed: timed, party: party };
}());
