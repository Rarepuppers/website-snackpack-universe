import { test, expect } from "@playwright/test";

test.use({ serviceWorkers: "block" });

// Expose only in the intercepted test document. Exercise the shipped engines.
async function engine(page, slug, marker, names) {
  await page.route("**/play/" + slug + "/", async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace(marker, "window.rules = {" + names + "};\n" + marker);
    await route.fulfill({ response, body });
  });
  await page.goto("/play/" + slug + "/");
}

test("Backgammon forces entry, maximum dice use and the higher die", { tag: "@game-backgammon" }, async ({page}) => {
  await engine(page, "backgammon", "function validSave(", "initialPosition, legalMoves, applyMove, chooseTurnMoves");
  const results = await page.evaluate(() => {
    const {initialPosition, legalMoves, applyMove, chooseTurnMoves} = window.rules;
    const p = initialPosition();
    p.points.fill(0);
    p.dice = [1,2];
    p.barW = 1;
    p.points[21] = -2;
    p.offW = 14;
    p.offB = 13;
    const entry = legalMoves(p).map(m => [m.from,m.die]);
    p.points[21] = 0;
    p.points[22] = -2;
    const forced = legalMoves(p).map(m => m.die);
    for (const level of ["beginner","casual","intermediate","hard"]) {
      for (let a=1;a<=6;a++) for (let b=a;b<=6;b++) {
        let state = initialPosition();
        state.dice = a === b ? [a,a,a,a] : [a,b];
        for (const move of chooseTurnMoves(state,level)) {
          if (!legalMoves(state).some(m => m.from===move.from && m.die===move.die)) throw Error(level);
          state = applyMove(state,move);
        }
        if (legalMoves(state).length) throw Error("unused die");
      }
    }
    return [entry,forced];
  });
  expect(results).toEqual([[["bar",2]],[1]]);
});

test("Rummy keeps top-only discards and finishes the same seeded hands at both levels", { tag: "@game-rummy-500" }, async ({page}) => {
  await engine(page, "rummy-500", "function validSave(", "makeRng, webInitialState, cpuPlayTurn, drawFromDiscard, discardAndEndTurn, cardId, seed: f => rummyRandom=f");
  const rounds = process.env.SP_ROUTINE_CHECKS === 'true' ? 6 : 100;
  const scores = await page.evaluate(rounds => {
    const r = window.rules;
    return ["casual","sharp"].map(level => {
      let wins = 0;
      for (let n=0;n<rounds;n++) {
        let s = r.webInitialState(2,level,500,r.makeRng("deal"+n));
        s.players[0].difficulty = level;
        s.players[1].difficulty = level==="sharp" ? "casual" : "sharp";
        r.seed(r.makeRng("cpu"+n));
        const taken = r.drawFromDiscard(s);
        if (taken.discard.length !== s.discard.length-1 || r.discardAndEndTurn(taken,r.cardId(s.discard.at(-1)))!==taken)
          throw Error("illegal return");
        for(let i=0;i<200 && ["draw","meld"].includes(s.phase);i++) s=r.cpuPlayTurn(s);
        if (!["roundover","gameover"].includes(s.phase)) throw Error("stuck round " + n);
        if (s.scores[0]>s.scores[1]) wins++;
      }
      return wins;
    });
  }, rounds);
  console.log("First-seat wins in", rounds, "rounds, Casual and Sharp",scores);
});

test("Big Two rejects duplicate-rank runs and compares five-card classes and triples", { tag: "@game-big-two" }, async ({page}) => {
  await engine(page,"big-two","function validSave(","identifyCombo, canBeat");
  expect(await page.evaluate(() => {
    const {identifyCombo, canBeat} = window.rules;
    const hand = (...values) => identifyCombo(values.map((value,i)=>({value,suit:i%4})));
    return [hand(3,4,4,6,7),hand(11,12,13,1,2),canBeat(hand(4,4,4,5,5),hand(3,3,3,1,1)),
      canBeat(hand(4,4,4,4,6),hand(5,5,5,6,6)),canBeat(hand(3,4,5,6,7),hand(3,4,5,6,7))];
  })).toEqual([null,null,true,true,false]);
});

test("Block Puzzle accepts every fixed shape at the lower right edge", { tag: "@game-block-puzzle" }, async ({page}) => {
  await engine(page,"block-puzzle","function validSave(","SHAPES, makePiece, isGameOver");
  await page.evaluate(() => {
    const {SHAPES,makePiece,isGameOver} = window.rules;
    SHAPES.forEach((shape,i) => {
      const p=makePiece(i,1), grid=Array(100).fill(1);
      const tray=[null,p,null];
      if(!isGameOver(grid,10,tray)) throw Error("full board");
      for (const [r,c] of shape) grid[(10-p.h+r)*10+10-p.w+c]=0;
      if(isGameOver(grid,10,tray)) throw Error("missed shape "+i);
    });
  });
});

test("Dice Score CPU keeps legal dice and selects open categories", { tag: "@game-five-dice" }, async ({page}) => {
  await engine(page,"five-dice","function newGame(","cpuHolds, cpuBox, valueFor, totals, makeRng, openIds");
  const scores=await page.evaluate(() => {
    const r=window.rules;
    return [false,true].map(sharp=>{
      const scores=[];
      for(let n=0;n<10;n++){
        const card={scores:{},extraFives:0}, rng=r.makeRng("roll"+n), policy=r.makeRng("policy"+n);
        while(r.openIds(card).length){
          const die=()=>1+Math.floor(rng()*6);
          let dice=Array.from({length:5},die);
          for(let left=2;left>0;left--){
            const holds=r.cpuHolds(dice,card,sharp,policy,left);
            if(holds.length!==5 || holds.some(x=>typeof x!=="boolean")) throw Error("invalid holds");
            dice=dice.map((d,i)=>{const next=die();return holds[i]?d:next;});
          }
          const id=r.cpuBox(dice,card,sharp,policy);
          if(!r.openIds(card).includes(id)) throw Error("closed category");
          card.scores[id]=r.valueFor(card,id,dice);
        }
        scores.push(r.totals(card).grand);
      }
      return scores;
    });
  });
  console.log("Seeded category totals, Casual and Sharp",scores);
});
