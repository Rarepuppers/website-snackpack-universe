// Local paired playtests. Send stdout to JSONL, one row per seed and variant.
import { createRequire } from "node:module";
const TS = createRequire(import.meta.url)("../engine.js");
const variants = {
  baseline: {}, book: { recipes: true }, partner: { recipes: true, partnerOffer: true },
  tie: { recipes: true, partnerOffer: true, autoPair: true },
  short: { glaze: true, shortGlaze: true }, long: { glaze: true },
  together: { recipes: true, glaze: true, shortGlaze: true }
};
const firstSeed = Number(process.env.FIRST_SEED || 1);
for (const table of TS.TABLE_IDS) for (const control of ["drag", "tilt"]) {
  for (const picks of ["manual", "auto"]) for (let seed = firstSeed; seed < firstSeed + 8; seed++) {
    const target = TS.RECIPES[seed % 2];
    for (const [variant, opts] of Object.entries(variants)) {
      if (process.argv.length > 2 && !process.argv.slice(2).includes(variant)) continue;
      const g = TS.createGame({ mode: "survivors", seed, table, ...opts });
      const counts = {}, ready = {}, first = performance.now();
      const inc = key => counts[key] = (counts[key] || 0) + 1;
      let input, expired = -100, x = 0, y = 0;
      // Hold each decision for six ticks, smooth the simulated phone over 100 ms.
      while (g.time < 900 && ["playing", "cards"].includes(g.status)) {
        if (g.status === "cards") {
          for (const id of g.offer) inc("offer-" + id);
          const card = picks === "manual" && [!g.cards[target.helper] && target.helper, target.tray].find(id => g.offer.includes(id));
          const id = card || TS.botPick(g);
          inc("pick-" + id);
          g.pick(id, true);
          for (const r of TS.RECIPES) if (TS.recipeReady(r, g.cards)) ready[r.id] ??= g.time;
        }
        if (g.frame % 6 === 0) input = TS.botInput(g, 1);
        if (g.glazeFrames === 1) expired = g.frame + 1;
        x += ((input.tx - g.player.x) / 2.2 - x) * 0.154;
        y += ((input.ty - g.player.y) / 2.2 - y) * 0.154;
        g.step(control === "drag" ? input : { kind: "tilt", x, y, tap: input.tap });
        for (const e of g.events) {
          if (e.type === "recipe") inc(e.id);
          if (e.type === "tray-spawn" || e.type === "tray") inc(e.type + "-" + e.kind);
          if (e.type === "hit" && g.frame - expired < 60) inc("expiryHit");
        }
      }
      console.log(JSON.stringify({ table, control, picks, seed, variant, ready, counts, hits: g.hits, score: g.score,
        seconds: g.time, cleared: g.cleared, cards: g.cards, msPerStep: (performance.now() - first) / g.frame }));
    }
  }
}
