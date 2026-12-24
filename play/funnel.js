// Compatibility for game-specific copy, achievements and old campaign links.
(function () {
  "use strict";
  var DEFAULT_PLAY_URL = "https://www.snackpackuniverse.com/go/arcade/funnel-modal/braingames/";
  function playUrl() { return window.SP_PLAY_URL || DEFAULT_PLAY_URL; }
  // Apps that are also on the App Store. Their /go/ pages send iPhone and iPad
  // visitors to Apple (scripts/build-go-links.mjs), so on those devices the
  // prompt names the App Store instead of promising an Android app.
  var IOS_APPS = /\/go\/[^/]+\/[^/]+\/(braingames2?|abcalphabet|snackhaul|sentencesspelling)\/$/;
  // iPadOS reports a Mac user agent; touch points tell the two apart.
  var APPLE_DEVICE = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  function onAppStore() { return APPLE_DEVICE && IOS_APPS.test(playUrl()); }
  function onStore() { return onAppStore() ? "on the App Store" : "on Android"; }
  window.SnackPack = window.SnackPack || {};
  window.SnackPack.onStore = onStore;
  window.SnackPack.celebrate = window.SnackPack.celebrate || function () {};

  // Anonymous game start and win counts. See game-events.js and /privacy/arcade/.
  var events = document.createElement("script");
  events.src = "/play/game-events.js";
  events.async = false;
  document.head.appendChild(events);

  // Optional profiles: does nothing unless the player has signed in. See account.js.
  var account = document.createElement("script");
  account.src = "/play/account.js";
  account.async = false;
  document.head.appendChild(account);
})();
