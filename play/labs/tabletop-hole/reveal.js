// Presentation time only. The game clock stays at the bite that opened the area.
export function createReveal() {
  const seen = new Set();
  let elapsed = 0, duration = 0;
  return {
    get active() { return elapsed < duration; },
    get progress() { return this.active ? elapsed / duration : 1; },
    get open() {
      const t = Math.max(0, Math.min(1, (this.progress * 2.8 - .30) / 1.50));
      return t * t * (3 - 2 * t);
    },
    begin(key, reduced) {
      elapsed = 0;
      duration = reduced ? 0 : seen.has(key) ? 1 : 2.8;
      seen.add(key);
    },
    advance(dt, reduced) {
      if (reduced) this.skip();
      else elapsed = Math.min(duration, elapsed + dt);
    },
    skip() { elapsed = duration; }
  };
}
