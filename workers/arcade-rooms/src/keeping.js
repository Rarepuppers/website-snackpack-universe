import { matches } from "./keeping-matches.js";
import { nicknameText } from "./catalog.js";
import { isSaveAction, MAX_ACTIONS } from "./keeping-actions.js";

const lives = "casey-reed morgan-vale devi-raman theo-marsh ivy-okonjo sam-iverson juno-park mateo-alvarez zara-haddad rowan-bell harper-lane rory-kavanagh camille-laurent aiko-tanaka".split(" ");
const modes = {quick:12,"choice-run":12,standard:26,"full-year":52};
const cities = ["legacy-fictional","fictional-five-districts","morrow-quay"];
const plans = ["balanced","comfortable","public-success","master-craft","financial-escape"];

// Personal bests are private, client-reported statistics, never public rankings or rewards.
export function checked(x) {
  const {v,runId,cityId,characterId,mode,difficulty,lifePlan,seed,replayHash,actions,result} = x;
  if (v !== 1 || typeof runId !== "string" || !/^[a-f0-9]{64}$/.test(runId) ||
      !cities.includes(cityId) || !lives.includes(characterId) || typeof mode !== "string" || !Object.hasOwn(modes,mode) ||
      !["renter","striver","late-stage","doomer"].includes(difficulty) || !plans.includes(lifePlan) ||
      !Number.isSafeInteger(seed) || typeof replayHash !== "string" || !/^replay-sha256:[a-f0-9]{64}$/.test(replayHash) ||
      !Array.isArray(actions) || actions.length > MAX_ACTIONS || !actions.every(isSaveAction)) throw Error();
  const weeks = actions.filter(a => a.type === "endWeek").length;
  const out = {v,runId,cityId,characterId,mode,difficulty,lifePlan,seed,replayHash,actions};
  if(x.weekPlans!==undefined){
    if(!x.weekPlans||typeof x.weekPlans!=="object"||Array.isArray(x.weekPlans))throw Error();
    const choices=Object.entries(x.weekPlans);
    if(!choices.every(([k,v])=>/^[1-9][0-9]?$/.test(k)&&Number(k)<=Math.min(modes[mode],weeks+1)&&["nadia","margot","omar","home","rest","work"].includes(v)))throw Error();
    out.weekPlans=Object.fromEntries(choices);
  }
  if (weeks > modes[mode] || (!result && weeks === modes[mode])) throw Error();
  if (result) {
    const {score,winWeek,challenge} = result;
    if (!Number.isFinite(score) || Math.abs(score)>1e8 ||
        (winWeek === null ? weeks !== modes[mode] : winWeek !== weeks || weeks < modes[mode]/2) ||
        (challenge !== null && (typeof challenge !== "string" || !/^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/.test(challenge) ||
          mode !== "quick" || cityId !== cities[1] || difficulty !== "striver" ||
          seed !== 7000000+Number(challenge.replace("-W",""))))) throw Error();
    const setup = characterId+":"+lifePlan+":"+mode+(cityId===cities[0]?"":"@"+cityId);
    out.result = {score,winWeek,setup,challenge};
  }
  return out;
}

export async function keeping(db,user,input,json) {
  if(input.action==="matches")return matches(db,user,input,json,checked);
  const id=user.id;
  const conflict=()=>json({error:"Refresh your preview before continuing."},409);
  if (input.action==="preview")
    await db.prepare("INSERT OR IGNORE INTO keeping_saves(user_id,generation) VALUES (?,?)").bind(id,crypto.randomUUID()).run();
  if (input.action==="delete" || input.action==="save") {
    if(typeof input.generation!=="string" || !Number.isSafeInteger(input.revision)) return conflict();
    const args=[id,input.generation,input.revision];
    const where=" WHERE user_id=? AND generation=? AND revision=?";
    if(input.action==="delete"){
      const r=await db.prepare("DELETE FROM keeping_saves"+where).bind(...args).run();
      return r.meta.changes ? json({deleted:true}) : conflict();
    }
    let snapshot;
    try { snapshot=JSON.stringify(checked(input.snapshot)); }
    catch {return json({error:"Invalid run."},400);}
    const r=await db.prepare("UPDATE keeping_saves SET snapshot=?,revision=revision+1,updated=?"+where)
      .bind(snapshot,Date.now(),...args).run();
    if (!r.meta.changes) return conflict();
    return json({saved:true});
  }
  if (!["preview","profile"].includes(input.action)) return json({error:"Unknown request."},400);
  const row=await db.prepare("SELECT generation,revision,snapshot,updated FROM keeping_saves WHERE user_id=?").bind(id).first();
  if(!row) return json({updated:null});
  const grouped=async column=>(await db.prepare("SELECT "+column+" AS key,COUNT(*) AS plays,COUNT(win_week) AS wins,MAX(score) AS bestComposite,MIN(win_week) AS fastestWinWeek FROM keeping_results WHERE user_id=? AND "+column+" IS NOT NULL GROUP BY "+column).bind(id).all()).results;
  const records=await grouped("setup");
  const result={generation:row.generation,revision:row.revision,updated:row.updated,records};
  if(input.action==="profile"){
    const match=await db.prepare("SELECT updated FROM keeping_matches WHERE user_id=?").bind(id).first();
    const room=await db.prepare("SELECT updated FROM keeping_rooms WHERE host=? OR guest=? ORDER BY updated DESC LIMIT 1").bind(id,id).first();
    return json({...result,matchUpdated:match?.updated,roomUpdated:room?.updated});
  }
  return json({...result,nickname:nicknameText(user.adj,user.noun,user.num),snapshot:JSON.parse(row.snapshot),challenges:await grouped("challenge")});
}
