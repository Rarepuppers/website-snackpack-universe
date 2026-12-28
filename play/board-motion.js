/* board-motion.js — movement for boards that redraw their pieces.
 *
 *   var motion = SnackPackBoard.track(boardEl, {
 *     pieces: ".ck-piece",
 *     cell: function (el) {},   // where the piece is
 *     kind: function (el) {},   // what it is; the first letter is its side
 *     turn: true                // discs that stay put and change sides
 *   });
 *   motion.draw(function () { ...redraw the board... });
 *
 * draw() notes where the pieces are on the screen, redraws, then glides each
 * piece that moved from its old spot. A redraw part-way through a move lets
 * the move finish. The game never waits: rules, saves and input carry on.
 * Everything is skipped for reduced motion.
 */
(function () {
  "use strict";

  var EASE = "cubic-bezier(.22,.9,.3,1)";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var running = new WeakMap(), leaving = [];

  function enabled() { return document.body.dataset.motion !== "off" && !reduced.matches && typeof Element.prototype.animate === "function"; }
  function middle(rect) { return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }; }
  function gap(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  function run(el, frames, options, at) {
    var animation = el.animate(frames, Object.assign({ fill: "backwards", easing: EASE }, options));
    if (document.body.dataset.motion === "fast") animation.playbackRate = 2;
    if (at) animation.currentTime = at;
    running.set(el, { frames: frames, options: options, animation: animation });
    el.classList.add("is-moving");
    animation.onfinish = function () { running.delete(el); el.classList.remove("is-moving"); };
  }

  // A copy above the page for a piece that has left the board.
  function leave(piece, frames, options) {
    var copy = piece.el.cloneNode(true), r = piece.rect;
    copy.removeAttribute("data-i"); copy.setAttribute("aria-hidden", "true");
    copy.style.cssText = "position:fixed;margin:0;z-index:20;pointer-events:none;left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px;height:" + r.height + "px";
    document.body.appendChild(copy);
    leaving.push(copy);
    copy.animate(frames, Object.assign({ fill: "both", easing: "ease-in" }, options)).onfinish = function () { copy.remove(); };
  }

  function track(root, o) {
    function look() {
      return Array.from(root.querySelectorAll(o.pieces), function (el) {
        var move = running.get(el), rect = el.getBoundingClientRect();
        return { el: el, cell: String(o.cell(el)), kind: o.kind(el), rect: rect, at: middle(rect), move: move, time: move && move.animation.currentTime };
      });
    }
    function glide(piece, from, time) {
      var dx = from.x - piece.at.x, dy = from.y - piece.at.y;
      run(piece.el, [{ translate: dx + "px " + dy + "px" }, { translate: "0px 0px" }],
        { duration: time || Math.min(340, 190 + Math.hypot(dx, dy) * .25) });
    }
    /* how.from: the cell a piece came from when its stack does not show it.
       how.off: the element that takes a piece leaving the board.
       how.time: a set time for this move. */
    function draw(redraw, how) {
      if (!enabled()) { redraw(); return; }
      how = how || {};
      var before = look();
      redraw();
      if (!before.length) return;
      var after = look(), placed = null;

      // Pieces that kept their place, or are still on the way to it.
      after.forEach(function (piece) {
        var old = before.find(function (b) { return !b.used && b.cell === piece.cell && b.kind === piece.kind; });
        if (!old) return;
        old.used = piece.done = true;
        if (old.el === piece.el) return;
        if (old.move && (o.turn || !o.follow)) run(piece.el, old.move.frames, old.move.options, old.time);
        else if (o.follow && gap(old.at, piece.at) > 1) glide(piece, old.at, how.time);
      });
      if (o.turn) {
        after.forEach(function (piece) { if (!piece.done && !before.some(function (b) { return b.cell === piece.cell; })) placed = piece; });
      }
      after.forEach(function (piece) {
        if (piece.done) return;
        if (o.turn) {
          var under = before.find(function (b) { return !b.used && b.cell === piece.cell; });
          if (!under) { run(piece.el, [{ transform: "scale(.5)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 180 }); return; }
          under.used = true;
          var wait = placed ? Math.max(0, gap(placed.at, piece.at) / piece.rect.width - 1) * 45 : 0;
          leave(under, [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], { duration: 130, delay: wait });
          run(piece.el, [{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 170, delay: wait + 130, easing: "ease-out" });
          return;
        }
        function best(test) {
          return before.filter(function (b) { return !b.used && test(b); }).sort(function (a, b) { return gap(a.at, piece.at) - gap(b.at, piece.at); })[0];
        }
        // The same piece, or one that was promoted as it moved.
        var from = best(function (b) { return b.kind === piece.kind; }) || best(function (b) { return b.kind[0] === piece.kind[0]; });
        if (from) from.used = true;
        else from = before.filter(function (b) { return b.cell === String(how.from); }).pop();
        if (from) glide(piece, from.at, how.time);
      });
      before.forEach(function (old) {
        if (old.used) return;
        if (!how.off) { leave(old, [{ opacity: 1 }, { opacity: 0, transform: "scale(.6)" }], { duration: 200 }); return; }
        var to = middle(how.off().getBoundingClientRect());
        leave(old, [{ transform: "none" }, { transform: "translate(" + (to.x - old.at.x) + "px," + (to.y - old.at.y) + "px) scale(.7)" }], { duration: 300, easing: EASE });
      });
    }
    return { draw: draw };
  }

  // Dice tumble once when they are rolled.
  function roll(els) {
    if (!enabled()) return;
    Array.from(els).forEach(function (el, i) {
      el.animate([{ transform: "translateY(-14px) rotate(" + (i % 2 ? 160 : -160) + "deg) scale(.7)", opacity: .3 }, { transform: "none", opacity: 1 }],
        { duration: document.body.dataset.motion === "fast" ? 150 : 300, delay: i * 40, easing: EASE, fill: "backwards" });
    });
  }

  // Leaving copies are placed on the screen, so they go if the page moves.
  window.addEventListener("scroll", function () { leaving.splice(0).forEach(function (copy) { copy.remove(); }); }, { passive: true });

  window.SnackPackBoard = { track: track, roll: roll };
}());
