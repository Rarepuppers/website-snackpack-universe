const SAMPLE_LIMIT = 2048;

export function createDiagnostics() {
  const frame = new Float32Array(SAMPLE_LIMIT);
  const simulation = new Float32Array(SAMPLE_LIMIT);
  const render = new Float32Array(SAMPLE_LIMIT);
  let cursor = 0, size = 0, peaks = {}, run = null;

  function times(samples) {
    if (!size) return null;
    const sorted = samples.slice(0, size).sort();
    const percentile = (p) => Number(sorted[Math.ceil(size * p) - 1].toFixed(1));
    return { medianMs: percentile(0.5), p95Ms: percentile(0.95) };
  }

  return {
    begin(details) {
      run = details;
      cursor = size = 0;
      peaks = { drawCalls: 0, crumbs: 0, triangles: 0 };
    },
    add(frameMs, simulationMs, renderMs, draw, crumbs) {
      if (!run || frameMs <= 0) return;
      frame[cursor] = frameMs;
      simulation[cursor] = simulationMs;
      render[cursor] = renderMs;
      cursor = (cursor + 1) % SAMPLE_LIMIT;
      size = Math.min(size + 1, SAMPLE_LIMIT);
      peaks.drawCalls = Math.max(peaks.drawCalls, draw.calls);
      peaks.triangles = Math.max(peaks.triangles, draw.triangles);
      peaks.crumbs = Math.max(peaks.crumbs, crumbs);
    },
    summary() {
      return { run, frames: size, frame: times(frame), simulation: times(simulation), render: times(render),
        framesOver50Ms: frame.subarray(0, size).reduce((n, ms) => n + (ms > 50 ? 1 : 0), 0), peaks };
    }
  };
}
