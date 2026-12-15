import { changes } from "./atlas-questions-v2.js";
import { countries as original } from "./atlas-questions.js";
import { publicIdentity } from "./accounts.js";

// Bank 1 remains immutable for saved rounds. Keep old banks available when adding a new one.
const countries = { ...original, ...changes };
const codes = Object.keys(countries);
const types = ["capital","flag","outline","region"];
const seconds = 30000;
const day = 86400000;
function shuffle(values) {
  const items = values.slice();
  for (let i=items.length-1;i>0;i--) {
    const j = Math.floor(Math.random()*(i+1));
    [items[i],items[j]] = [items[j],items[i]];
  }
  return items;
}
function questions(options) {
  const { count, category, region, hard } = options;
  if (category === "region" && region !== "World") return null;
  if (![10,20].includes(count) || ![...types,"mixed"].includes(category)) return null;
  const pool = codes.filter(k => region === "World" || countries[k].region === region);
  if (pool.length < count) return null;
  return shuffle(pool).slice(0,count).map((key,i) => {
    const type = category === "mixed" ? types[i%3] : category;
    const country = countries[key];
    const answer = type === "region" ? country.region : country.name;
    const others = type === "region" ? [...new Set(codes.map(k=>countries[k].region))].filter(r=>r!==answer)
      : shuffle(codes.filter(k=>k!==key)).map(k=>countries[k])
        .sort((a,b)=>hard ? +(b.region===country.region) - +(a.region===country.region) : 0).map(c=>c.name);
    const choices = shuffle((type==="region" ? shuffle(others) : others).slice(0,hard ? 3 : 2).concat(answer));
    return { key,type,choices,correct:choices.indexOf(answer) };
  });
}
function prompt(q,bank) {
  const c = (bank===2 ? countries : original)[q.key];
  const text = {capital:"Which country has its capital in "+c.capital+"?", region:"Which region is home to "+c.name+"?",
    outline:"Which country has this outline?",flag:"Whose flag is this?"};
  return { text:text[q.type], choices:q.choices, flag:q.type==="flag" ? c.flag : undefined,
    detail:q.type==="outline" && bank===2 && q.key==="NZ" ? "75 65 60 60" : undefined,
    path:q.type==="outline" ? c.path : undefined };
}

export function atlasRound(row, members, me, move, now) {
  let state = row.state ? JSON.parse(row.state) : { revision:0 };
  let changed = false;
  const error = {error:"This question has changed. Refresh to continue."};
  const hasAnswer = (m,i) => Number.isInteger(state.answers[m.seat]?.[i]);
  const skipped = i => state.voided?.includes(i);
  function skipVoids() {
    if (!state.live) for (const {seat} of members) {
      const answers = state.answers[seat];
      while (skipped(answers.length)) answers.push(null);
    }
  }
  const complete = m => state.answers[m.seat]?.length === state.questions.length;
  const active = () => state.questions && !state.done;
  function advance() {
    if (!active()) return;
    if (!state.live) {
      skipVoids();
      if (now >= state.due || members.every(complete)) state.done = true;
      return;
    }
    while (!state.done && (now >= state.due || skipped(state.index) || members.every(m=>hasAnswer(m,state.index)))) {
      state.index++;
      if (state.index === state.questions.length) state.done = true;
      else state.due = (now >= state.due ? state.due : now) + seconds;
      state.revision++;
      changed = true;
    }
  }
  if (active() && now >= state.due) { advance(); changed = true; }
  else if (move) {
    if (move.roster !== row.revision || move.revision !== state.revision) return error;
    if (move.t === "start") {
      if (!me.hosting || active() || members.length < 2) return {error:"The host needs at least two players to start."};
      const list = questions(move);
      if (!list) return {error:"Choose a wider region or fewer questions."};
      if (move.live && members.some(m=>m.seen==null || now-m.seen>=15000)) return {error:"Everyone must be here for live play."};
      state = { revision:state.revision+1, bank:2, live:!!move.live, questions:list, index:0,
        answers:Object.fromEntries(members.map(m=>[m.seat,[]])), due:now+(move.live ? seconds : (move.days===1 ? day : 7*day)) };
    } else if (move.t === "missingFlag" && active()) {
      // Invited players can report only their current unanswered flag.
      // Never reveal a solution or extend an existing deadline on a report.
      const i = state.live ? state.index : state.answers[me.seat].length;
      if (move.index !== i || state.questions[i]?.type !== "flag" || hasAnswer(me,i) || skipped(i)) return error;
      (state.voided ||= []).push(i);
      advance();
    } else if (move.t === "answer" && active()) {
      const answers = state.answers[me.seat];
      const i = state.live ? state.index : answers.length;
      if (move.index!==i || hasAnswer(me,i) || !Number.isInteger(move.choice) ||
          !state.questions[i]?.choices[move.choice]) return error;
      answers[i] = move.choice;
      advance();
    } else return error;
    changed = true;
  }
  const locked = !!active();
  const view = { revision:state.revision, seat:me?.seat, host:!!me?.hosting,
    live:state.live, done:state.done, total:state.questions?.length, deadline:locked ? state.due : null };
  if (state.voided?.length) view.voided = state.voided.length;
  if (locked && me) {
    view.index = state.live ? state.index : state.answers[me.seat].length;
    if (!hasAnswer(me,view.index) && view.index<view.total) view.question = prompt(state.questions[view.index],state.bank);
    view.answered = members.filter(m=>state.live ? hasAnswer(m,state.index) : complete(m)).length;
  }
  view.players = members.map(m=>({seat:m.seat,
    ready:locked ? (state.live ? hasAnswer(m,state.index) : complete(m)) : undefined, name:publicIdentity(m.user_id ? m : null).name,
    here:m.seen!=null && now-m.seen<15000,
    score:state.done ? state.questions.filter((q,i)=>!skipped(i) && state.answers[m.seat]?.[i]===q.correct).length : undefined}));
  if (state.done) view.total -= view.voided || 0;
  if (state.done) state.summary = !view.total ? "No questions counted" : (state.live?"Live":"When ready")+" · "+view.players.map(p=>"Seat "+(p.seat+1)+" "+p.score+"/"+view.total).join(", ");
  if (state.done) view.review = state.questions.filter((q,i)=>!skipped(i)).map(q=>({ ...prompt(q,state.bank),answer:q.choices[q.correct] }));
  return { state,changed,locked,timed:locked && state.live,due:view.deadline,view };
}
