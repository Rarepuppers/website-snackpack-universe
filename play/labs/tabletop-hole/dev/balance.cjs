// The speed and power-up tables in BALANCE.md, worked out from the engine.
// node dev/balance.cjs --write    after changing any value in BALANCE
const fs = require("node:fs"), path = require("node:path");
const TH = require("../engine.js"), B = TH.BALANCE;
const file = path.join(__dirname,"BALANCE.md");
const worlds = {"Bakery Hills":TH.LEVELS,"Honey Harbour":TH.PAID_LEVELS.harbour,"Chilli Ridge":TH.PAID_LEVELS.ridge,"Bonus":[TH.EAT_IT_ALL]};
const row = cells => `| ${cells.join(" | ")} |`;
const table = (head,rows) => [row(head),row(head.map(() => "---")),...rows.map(row)].join("\n");
const own = r => B.speed + B.speedPerR * r;
const on = (r,length) => Math.max(own(r),length / B.crossTime);
const f = x => x.toFixed(2);

const sizes = [12,22,38], start = B.r0;
const starting = table(["Map","Android","iPhone and iPad","Time to cross, end to end"],
  [["Regular table (12 long)",12],["Large map (22 long)",22],["World finale and Eat It All (38 long)",38]]
    .map(([name,length]) => [name,f(on(start,length)),f(on(start,length)),`${(length / on(start,length)).toFixed(1)} s`]));
const growth = table(["Size-ups","Hole width","Regular table","Large map","World finale and Eat It All","Regular table with Chilli"],
  Array.from({length:B.tiers},(_,n) => {
    const r = TH.tierRadius(n);
    return [n,f(r*2),...sizes.map(length => f(on(r,length))),f(own(r)*B.chilliSpeed)];
  }));
const props = Object.entries(worlds).flatMap(([world,levels]) => levels.map(level => ({world,level,props:TH.createGame({level}).props})));
const where = type => Object.keys(worlds).map(world => {
  const n = props.filter(item => item.world === world && item.props.some(p => p.type === type)).length;
  return n ? `${world} ${n}` : "";
}).filter(Boolean).join(", ");
const maps = table(["Table","Places, width × length"],props.filter(({level}) => level.layers).map(({level}) =>
  [level.name,[level.table,...level.layers].map(p => `${p.playWidth || p.w} × ${p.h}`).join(" → ")]));
const powers = table(["Power-up","What it does","Amount","Lasts","Tables with one","Change it with"],[
  ["Chilli","Hole moves faster",`${B.chilliSpeed}× speed`,`${B.chilliTime} s`,where("chilli"),"`chilliSpeed`, `chilliTime`"],
  ["Whisk","Pulls food from further away",`${B.whiskReach}× pull distance`,`${B.powerTime} s`,where("pickup_whisk"),"`whiskReach`, `powerTime`"],
  ["Shrink Syrup","Swallows food that's too big",`Up to ${B.syrupFit}× the usual size`,`${B.powerTime} s`,where("pickup_syrup"),"`syrupFit`, `powerTime`"],
  ["Snack Frenzy","Pulls food harder and from further away",`${B.frenzyPull}× pull`,`${B.frenzyTime} s, plus ${B.frenzyExtend} s a bite, up to ${B.frenzyMax} s`,"All","`frenzyPull`, `frenzyTime`, `frenzyExtend`, `frenzyMax`"],
]);
const slows = table(["Hazard","What it does","Amount","Lasts","Change it with"],[
  ["Honey","Hole moves slower",`${B.honeySpeed}× speed`,"While in it, until the hole is big enough to clear it","`honeySpeed`"],
  ["Toy crab","Hole moves slower",`${B.crabSpeed}× speed`,`${B.crabTime} s a bump`,"`crabSpeed`, `crabTime`"],
  ["Toy truck","Knocks the hole back",`${B.truckBump} units`,"Instant","`truckBump`"],
]);

const doc = `# Speed and power-up balance

Made by \`dev/balance.cjs\`, so don't edit this file by hand. A test fails if it stops matching the game.

## How to change a value

1. Edit \`BALANCE\` near the top of \`engine.js\`.
2. Run \`node dev/balance.cjs --write\` to update these tables.
3. Run \`node --test dev/*.cjs\`. It checks that all 36 tables are still winnable and not too easy.

Speeds are in table units a second at full tilt or full drag. A regular table is 12 units long. Android and iPhone share one set of values, so changing one changes both.

## Starting hole: top speed

${starting}

The large-map and finale rows use a starting-size hole. In play, the hole has usually grown by then.

## Top speed as the hole grows

${growth}

- **Own speed** = \`speed\` (${B.speed}) + \`speedPerR\` (${B.speedPerR}) × hole radius. There's no acceleration.
- **Big-map boost:** crossing any map takes at most \`crossTime\` (${B.crossTime} s). It builds up over \`crossEase\` (${B.crossEase} s) after a zoom-out, and ends once the hole's own speed is higher.
- **Each size-up** makes the hole \`tierGrow\` (${B.tierGrow}×) wider.

## Power-ups

${powers}

- Only one of Chilli, Whisk and Shrink Syrup works at a time. Eating another replaces it.
- Chilli multiplies the big-map boost too.
- Frenzy starts after ${B.frenzyCount} good-sized bites in ${B.frenzyWindow} s, or when the Golden Croissant is eaten. Change it with \`frenzyCount\` and \`frenzyWindow\`.

## Slowdowns and knocks

${slows}

## Steering

These are the same on Android and iPhone. Tilt is in \`tilt.js\` (its curve is in \`app.js\`), and touch is in \`app.js\`.

| Setting | Tilt | Touch |
| --- | --- | --- |
| Full speed at | About 19° (\`range\`) | 48 px drag (\`R\`) |
| Dead zone | 12% | 8% |
| Response curve | 1.2 | 1.1 |
| Smoothing | 28% every 33 ms (\`response\`) | None |

## Tables that zoom out

The boost applies to places at least ${Math.ceil(own(start)*B.crossTime)} units long, until the hole outgrows it.

${maps}
`;
module.exports = { doc, file };
if (require.main === module) {
  if (process.argv.includes("--write")) fs.writeFileSync(file,doc);
  else process.stdout.write(doc);
}
