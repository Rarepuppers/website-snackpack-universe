// Passive objectives. No changes to the score, ball count or outcome.
export const cards = [
  { id: 'bh-01', title: 'Steady hands', text: 'Clear First Batch without nudging, even in Snack Rush. Flips are fine.',
    noNudge: true, progress: r => r.log.nudges ? 'Nudged · retry for stamp' : 'No nudges',
    miss: () => 'A nudge was used. Flip without swiping up.', pass: r => r.log.nudges === 0 },
  { id: 'bh-10', title: 'Double whisk', text: 'Light two moving gold pegs in one shot and clear Twin Whisks.', progress: r => r.doubleWhisk ? '2/2 moving gold ✓' : (r.movingGoldId == null ? '0' : '1') + '/2 moving gold',
    miss: () => 'Hit two moving gold pegs on the same launch.', pass: r => r.doubleWhisk },
  { id: 'bh-12', title: 'Top of the oven', text: 'Finish Clockwork Oven in the ×5 basket.', progress: () => '×5 basket',
    miss: r => 'Landed in ×' + (r.rushValue || 1) + '. Aim for the ×5 basket.', pass: r => r.rushValue === 5 },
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

// Count completed boards, including those on which nobody speaks.
export function reaction(save, mode, run, previous) {
  if (mode !== 'campaign' || save.settings.tips === false) return null;
  const sequence = save.results = (save.results || 0) + 1;
  const seen = save.tipsSeen ??= {};
  const win = run.outcome === 'won';
  const line = lines.find(([key,who,,,when]) =>
    win === (who === 'Bix Bounce') && (!seen[key] || sequence - seen[key] > 3)
    && !(key === 'assist' && save.settings.assist) && when(run,previous));
  if (!line) return null;
  const [key,name,art,text] = line;
  seen[key] = sequence;
  return {name,art,text};
}
