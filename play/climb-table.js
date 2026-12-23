/* climb-table.js: draws the table for Thirteen (solo and online) and Big Two,
 * and moves the cards played on it.
 *
 * The game owns the rules and calls draw() with what is on the table. Hand
 * cards keep their elements between draws. What moves comes from what changed:
 *
 *   cards you played          glide from your hand to the middle
 *   cards someone else played turn over on their way from that seat
 *   the play they beat        fades away underneath
 *   a hand with new cards     is dealt afresh
 *
 * Cards are { value: 1 to 13, suit, id }. The table uses trick-table.css, with
 * the differences in climb-table.css.
 */
(function () {
  "use strict";
  var RANK = { 1: "A", 11: "J", 12: "Q", 13: "K" }, WORD = { 1: "Ace", 11: "Jack", 12: "Queen", 13: "King" };
  var SEATS = ["tc-west", "tc-north", "tc-east"];
  var motion = window.SnackPackCards, faces = window.SnackPackFaces;

  // o: table, seats, pile, hand (elements); suits: icon names by suit number.
  window.SnackPackClimb = function (o) {
    var rich = false, last = null, dealt = false;

    o.seats.innerHTML = SEATS.map(function (cls) {
      return '<div class="tc-seat ' + cls + '"><div class="tc-info"><span class="tc-name"></span><span class="tc-sub"></span></div><div class="tc-fan" aria-hidden="true"></div></div>';
    }).join("");
    var seats = [].slice.call(o.seats.children);

    function fill(el, c) {
      var suit = o.suits[c.suit], icon = 'card-suit-icon card-suit-icon--' + suit + '" aria-hidden="true"></span>';
      el.innerHTML = rich ? faces.html(c.value, suit) :
        '<span class="r">' + (RANK[c.value] || c.value) + '</span><span class="small ' + icon + faces.friend(c.value, suit) + '<span class="big ' + icon;
    }
    function make(c, tag) {
      var el = document.createElement(tag), suit = o.suits[c.suit], red = suit === "heart" || suit === "diamond";
      el.className = "tc-card th-card " + (red ? "red th-card--red" : "black");
      if (tag === "button") el.type = "button"; else el.setAttribute("role", "img");
      el.dataset.id = c.id;
      // The suit is only a picture, so name the card for screen readers.
      el.setAttribute("aria-label", (WORD[c.value] || c.value) + " of " + suit + "s");
      fill(el, c);
      return el;
    }
    function syncHand(cards) {
      var have = {};
      [].forEach.call(o.hand.children, function (el) { have[el.dataset.id] = el; });
      cards.forEach(function (c, i) {
        var el = have[c.id] || make(c, "button");
        delete have[c.id];
        if (o.hand.children[i] !== el) o.hand.insertBefore(el, o.hand.children[i] || null);
      });
      Object.keys(have).forEach(function (id) { have[id].remove(); });
    }
    // A short word beside a player, such as "Pass". It outlasts the next few
    // turns, so it can still be read at the fastest speed. Screen readers get
    // the same news from the page's own message.
    function say(seat, text, big) {
      var at = seat ? seats[seat - 1] : o.pile.parentNode, was = at.querySelector(".climb-say");
      if (was) was.remove();
      var el = document.createElement("span");
      el.className = "climb-say" + (big ? " climb-say--big" : "");
      el.setAttribute("aria-hidden", "true");
      el.textContent = text;
      at.appendChild(el);
      setTimeout(function () { el.remove(); }, big ? 3000 : 1800);
    }
    function fan(seat) { return seats[seat - 1].querySelector(".tc-fan"); }
    function ids(cards) { return cards.map(function (c) { return c.id; }).join(); }

    // view: hand, pile (cards), by (0 you, 1 to 3 clockwise),
    // seats: three of { name, note, count, turn, passed, friend }
    function draw(view) {
      var before = last, pile = view.pile || [];
      last = view;
      var known = {}, old = [].slice.call(o.pile.children);
      [].forEach.call(o.hand.children, function (el) { known[el.dataset.id] = el.getBoundingClientRect(); });
      var fresh = view.hand.some(function (c) { return !known[c.id]; });
      var played = pile.length > 0 && !fresh && ids(pile) !== ids(before.pile || []);
      var cleared = !fresh && old.length > 0 && (played || !pile.length);

      view.seats.forEach(function (s, i) {
        var seat = seats[i], cards = fan(i + 1);
        seat.className = "tc-seat " + SEATS[i] + (s.turn ? " is-turn" : "") + (s.passed ? " is-passed" : "");
        seat.querySelector(".tc-name").textContent = s.name;
        seat.querySelector(".tc-name").dataset.friend = s.friend || "";
        seat.querySelector(".tc-sub").textContent = s.count + (s.count === 1 ? " card" : " cards") + (s.note ? " · " + s.note : "");
        while (cards.children.length > s.count) cards.lastElementChild.remove();
        while (cards.children.length < s.count) cards.appendChild(document.createElement("i"));
      });
      if (cleared) motion.away(old, { cls: "trick-lift", rich: rich, duration: 260, frames: function () {
        return [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-14px) scale(.94)" }];
      } });

      var n = Math.max(1, view.hand.length);
      o.hand.style.setProperty("--n", n);
      o.hand.style.setProperty("--half", n > 7 ? Math.ceil(n / 2) : n);
      syncHand(view.hand);
      if (fresh || played || cleared) {
        o.pile.textContent = "";
        o.pile.style.setProperty("--n", Math.max(1, pile.length));
        pile.forEach(function (c) { o.pile.appendChild(make(c, "div")); });
      }
      var sample = o.hand.firstElementChild || o.pile.firstElementChild, was = rich;
      if (sample) rich = innerWidth > 760 && sample.offsetWidth >= faces.minWidth;
      o.table.classList.toggle("card-rich", rich);
      if (rich !== was) {
        view.hand.forEach(function (c, i) { fill(o.hand.children[i], c); });
        pile.forEach(function (c, i) { fill(o.pile.children[i], c); });
      }

      if (fresh) {
        o.table.querySelectorAll(".climb-say").forEach(function (el) { el.remove(); });
        if (dealt && window.SnackPackAudio) window.SnackPackAudio.play("whoosh");
        dealIn(dealt);
        dealt = true;
        return;
      }
      if (!motion.enabled()) return;
      if (played) [].forEach.call(o.pile.children, function (el, i) {
        var from = known[el.dataset.id];
        if (from) { motion.fly([el], new Map([[el, from]])); return; }
        if (!view.by) return;
        var r = fan(view.by).getBoundingClientRect(), to = el.getBoundingClientRect();
        motion.flip(el, { left: r.left + r.width / 2 - to.width / 2, top: r.top + r.height / 2 - to.height / 2 }, document.createElement("div"), i * 45);
      });
      // Close the gaps in the hand, leaving cards already in place alone.
      var spots = new Map(), moving = [].filter.call(o.hand.children, function (el) {
        var a = known[el.dataset.id], b = el.getBoundingClientRect();
        spots.set(el, a);
        return Math.hypot(a.left - b.left, a.top - b.top) > 1;
      });
      if (moving.length) motion.fly(moving, spots);
    }

    function dealIn(quick) {
      var els = [], r = o.pile.getBoundingClientRect(), piles = [o.hand, fan(1), fan(2), fan(3)];
      for (var i = 0; i < 13; i++) piles.forEach(function (pile) { if (pile.children[i]) els.push(pile.children[i]); });
      motion.deal(els, { x: r.left + r.width / 2, y: r.top + r.height / 2 }, quick);
    }

    var resizeTimer = null;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { if (last) draw(last); }, 120);
    });
    // A deal in one short line, so a saved game can go back to its start.
    function note(players) { return players.map(function (p) { return ids(p.hand); }).join("|"); }
    function recall(players, line) {
      line.split("|").forEach(function (hand, i) {
        players[i].hand = hand.split(",").map(function (id) { var at = id.split("-"); return { value: +at[0], suit: +at[1], id: id }; });
      });
    }
    return { draw: draw, say: say, note: note, recall: recall };
  };
}());
