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
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var active = new WeakMap();
  var layer = 100;

  function enabled() {
    return !reduced.matches && typeof Element.prototype.animate === "function";
  }

  function stop(el) {
    var animation = active.get(el);
    if (!animation) return;
    active.delete(el);
    animation.cancel();
    el.style.zIndex = "";
  }

  function run(el, frames, options) {
    stop(el);
    var animation = el.animate(frames, options);
    active.set(el, animation);
    animation.onfinish = function () {
      if (active.get(el) !== animation) return;
      active.delete(el);
      el.style.zIndex = "";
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

  function shake(els) {
    if (!enabled()) return;
    els.forEach(function (el) {
      run(el, [0, -5, 5, -3, 2, 0].map(function (x) { return { transform: "translateX(" + x + "px)" }; }),
        { duration: 260, easing: "ease-out" });
    });
  }

  window.SnackPackCards = { enabled: enabled, measure: measure, fly: fly, deal: deal, shake: shake };
}());
