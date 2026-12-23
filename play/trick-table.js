/* trick-table.js: draws the hand, the trick and the other players' cards for
 * Hearts and Spades, and moves cards between them.
 *
 * The game owns the rules and calls draw() with what is on the table. Cards
 * keep their elements between draws, so one draw never cuts off the movement
 * of the last, and what has to move is worked out from what changed:
 *
 *   a new trick card          flies from the hand, or turns over from its seat
 *   an emptied trick          goes to view.winner
 *   cards gone from the hand  go to seat view.to; new ones come from view.from
 *   view.deal                 everything is dealt afresh from the middle
 *
 * Styles are in trick-table.css, faces in card-faces.js.
 */
(function () {
  "use strict";
  var SUIT = ["club", "diamond", "spade", "heart"];
  var RANK = { 11: "J", 12: "Q", 13: "K", 14: "A" };
  var motion = window.SnackPackCards, faces = window.SnackPackFaces;

  window.SnackPackTrick = function (o) {   // table, hand, trick, seats, name(card), play(card)
    var rich = false, last = null, dealt = false;

    function key(c) { return c.s + "-" + c.r; }
    function fill(el, c) {
      var icon = 'card-suit-icon card-suit-icon--' + SUIT[c.s] + '" aria-hidden="true"></span>';
      el.innerHTML = rich ? faces.html(c.r === 14 ? 1 : c.r, SUIT[c.s]) :
        '<span class="r">' + (RANK[c.r] || c.r) + '</span><span class="small ' + icon + faces.friend(c.r, SUIT[c.s]) + '<span class="big ' + icon;
    }
    function make(c, tag) {
      var el = document.createElement(tag), red = c.s % 2;
      el.className = "tc-card " + (red ? "is-red red" : "black");
      if (tag === "button") el.type = "button"; else el.setAttribute("role", "img");
      el.dataset.face = key(c);
      el.setAttribute("aria-label", o.name(c));
      fill(el, c);
      return el;
    }
    // Make the parent hold exactly these cards, keeping the ones it has.
    function sync(parent, cards, tag, update) {
      var have = {};
      [].forEach.call(parent.children, function (el) { if (el.localName === tag) have[el.dataset.face] = el; });
      cards.forEach(function (c, i) {
        var el = have[key(c)] || make(c, tag);
        if (parent.children[i] !== el) parent.insertBefore(el, parent.children[i] || null);
        update(el, c, i);
      });
      while (parent.children.length > cards.length) parent.lastElementChild.remove();
    }
    function seatPoint(p) {
      var r = (p ? o.seats[p].querySelector(".tc-fan") : o.hand).getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    function at(point, size) { return { left: point.x - size.width / 2, top: point.y - size.height / 2 }; }
    function back() { var el = document.createElement("div"); return el; }

    // Copies of cards that have left the table, on their way to a seat.
    function lift(cards, p, wait) {
      if (!motion.enabled() || !cards.length) return;
      var layer = document.createElement("div"), to = seatPoint(p);
      layer.className = "trick-lift" + (rich ? " card-rich" : "");
      layer.setAttribute("aria-hidden", "true");
      layer.style.setProperty("--cw", cards[0].rect.width + "px");
      layer.style.setProperty("--ch", cards[0].rect.height + "px");
      cards.forEach(function (card, i) {
        var el = card.el.cloneNode(true), size = card.rect;
        el.removeAttribute("style"); el.removeAttribute("data-face"); el.removeAttribute("id");
        el.className = el.className.replace(/ (is-picked|is-new|is-dim|tc-at-\d)/g, "");
        el.style.left = size.left + "px"; el.style.top = size.top + "px";
        layer.appendChild(el);
        var x = to.x - size.left - size.width / 2, y = to.y - size.top - size.height / 2;
        el.animate([{ transform: "none", opacity: 1 }, { transform: "translate(" + x + "px," + y + "px) scale(.45)", opacity: 1, offset: .8 },
          { transform: "translate(" + x + "px," + y + "px) scale(.35)", opacity: 0 }],
          motion.timed({ duration: 380, delay: (wait || 0) + i * 25, easing: "cubic-bezier(.4,.1,.3,1)", fill: "both" }));
      });
      document.body.appendChild(layer);
      setTimeout(function () { layer.remove(); }, 650);
    }

    function draw(view) {
      last = view;
      var wasRich = rich;
      rich = innerWidth > 760 && o.trick.clientHeight / 2.45 >= faces.minWidth;
      o.table.classList.toggle("card-rich", rich);
      if (view.deal) {
        [o.hand, o.trick].forEach(function (el) { el.textContent = ""; });
        document.querySelectorAll(".trick-lift").forEach(function (el) { el.remove(); });
      }
      var seen = {}, held = {}, played = [];
      [].forEach.call(o.hand.children, function (el) { held[el.dataset.face] = seen[el.dataset.face] = { el: el, rect: el.getBoundingClientRect() }; });
      [].forEach.call(o.trick.children, function (el) { var card = { el: el, rect: el.getBoundingClientRect() }; seen[el.dataset.face] = card; played.push(card); });

      var n = view.hand.length;
      o.hand.style.setProperty("--n", Math.max(1, n));
      o.hand.style.setProperty("--half", n > 7 ? Math.ceil(n / 2) : Math.max(1, n));
      sync(o.hand, view.hand, view.reading ? "div" : "button", function (el, c) {
        var how = view.card ? view.card(c) : {};
        el.classList.toggle("is-picked", !!how.picked);
        el.classList.toggle("is-new", !!how.fresh);
        el.classList.toggle("is-dim", !!how.dim);
        if (el.localName !== "button") return;
        el.disabled = !!how.disabled;
        if (how.picked == null) el.removeAttribute("aria-pressed"); else el.setAttribute("aria-pressed", String(how.picked));
      });
      sync(o.trick, view.trick.map(function (e) { return e.c; }), "div", function (el, c, i) {
        var p = view.trick[i].p;
        el.classList.add("tc-at-" + p);
        el.setAttribute("aria-label", o.seatName(p) + ": " + o.name(c));
      });
      if (rich !== wasRich) [[o.hand, view.hand], [o.trick, view.trick.map(function (e) { return e.c; })]].forEach(function (pair) {
        [].forEach.call(pair[0].children, function (el, i) { fill(el, pair[1][i]); });
      });
      for (var p = 1; p < 4; p++) {
        var fan = o.seats[p].querySelector(".tc-fan");
        while (fan.children.length > view.counts[p]) fan.lastElementChild.remove();
        while (fan.children.length < view.counts[p]) fan.appendChild(document.createElement("i"));
      }

      var sound = window.SnackPackAudio;
      if (view.deal) {
        if (dealt && sound) sound.play("whoosh");
        dealt = true;
        dealIn();
        return;
      }
      if (sound && view.trick.length > played.length) sound.play("place");
      if (!motion.enabled()) return;
      if (played.length && !view.trick.length && view.winner != null) lift(played, view.winner);

      var before = new Map(), moving = [], now = {};
      [].forEach.call(o.hand.children, function (el) {
        var from = seen[el.dataset.face];
        now[el.dataset.face] = true;
        if (from && from.el !== el) return;                  // same card, now a button
        if (!from && view.from == null) return;
        before.set(el, from ? from.rect : at(seatPoint(view.from), el.getBoundingClientRect()));
        moving.push(el);
      });
      view.trick.forEach(function (e, i) {
        var el = o.trick.children[i], from = seen[key(e.c)];
        now[key(e.c)] = true;
        if (!from) motion.flip(el, at(seatPoint(e.p), el.getBoundingClientRect()), back());
        else if (from.el !== el) { before.set(el, from.rect); moving.push(el); }
      });
      if (view.to != null) lift(Object.keys(held).filter(function (k) { return !now[k]; }).map(function (k) { return held[k]; }), view.to);
      // Only cards that are out of place need to move; leave the rest in flight.
      moving = moving.filter(function (el) {
        var a = before.get(el), b = el.getBoundingClientRect();
        return Math.hypot(a.left - b.left, a.top - b.top) > 1;
      });
      if (moving.length) motion.fly(moving, before);
    }

    function dealIn(quick) {
      var piles = [o.hand].concat([1, 2, 3].map(function (p) { return o.seats[p].querySelector(".tc-fan"); }));
      var els = [], r = o.trick.getBoundingClientRect();
      for (var i = 0; i < 13; i++) piles.forEach(function (pile) { if (pile.children[i]) els.push(pile.children[i]); });
      motion.deal(els, { x: r.left + r.width / 2, y: r.top + r.height / 2 }, quick);
    }

    o.hand.addEventListener("click", function (e) {
      var el = e.target.closest("button.tc-card");
      if (!el || el.disabled) return;
      var parts = el.dataset.face.split("-");
      o.play({ s: +parts[0], r: +parts[1] });
    });
    var resizeTimer = null;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (last) draw(Object.assign({}, last, { deal: false, from: null, to: null }));
      }, 120);
    });

    return { draw: draw, dealIn: dealIn };
  };
}());
