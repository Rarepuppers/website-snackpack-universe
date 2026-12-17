// Honey Harbour, the free first region: 12 levels.
// Map: 0-3 land height, ~ water, # rock, T/t tree (low/high), H/h house (low/high).
// Directions: 0 north, 1 east, 2 south, 3 west. `start.dir` is the way the train
// leaves; `dock.from` is the edge it must arrive through. `par` comes from
// dev/levels.cjs --write (fewest pieces that deliver every crate).
(function (root) {
  'use strict';
  var LEVELS = [
    {
      id: 'hh-1', name: 'First Line', host: 'Captain Comb',
      order: 'Two baskets of apples for the quay, please!',
      tip: 'Drag a track piece onto the gap. Then pull the lever.',
      map: [
        '~~~~~~',
        '~T00T~',
        '~0000~',
        '~0000~',
        '~T00T~',
        '~~~~~~'],
      start: { x: 1, y: 2, dir: 1 }, dock: { x: 4, y: 2, from: 3 },
      tray: { S: 2 }, cargo: 'apple', wagons: 2, per: 2, par: 2
    },
    {
      id: 'hh-2', name: 'Round the Rock', host: 'Captain Comb',
      order: 'The fish market is just past the big rock.',
      tip: 'Curves turn the train. Tap a piece to turn it.',
      map: [
        '~~~~~~',
        '~0000~',
        '~0#00~',
        '~0#00~',
        '~0000~',
        '~~~~~~'],
      start: { x: 1, y: 1, dir: 2 }, dock: { x: 3, y: 2, from: 2 },
      tray: { S: 4, C: 2 }, cargo: 'apple', wagons: 2, per: 2, par: 6
    },
    {
      id: 'hh-3', name: 'Plank Bridge', host: 'Captain Comb',
      order: 'Over the creek to the boardwalk shops!',
      tip: 'Bridges are the only pieces that go on water.',
      map: [
        '~~~~~~~',
        '~00~00~',
        '~0T~00~',
        '~00~00~',
        '~~~~~~~'],
      start: { x: 1, y: 1, dir: 2 }, dock: { x: 5, y: 2, from: 3 },
      tray: { S: 2, C: 3, B: 1 }, cargo: 'apple', wagons: 2, per: 2, par: 6
    },
    {
      id: 'hh-4', name: 'Up to the Boardwalk', host: 'Captain Comb',
      order: 'Climb up to the boardwalk café.',
      tip: 'A ramp sits on the low ground and climbs one step.',
      map: [
        '~~~~~~',
        '~1111~',
        '~1h11~',
        '~0000~',
        '~0000~',
        '~~~~~~'],
      start: { x: 1, y: 4, dir: 1 }, dock: { x: 3, y: 1, from: 2 },
      tray: { S: 2, C: 1, R: 1 }, cargo: 'apple', wagons: 2, per: 2, par: 4
    },
    {
      id: 'hh-5', name: 'Apple Stop', host: 'Farmer Dot',
      order: 'Pick up apples at the orchard on your way.',
      tip: 'The wagons fill up when the train passes the crate stack.',
      map: [
        '~~~~~~~',
        '~T000T~',
        '~00000~',
        '~T0T00~',
        '~00000~',
        '~~~~~~~'],
      start: { x: 1, y: 4, dir: 1 }, dock: { x: 5, y: 4, from: 3 },
      pickups: [{ x: 3, y: 1 }],
      tray: { S: 5, C: 4 }, cargo: 'apple', wagons: 2, per: 2, need: 4, par: 9
    },
    {
      id: 'hh-6', name: 'Steady Now', host: 'Captain Comb',
      order: "Fresh fish crates. Gently round the corner!",
      tip: "Downhill makes the train fast. Give it a straight before a bend.",
      map: [
        '~~~~~~~',
        '~T#T11~',
        '~00011~',
        '~00011~',
        '~00#00~',
        '~~~~~~~'],
      start: {x: 4, y: 1, dir: 2}, dock: {x: 1, y: 3, from: 1},
      tray: { S: 2, C: 3, R: 1 }, cargo: 'fish', wagons: 2, per: 2, par: 6
    },
    {
      id: 'hh-7', name: 'Two Ways Round', host: 'Captain Comb',
      order: "The beach lane or the market lane?",
      tip: "Count your pieces before you build.",
      map: [
        '~~~~~~~',
        '~00011~',
        '~#0011~',
        '~T##00~',
        '~00000~',
        '~~~~~~~'],
      start: {x: 2, y: 1, dir: 2}, dock: {x: 5, y: 4, from: 0},
      tray: { S: 1, C: 5, R: 2 }, cargo: 'fish', wagons: 2, per: 2, par: 7
    },
    {
      id: 'hh-8', name: 'Beehive Hill', host: 'Pip Pollen',
      order: "Honey jars from the hives. One step down at a time!",
      tip: "Honey jars crack if the train drops two steps in a row.",
      map: [
        '~~~~~~~',
        '~00222~',
        '~#0222~',
        '~11000~',
        '~11000~',
        '~~~~~~~'],
      start: {x: 1, y: 1, dir: 1}, dock: {x: 5, y: 4, from: 3},
      tray: { S: 2, C: 5, R: 2 }, cargo: 'honey', wagons: 2, per: 2, par: 8
    },
    {
      id: 'hh-9', name: 'Bridge and Climb', host: 'Captain Comb',
      order: "Apples over the inlet and up to the lookout.",
      tip: "",
      map: [
        '~~~~~~~',
        '~0~0T0~',
        '~0~01#~',
        '~0~011~',
        '~T~011~',
        '~~~~~~~'],
      start: {x: 3, y: 1, dir: 2}, dock: {x: 5, y: 4, from: 0},
      tray: { S: 1, C: 4, R: 1, B: 2 }, cargo: 'apple', wagons: 2, per: 2, par: 8
    },
    {
      id: 'hh-10', name: 'Lighthouse Lane', host: 'Captain Comb',
      order: "Fish for the lighthouse keeper, the long way round.",
      tip: "",
      map: [
        '~~~~~~~',
        '~11100~',
        '~#11T#~',
        '~00000~',
        '~#0000~',
        '~0T0#0~',
        '~~~~~~~'],
      start: {x: 5, y: 5, dir: 0}, dock: {x: 5, y: 1, from: 3},
      tray: { S: 5, C: 3, R: 2 }, cargo: 'fish', wagons: 2, per: 2, par: 9
    },
    {
      id: 'hh-11', name: 'Market Rush', host: 'Farmer Dot',
      order: "Collect crates at the fish market, then on to the quay.",
      tip: "",
      map: [
        '~~~~~~~',
        '~#T0T0~',
        '~00000~',
        '~11000~',
        '~11000~',
        '~~~~~~~'],
      start: {x: 1, y: 4, dir: 1}, dock: {x: 5, y: 1, from: 2},
      pickups: [{x: 3, y: 3}],
      tray: { S: 3, C: 5, R: 1 }, cargo: 'fish', wagons: 2, per: 2, need: 2, par: 8
    },
    {
      id: 'hh-12', name: 'Grand Delivery', host: 'Captain Comb',
      order: "Honey for the whole harbour. Mind the creek!",
      tip: "",
      map: [
        '~~~~~~~~',
        '~110T~0~',
        '~1100~0~',
        '~1122~0~',
        '~#022#0~',
        '~0022~0~',
        '~~~~~~~~'],
      start: {x: 2, y: 5, dir: 0}, dock: {x: 6, y: 5, from: 0},
      tray: { S: 4, C: 5, R: 2, B: 1 }, cargo: 'honey', wagons: 2, per: 2, par: 11
    }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS;
  else root.TT_LEVELS = LEVELS;
})(this);
