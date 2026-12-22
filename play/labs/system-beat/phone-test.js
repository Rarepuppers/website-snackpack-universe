/* Gate G0 bookkeeping: what the phone test still needs, per audio route. Pure, no DOM. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SBPhoneTest = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const ROUTES = { speaker: 'Speaker', wired: 'Wired', bluetooth: 'Bluetooth' };
  const NEED = { cals: 3, story: 3, hunter: 1, overdrive: 1 };
  const TOLERANCE = 15; // ms from the route's median

  function median(v) {
    const s = [...v].sort((a, b) => a - b), m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  function route(name, cals, runs) {
    const offsets = cals.filter(c => c.route === name).map(c => c.offsetMs).slice(-NEED.cals);
    const played = runs.filter(r => r.route === name && !r.bot && r.mode !== 'practice');
    const mid = offsets.length ? median(offsets) : null;
    const worst = offsets.length ? Math.max(...offsets.map(o => Math.abs(o - mid))) : null;
    const have = {
      cals: offsets.length,
      story: played.filter(r => r.mode === 'story' && r.rate === 1).length,
      hunter: played.filter(r => r.mode === 'hunter' && r.rate === 1).length,
      overdrive: played.filter(r => r.rate !== 1).length,
    };
    const steady = offsets.length >= NEED.cals ? worst <= TOLERANCE : null;
    return { name, have, medianMs: mid, worstMs: worst, steady, done: steady === true && Object.keys(NEED).every(k => have[k] >= NEED[k]) };
  }
  // The gate asks for one ordinary route (speaker or wired) and Bluetooth.
  function summary(cals, runs) {
    const routes = Object.keys(ROUTES).map(n => route(n, cals, runs));
    const by = Object.fromEntries(routes.map(r => [r.name, r]));
    return { routes, done: (by.speaker.done || by.wired.done) && by.bluetooth.done };
  }
  return { ROUTES, NEED, TOLERANCE, summary };
});
