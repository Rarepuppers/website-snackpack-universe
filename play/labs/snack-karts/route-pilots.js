// Fractions are measured along the existing racing line. Optional lanes
// stay inside one checkpoint sector and use that line's lap progress.
export const ROUTE_PILOTS = {
  'checkered-meadow': {
    apron: { start:.236, end:.359, side:1, extra:5.5 },
    lane: { start:.718, end:.872, side:-1, offset:5.35, width:3.65, boost:.781, duration:1.6 },
    straight: {
      replace:0, pickups:.082, spacing:2.7, offsets:[0,0,0,0],
      oil:{ fraction:.143, offset:1.65, width:2.05, length:4.8 },
      boost:{ fraction:.163, offset:-1.65 },
    },
    scenery: [
      [.10,1,'spectators'], [.28,1,'trees'], [.42,-1,'shrubs'], [.74,1,'trees'], [.89,-1,'rocks'],
    ],
  },
  'lunchbox-loop': {
    apron: { start:.123, end:.263, side:1, extra:4.0 },
    lane: { start:.626, end:.771, side:-1, offset:6.2, width:3.65, pickup:.695 },
    straight: { replace:0, pickups:.075, spacing:2.65, offsets:[1.8,1.8,1.8] },
    scenery: [[.108,1,'pit'], [.32,1,'shrubs'], [.53,-1,'rocks'], [.89,1,'pit']],
  },
};
