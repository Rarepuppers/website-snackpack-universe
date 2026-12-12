// Use each game's existing controls so settings, daily deals and saves stay consistent.
(function () {
  "use strict";
  var panel = document.getElementById("after-game");
  var replay = panel.querySelector("[data-replay]");
  var invite = panel.querySelector("[data-invite]");
  if (invite) {
    var online = document.getElementById("t-open-online");
    invite.hidden = !online;
    if (online) invite.onclick = function () { online.click(); };
  }
  replay.onclick = function () {
    var button = document.getElementById(replay.dataset.replay);
    button.click();
    var stage = panel.closest(".game-stage");
    if (stage && panel.hidden) {
      stage.tabIndex = -1;
      stage.focus({preventScroll:true});
      stage.scrollIntoView({block:"nearest"});
    }
  };
})();
