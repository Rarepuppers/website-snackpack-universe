// Passive objectives. No changes to the score, ball count or outcome.
// Single-launch goals retain the best completed or current shot. Contacts
// accumulate across launches. None of these counters persist between runs.
function target(id, title, text, unit, goal, count) {
  return {
    id, title, text, remaining: r => goal - count(r),
    pass: r => count(r) >= goal,
    progress: r => count(r) >= goal ? unit + ' ✓' : unit + ' ' + count(r) + '/' + goal,
    miss: r => id === 'cc-06' ? 'Finish with ' + goal.toLocaleString() + ' points including Snack Rush.'
      : unit + ' ' + count(r) + '/' + goal + '. ' + text,
  };
}

export const cards = [
  { id: 'bh-01', title: 'Steady hands', text: 'Clear First Batch without nudging, even in Snack Rush. Flips are fine.',
    noNudge: true, progress: r => r.log.nudges ? 'Nudged · retry' : 'No nudges',
    miss: () => 'A nudge was used. Flip without swiping up.', pass: r => r.log.nudges === 0 },
  { id: 'bh-10', title: 'Double whisk', text: 'Light two moving gold pegs in one shot and clear Twin Whisks.', progress: r => r.doubleWhisk ? '2/2 moving gold ✓' : (r.movingGoldId == null ? '0' : '1') + '/2 moving gold',
    miss: () => 'Hit two moving gold pegs on the same launch.', pass: r => r.doubleWhisk },
  { id: 'bh-12', title: 'Top of the oven', text: 'Finish Clockwork Oven in the ×5 basket.', progress: () => '×5 basket',
    miss: r => 'Landed in ×' + (r.rushValue || 1) + '. Aim for the ×5 basket.', pass: r => r.rushValue === 5 },
  target('hh-02', 'Honey dip', 'Enter honey 5 times and clear Honey Pots.', 'Dips', 5, r => r.contacts.honey),
  target('hh-06', 'Golden comb', 'Light 5 gold pegs in one shot and clear Comb Cells.', 'Best gold', 5, r => r.bestGold),
  target('hh-12', 'Ring for Captain', 'Ring the swinging bell and clear Tide Bell.', 'Bell', 1, r => r.contacts.bell),

  target('cr-04', 'Return ticket', 'Travel through a tunnel 3 times and clear Pepper Tunnel.', 'Trips', 3, r => r.contacts.warp),
  target('cr-06', 'Second breakfast', 'Catch 4 vent launches and clear Toaster Row.', 'Launches', 4, r => r.contacts.vent),
  target('cr-12', 'Market chase', 'Bump the moving cart 5 times and clear Rat King’s Cart.', 'Bumps', 5, r => r.contacts.cart),

  { id: 'cc-01', title: 'Sticky shortcut', text: 'Enter honey and take a tunnel, in either order. Clear Barrel Vault.',
    progress: r => 'Honey ' + (r.contacts.honey ? '✓' : '–') + ' · Tunnel ' + (r.contacts.warp ? '✓' : '–'),
    pass: r => r.contacts.honey > 0 && r.contacts.warp > 0,
    miss: r => !r.contacts.honey && !r.contacts.warp ? 'Enter honey and use a tunnel.'
      : r.contacts.honey ? 'Take a tunnel too.' : 'Dip into honey too.' },
  target('cc-03', 'Big cheese', 'Light 18 pegs in one shot and clear Cheese Wheels.', 'Best shot', 18, r => r.bestHits),
  target('cc-06', 'Baron’s bounty', 'Beat The Stale Baron with 11,000 points, including Snack Rush.', 'Score', 11000, r => r.score),
];

export function award(save, mode, run) {
  if (mode !== 'campaign' || run.outcome !== 'won' || !save.stages[run.stageId]?.stars) return null;
  const card = cards.find(c => c.id === run.stageId);
  if (!card || save.stamps?.[card.id] || !card.pass(run)) return null;
  save.stamps ??= {};
  save.stamps[card.id] = true;
  return card;
}

const lines = [
  ['saves','Mina Spring', 'mina1', 'Both paddles share three saves. The next ball brings them back.', r => r.savesLeft <= 0],
  ['tip','Mina Spring','mina0','Tap just before the ball reaches the tip of the paddle.', r => !r.log.saves],
  ['green','Mina Spring','mina1','Aim through a green peg to wake up your host’s power.', r => r.goldDone < r.goldTotal / 2],
  ['nudge','Mina Spring','mina0','Still have a nudge? Swipe up to rescue a low ball.', r => !r.log.nudges],
  ['assist','Mina Spring','mina2','Try Assist in Settings for a longer guide. Your stars still count.', () => true],
  ['combo','Mina Spring','mina0','Ten pegs in one shot earn a combo bonus.', () => true],
  ['record','Bix Bounce','bix2','I was saving that record for Thursday.', (r,prev) => prev.best && r.score > prev.best],
  ['shelf','Bix Bounce','bix1','I’m going to need a wider trophy shelf.', r => r.rushValue === 5],
  ['whisk','Bix Bounce','bix0','Two whisks, one shot. Who’s doing the washing up?', r => r.doubleWhisk],
  ['boss','Bix Bounce','bix1','That boss owes me a biscuit.', r => r.stageId.endsWith('-12')],
  ['ink','Bix Bounce','bix0','Hold still, score. The ink is wet.', () => true],
  ['book','Bix Bounce','bix2','Another page for the record book!', () => true],
];

// Use the final run, including Snack Rush, rather than the saved personal best.
function retryTip(task, run) {
  const left = task.remaining?.(run);
  const more = (noun, plural = noun + 's') => left.toLocaleString() + ' more ' + (left === 1 ? noun : plural);
  switch (task.id) {
    case 'bh-01': return 'Tap to flip. Keep your thumb still through Snack Rush.';
    case 'bh-10': return run.movingGoldId == null ? 'Aim ahead of the first moving gold.' : 'Wait for both golds to line up before launching.';
    case 'bh-12': return 'Save a nudge for the centre basket.';
    case 'hh-02': return more('dip') + ' needed. Send the ball back through honey.';
    case 'hh-06': return more('gold peg') + ' needed in one shot. Aim along a row.';
    case 'hh-12': return 'Lead the bell. Aim where it will swing next.';
    case 'cr-04': return more('trip') + ' needed. Try the other tunnel entrance.';
    case 'cr-06': return more('launch', 'launches') + ' needed. Drop back onto a vent.';
    case 'cr-12': return more('bump') + ' needed. Aim ahead of the cart.';
    case 'cc-01': return run.contacts.honey ? 'Try the tunnel before the honey.' :
      run.contacts.warp ? 'Try the honey before the tunnel.' : 'Take the tunnel first, then aim for honey.';
    case 'cc-03': return more('peg') + ' needed in one shot. Flip back into a cluster.';
    case 'cc-06': return more('point') + ' needed. Save a nudge for ×5.';
  }
}

// Count completed boards, including those on which nobody speaks.
export function reaction(save, mode, run, previous, task) {
  if (mode !== 'campaign' || save.settings.tips === false) return null;
  const sequence = save.results = (save.results || 0) + 1;
  const seen = save.tipsSeen ??= {};
  const win = run.outcome === 'won';
  if (win && task && !task.pass(run)) {
    const text = retryTip(task, run);
    if (text) return {name:'Bix Bounce', art:'bix0', text, retry:true};
  }
  const line = lines.find(([key,who,,,when]) =>
    win === (who === 'Bix Bounce') && (!seen[key] || sequence - seen[key] > 3)
    && !(key === 'assist' && save.settings.assist)
    && !(key === 'nudge' && task?.noNudge) && when(run,previous));
  if (!line) return null;
  const [key,name,art,text] = line;
  seen[key] = sequence;
  return {name,art,text};
}
