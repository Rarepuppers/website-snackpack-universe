// Tuning panel for steering and impact (?feel=1). Two sets of values, A and B,
// can be swapped mid-run. Values marked * take effect on Restart.
export function mountFeel({ TS, look, tilt, feel, precisionTrial, refit, restart }) {
  const hero = (key) => ({
    get: () => TS.CHARACTERS.corgi[key],
    set: (v) => { TS.CHARACTERS.corgi[key] = v; TS.CLASSIC_HERO[key] = v; }
  });
  const field = (object, key, fallback) => ({ get: () => object[key] ?? fallback, set: (v) => { object[key] = v; } });
  const values = [
    ["dead", "Tilt dead zone °", 1.5, 4, 0.1, field(tilt, "dead", 2.4)],
    ["fullAngle", "Full-speed angle °", 14, 30, 1, field(tilt, "fullAngle")],
    ["centre", "Small-tilt response", 0.15, 0.5, 0.01, field(tilt, "centre", 0.26)],
    ["smoothing", "Tilt smoothing ms", 10, 80, 1, field(tilt, "smoothing")],
    ["accel", "Corgi acceleration *", 15, 45, 1, hero("accel")],
    ["brake", "Survivors neutral brake", 2.5, 4.5, 0.25, field(feel, "brake")],
    ["grip", "Corgi grip *", 0.8, 3, 0.1, hero("grip")],
    ["spawnTime", "Crumb warning s *", 0.4, 1.2, 0.05, field(TS.BALANCE, "spawnTime")],
    ["pause", "Impact pause", 0, 2, 0.1, field(feel, "pause")],
    ["shake", "Screen shake", 0, 2, 0.1, field(look, "shake")],
    ["camera", "Camera angle °", 0, 35, 1, field(look, "camera")],
    ["hero", "Hero size", 1, 3, 0.05, field(look, "hero")],
    ["tray", "Tray size", 1, 2, 0.05, field(look, "tray")],
    ["boss", "Boss size", 1, 1.8, 0.05, field(look, "boss")]
  ];
  // Preserve null overrides so swapping brakes never silently selects Standard.
  if (precisionTrial) values.splice(values.findIndex(([id]) => id === "brake"), 1);
  const read = () => Object.fromEntries(values.map(([id, , , , , v]) =>
    [id, id === "dead" || id === "centre" ? tilt[id] : v.get()]));
  const write = (set) => { for (const [id, , , , , v] of values) v.set(set[id]); refit(); paint(); };
  const sets = { A: read(), B: read() };
  if (!precisionTrial) sets.B.brake = feel.brake === 3 ? 3.75 : 3;
  let active = "A";

  const panel = document.createElement("details");
  panel.style.cssText = "position:fixed;left:8px;bottom:calc(8px + var(--safe-bottom, 0px));z-index:20;width:min(270px,70vw);max-height:60vh;overflow:auto;font:600 12px/1.4 ui-monospace,monospace;background:#fffd;color:#2a1a12;border-radius:10px;padding:6px 10px;touch-action:pan-y";
  panel.innerHTML = `<summary style="padding:4px 0">Feel <b data-set></b></summary>${values.map(([id, label, min, max, step]) =>
    `<label style="display:block;margin:5px 0">${label} <output data-out="${id}"></output><input data-in="${id}" type="range" min="${min}" max="${max}" step="${step}" style="width:100%"></label>`).join("")}
    <p style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">${["Swap A/B", "Restart", "Copy"].map((t) => `<button type="button" data-do="${t}" style="padding:8px;font:inherit">${t}</button>`).join("")}</p>
    <textarea data-copy rows="4" readonly hidden style="width:100%"></textarea>`;
  document.body.appendChild(panel);
  const q = (s) => panel.querySelector(s);
  function paint() {
    feel.precision = precisionTrial && active === "B";
    q("[data-set]").textContent = precisionTrial ? (feel.precision ? "B · Light tilt brake" : "A · Baseline") : active;
    for (const [id, , , , , v] of values) { q(`[data-in="${id}"]`).value = v.get(); q(`[data-out="${id}"]`).textContent = Number(v.get()).toFixed(2); }
  }
  for (const [id, , , , , v] of values) q(`[data-in="${id}"]`).oninput = (e) => {
    v.set(Number(e.target.value)); sets[active] = read(); if (id === "camera") refit(); paint();
  };
  q('[data-do="Swap A/B"]').onclick = () => { sets[active] = read(); active = active === "A" ? "B" : "A"; write(sets[active]); };
  q('[data-do="Restart"]').onclick = () => { panel.open = false; restart(); };
  q('[data-do="Copy"]').onclick = async () => {
    sets[active] = read();
    const box = q("[data-copy]");
    box.hidden = false; box.value = JSON.stringify(sets, null, 1);
    try { await navigator.clipboard.writeText(box.value); } catch { box.select(); }
  };
  paint();
}
