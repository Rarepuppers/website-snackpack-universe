// Plays the Christmas table with bots: node dev/christmas.sim.cjs [runs]
const TH = require("../engine.js"), runs = Number(process.argv[2]) || 12;
const med = list => list.sort((a,b) => a-b)[Math.floor(list.length/2)];
for (const style of ["careful","expert","lazy"]) {
  const out = [];
  for (let run=1; run<=runs; run++) {
    const g = TH.createGame({level:TH.CHRISTMAS}), rand = TH.rng(run*7919+style.length), mem = {};
    let fitAt = null, bonks = 0, trainEaten = false;
    while (g.status === "playing") {
      g.step(TH.botInput(g,style,rand,mem));
      for (const e of g.drain()) { if (e.type === "toy_bonk") bonks++; if (e.type === "swallow" && e.prop === "toy_train") trainEaten = true; }
      if (fitAt == null && g.stage && g.hole.r >= TH.PROPS.xmas_tree.minRadius) fitAt = g.time;
    }
    out.push({won:g.targetAt != null,stage:g.stageAt ?? 999,fit:fitAt ?? 999,at:g.targetAt ?? 999,tier:g.hole.tier,mass:g.mass,bonks,trainEaten});
  }
  const m = key => med(out.map(o => o[key])).toFixed(1);
  console.log(style.padEnd(8),`won ${out.filter(o => o.won).length}/${runs}  reveal ${m("stage")}  tree fits ${m("fit")}  won at ${m("at")}  tier ${m("tier")}  mass ${m("mass")}  bonks ${m("bonks")}  ate train ${out.filter(o => o.trainEaten).length}`);
}
const g = TH.createGame({level:TH.CHRISTMAS}); console.log(g.props.length,"props, edible",g.edibleMass.toFixed(1));
