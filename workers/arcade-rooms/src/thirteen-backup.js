import { identifyCombo } from "./thirteen.js";
import { isSeries } from "./thirteen-session.js";

function check(ok) { if (!ok) throw Error("Invalid backup"); }
const seat = n => Number.isInteger(n) && n >= 0 && n < 4;
const count = n => Number.isSafeInteger(n) && n >= 0;
function board(b, series = false) {
  const { mode, phase, currentPlayer, lastPlayerIdx, roundStarter, winner, isFirstTurn, passed } = b;
  check(["classic","standard"].includes(mode) && seat(currentPlayer) && seat(roundStarter));
  check((phase==="playing" && winner===null) || (series && phase==="gameover" && seat(winner)));
  check(Array.isArray(passed) && passed.every(seat) && typeof isFirstTurn === "boolean");
  const seen = new Set();
  function card({value,suit,id}) {
    check(seat(suit) && Number.isInteger(value) && value>=1 && value<=13 && id===value+"-"+suit && !seen.has(id));
    seen.add(id);
    return {value,suit,id};
  }
  check(b.players.length===4);
  const players = b.players.map((p,id)=>{
    check(p.id===id && p.hand.length<=13 && (id===winner ? !p.hand.length : p.hand.length>0));
    return { id, name:id ? "CPU "+id : "You", hand:p.hand.map(card), isHuman:id===0 };
  });
  const lastCombo = b.lastCombo ? identifyCombo(b.lastCombo.cards.map(card),mode) : null;
  check(b.lastCombo ? lastCombo && seat(lastPlayerIdx) : lastPlayerIdx===null);
  const selected = players[0].hand.map(c=>c.id).filter(id=>b.selected?.includes(id));
  return { mode,phase,currentPlayer,lastPlayerIdx,roundStarter,winner,isFirstTurn,passed,players,lastCombo,selected,selectedCards:[] };
}

export function cleanBackup(data) {
  check(data?.v===1 && count(data.wins));
  const result = { v:1, wins:data.wins, records:{}, practice:{}, daily:[], saves:{} };
  for (const [level,r] of Object.entries(data.records)) {
    check(["easy","normal","sharp"].includes(level) && count(r.won) && count(r.lost));
    result.records[level] = { won:r.won,lost:r.lost };
  }
  for (const [id,value] of Object.entries(data.practice)) {
    check(/^[a-z0-9][a-z0-9-]{0,63}$/.test(id) && ["solo","hint","complete"].includes(value));
    result.practice[id]=value;
  }
  check(Array.isArray(data.daily) && data.daily.every(d=>typeof d==="string" && /^\d{4}-\d\d-\d\d$/.test(d)));
  result.daily = [...new Set(data.daily)].sort().slice(-400);
  check(Object.keys(data.saves).length<=12);
  for (const [variant,entry] of Object.entries(data.saves)) {
    check(/^(random|daily-\d{1,6}|featured-\d{1,6})-(standard|classic)-(easy|normal|sharp)$/.test(variant));
    check(entry.variant===variant && entry.schemaVersion===1 && entry.gameVersion===1 && count(entry.updatedAt));
    const payload = board(entry.payload);
    check(variant.split("-").at(-2)===payload.mode);
    result.saves[variant]={variant,schemaVersion:1,gameVersion:1,updatedAt:entry.updatedAt,payload};
  }
  if (data.series) {
    const s = data.series;
    check(isSeries(s) && [1,2,3].includes(s.deal) && s.version===1);
    result.series = { version:1, deal:s.deal, scoring:s.scoring,
      results:s.results.map(({winner,counts})=>({winner,counts})), board:board(s.board,true) };
  }
  return result;
}

export async function backup(db,user,input,json,now=Date.now()) {
  const q = (sql,...args)=>db.prepare(sql).bind(...args);
  const id=user.id;
  if (input?.action==="preview") {
    await q("INSERT OR IGNORE INTO thirteen_backups(user_id,generation) VALUES (?,?)",id,crypto.randomUUID()).run();
    const row=await q("SELECT generation,revision,data,updated FROM thirteen_backups WHERE user_id=?",id).first();
    return json({...row,data:JSON.parse(row.data)});
  }
  const {action,generation,revision} = input || {};
  if (!["delete","save"].includes(action) || typeof generation!=="string" || !Number.isInteger(revision))
    return json({error:"Preview your backup first."},400);
  let data=null;
  if (action==="save") {
    try { data=JSON.stringify(cleanBackup(input.data)); }
    catch { return json({error:"This save could not be verified. Your existing backup is unchanged."},400); }
  }
  const result=await q(`UPDATE thirteen_backups SET generation=?,revision=revision+1,data=?,updated=?
    WHERE user_id=? AND generation=? AND revision=?`,data ? generation : crypto.randomUUID(),data,now,id,generation,revision).run();
  return result.meta.changes ? json({ok:true}) : json({error:"Backup changed on another device. Preview again."},409);
}
