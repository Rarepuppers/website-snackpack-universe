/* card-faces.js: full card faces for cards wide enough to read them.
 * Corner ranks and suits, counted pips, and framed courts. Styles are in
 * big-table.css and scale from the --cw of an ancestor with .card-rich. */
(function () {
  "use strict";

  var L = 37, C = 50, R = 63; // pip columns, as a share of the card's width
  var PIPS = {
    1: [[C,50]], 2: [[C,17],[C,83]], 3: [[C,17],[C,50],[C,83]],
    4: [[L,17],[R,17],[L,83],[R,83]], 5: [[L,17],[R,17],[C,50],[L,83],[R,83]],
    6: [[L,17],[R,17],[L,50],[R,50],[L,83],[R,83]],
    7: [[L,17],[R,17],[C,33],[L,50],[R,50],[L,83],[R,83]],
    8: [[L,17],[R,17],[C,33],[L,50],[R,50],[C,67],[L,83],[R,83]],
    9: [[L,17],[R,17],[L,39],[R,39],[C,50],[L,61],[R,61],[L,83],[R,83]],
    10: [[L,17],[R,17],[C,28],[L,39],[R,39],[L,61],[R,61],[C,72],[L,83],[R,83]]
  };
  var CROWNS = {
    11: '<path d="M14 62C10 34 28 14 56 18c18 3 28 16 30 32L62 46l-4 16Z"/><path d="M60 24C66 6 84 0 96 6 92 22 80 32 64 34Z" fill="#c4473a"/><path d="M8 60h62v11H8Z"/>',
    12: '<path d="M10 62 6 34l18 12 10-26 16 24 16-24 10 26 18-12-4 28Z"/><circle cx="50" cy="16" r="8" fill="#c4473a"/><path d="M10 61h80v10H10Z"/>',
    13: '<path d="M12 60C0 36 22 22 46 34V22H36v-9h10V3h9v10h10v9H55v12c24-12 46 2 34 26Z"/><path d="M10 59h80v12H10Z" fill="#c4473a"/>'
  };
  var RANKS = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

  // rank 1 to 13; suit "spade", "heart", "diamond" or "club".
  function html(rank, suit) {
    var name = RANKS[rank], cls = "card-suit-icon card-suit-icon--" + suit;
    var icon = '<span class="' + cls + '" aria-hidden="true"></span>', body;
    if (rank > 10) {
      var half = '<span><svg viewBox="0 0 100 74">' + CROWNS[rank] + "</svg>" + icon + "</span>";
      body = '<span class="cf-court" data-court="' + rank + "-" + suit + '" aria-hidden="true">' + half + half + "</span>";
    } else {
      body = PIPS[rank].map(function (at) {
        return '<span aria-hidden="true" class="' + cls + " cf-pip" + (rank === 1 ? " ace" : "") + (at[1] > 50 ? " turn" : "") +
          '" style="left:' + at[0] + "%;top:" + at[1] + '%"></span>';
      }).join("");
    }
    return '<span class="cf"><span class="r cf-r">' + name + '</span><span class="cf-s">' + icon + "</span>" +
      '<span class="cf-end" aria-hidden="true"><span class="cf-r" data-r="' + name + '"></span><span class="cf-s">' + icon + "</span></span>" +
      body + "</span>";
  }

  // The place for a character on a small picture card. It stays hidden unless
  // "SnackPack characters" is on: see card-friends.css.
  function friend(rank, suit) {
    return rank > 10 && rank < 14 ? '<span class="cf-friend" data-court="' + rank + "-" + suit + '" aria-hidden="true" hidden></span>' : "";
  }

  // Below this width a rank and one large suit read better than counted pips.
  // "Large numbers" in Table settings asks for that simpler card at any width.
  window.SnackPackFaces = { html: html, friend: friend, get minWidth() { return document.documentElement.dataset.numbers ? Infinity : 74; } };
}());
