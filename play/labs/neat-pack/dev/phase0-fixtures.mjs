// Each row is [catalogue ID, x, z, quarter-turns, tipped, expected height].
// Rows are a known gravity-solvable placement sequence, in item order.
const boards = [
  ['First lunchbox', [3, 2, 1], 'Drag a snack from the tray. Let go when the dotted outline fits.', [
    ['sandwich',0,0], ['cheese',2,0], ['onigiri',0,1], ['apple',1,1], ['muffin',2,1],
  ]],
  ['Turn for the tray', [2, 3, 1], 'Select the banana, then tap Turn to fit it along the box.', [
    ['banana',0,0,1], ['yoghurt',1,0], ['cheese',1,1], ['onigiri',1,2],
  ]],
  ['Back for a bite', [3, 3, 1], 'Undo lets you try another spot. Tap a packed snack to lift it.', [
    ['wrap',0,0], ['grapes',0,1,1], ['carrots',1,1], ['cheese',1,2], ['muffin',2,2],
  ]],
  ['Market morning', [4, 3, 1], 'Give the maki tray a corner, then fill the spaces along its edges.', [
    ['sushi',0,0], ['sandwich',3,0,1], ['banana',0,2], ['cheese',3,2],
  ]],
  ['Butter bend', [3, 3, 1], 'The croissant has an elbow. Check every dotted cell before dropping it.', [
    ['croissant',0,0], ['sandwich',1,1], ['banana',0,2],
  ]],
  ['Two tidy layers', [3, 2, 2], 'Snacks settle onto the highest surface beneath them.', [
    ['cookiebox',0,0], ['sandwich',2,0,1], ['banana',0,0,0,false,1], ['wrap',0,1,0,false,1],
  ]],
  ['Stand it up', [1, 3, 2], 'Tip the sandwich onto its end. The juice stays upright.', [
    ['sandwich',0,0,0,true], ['juice',0,2],
  ], [[0,1,0],[0,1,1]]],
  ['Pretzel corner', [4, 3, 1], 'Use the empty spaces around the pretzel’s stem.', [
    ['pretzel',0,0], ['sandwich',3,0,1], ['onigiri',0,1], ['cheese',2,1],
    ['banana',0,2], ['muffin',3,2],
  ]],
  ['The full counter', [3, 3, 2], 'Leave a flat shelf for the maki tray. Lift the top snacks before the lower ones.', [
    ['cookiebox',0,0], ['yoghurt',2,0], ['sandwich',2,1,1], ['granola',0,2],
    ['sushi',0,0,0,false,1], ['wrap',0,2,0,false,1],
  ]],
  ['Last box for the road', [4, 3, 2], 'Pack around the tall juice carton and use both layers.', [
    ['sushi',0,0], ['juice',3,0], ['cheese',3,1], ['wrap',0,2], ['muffin',3,2],
    ['croissant',0,0,0,false,1], ['sandwich',1,1,0,false,1], ['cheese',3,1,0,false,1],
    ['granola',0,2,0,false,1], ['cheese',2,2,0,false,1], ['muffin',3,2,0,false,1],
  ]],
];

export const levels = boards.map(([title, size, line, layout, blocked = []], index) => ({
  id: `p0-${String(index + 1).padStart(2, '0')}`,
  title, line, container: { id: 'bento', size, blocked },
  items: layout.map(([prop]) => prop),
  solution: layout.map(([, x, z, rotation = 0, tipped = false, y = 0], id) =>
    ({ id, x, z, rotation, tipped, y })),
}));
