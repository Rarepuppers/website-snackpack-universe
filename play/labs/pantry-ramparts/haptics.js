const cueDuration={build:10,gate:12,hero:14,wave:17,leak:19};

export function createHaptics(settings, pulse=cue=>navigator.vibrate?.(cueDuration[cue])) {
  let last=-Infinity;
  function play(cue) {
    const now=performance.now();
    if (!settings.Haptics || now-last<180) return;
    last=now;
    pulse(cue);
  }
  return {
    play,
    events(events) {
      if (events.some(event=>event.name==='keep-leak')) play('leak');
      else if (events.some(event=>event.name==='wave-call' && event.x===undefined)) play('wave');
      else if (events.some(event=>event.name==='gate-thunk')) play('gate');
      else if (events.some(event=>event.name==='tower-place')) play('build');
    },
    reset() {last=-Infinity},
  };
}
