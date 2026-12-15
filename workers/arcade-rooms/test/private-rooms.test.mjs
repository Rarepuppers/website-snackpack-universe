import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { sha256 } from "../src/accounts.js";
import { privateRooms, pruneRooms } from "../src/private-rooms.js";

const day = 86400000;
function fixture(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  const migrations = new URL("../migrations/", import.meta.url);
  for (const name of readdirSync(migrations).filter(x => x.endsWith(".sql")).sort())
    sql.exec(readFileSync(new URL(name, migrations), "utf8"));
  for (let n = 0; n < 16; n++) {
    const id = "account-" + n;
    sql.prepare("INSERT INTO users VALUES (?,?,'Jade','Tiger',0,'fox','welcome',0,0,0,0)").run(id,id);
  }
  const db = { prepare: q => ({ bind: (...args) => ({
    first: async () => sql.prepare(q).get(...args),
    all: async () => ({ results: sql.prepare(q).all(...args) }),
    run: async () => ({ meta: sql.prepare(q).run(...args) })
  }) }) };
  const call = (n, action, more = {}, now = 0) => privateRooms(db, { id: "account-" + n },
    { game: "thirteen", action, ...more }, (data, status = 200) => ({ ...data, status }), now);
  async function table(n = 0, game = "thirteen") {
    const { id } = await call(n, "create", { game });
    const { invite } = await call(n, "invite", { id, game, revision: 1 });
    assert.ok(invite);
    return { game, id, invite };
  }
  return { db, sql, call, table };
}

test("five hosted and ten joined per game, including both sides of transfers", async t => {
  const { call, table } = fixture(t);
  for (let i = 0; i < 5; i++) await table();
  assert.equal((await call(0, "create")).status, 409);
  await table(0, "atlas");
  for (let i = 1; i <= 11; i++) {
    const room = await table(i);
    assert.equal((await call(0, "join", room)).status, i <= 10 ? 200 : 409);
    if (i === 1) assert.equal((await call(1, "transfer", { ...room, seat: 1, revision: 3 })).status, 409);
  }
  assert.equal((await call(0, "list")).rooms.length, 15);
  assert.equal((await call(0, "list", { game: "atlas" })).rooms.length, 1);
});

test("concurrent joins, retries, private views and seat reuse", async t => {
  const { call, table } = fixture(t);
  const room = await table();
  const results = await Promise.all([1,2,3,4].map(n => call(n, "join", room)));
  assert.deepEqual(results.map(x => x.status).sort(), [200,200,200,409]);
  const first = results.findIndex(x => x.seat === 1) + 1;
  const second = results.findIndex(x => x.seat === 2) + 1;
  const waiting = results.findIndex(x => x.status === 409) + 1;
  assert.equal((await call(first, "join", room)).seat, 1);
  assert.equal((await call(waiting, "details", room)).status, 409);
  const roster = await call(second, "details", room);
  assert.equal(roster.members.length, 4);
  assert.equal(roster.members[2].self, true);
  assert.doesNotMatch(JSON.stringify(roster), /account-|invite|hash/);
  assert.equal((await call(first, "leave", { ...room, revision: 5 })).status, 200);
  assert.equal((await call(waiting, "join", room)).seat, 1);
  assert.equal((await call(0, "transfer", { ...room, revision: 5, seat: 1 })).status, 409);
  assert.equal((await call(0, "transfer", { ...room, revision: 7, seat: 1 })).status, 200);
  assert.equal((await call(5, "join", room)).status, 409);
  assert.equal((await call(0, "close", { ...room, revision: 8 })).status, 409);
  assert.equal((await call(waiting, "close", { ...room, revision: 8 })).status, 200);
  assert.deepEqual((await call(second, "list")).rooms, []);
});

test("only hosts manage invitations, rotation and expiry do not evict members", async t => {
  const { call, table, sql } = fixture(t);
  const room = await table();
  assert.notEqual(sql.prepare("SELECT invite_hash FROM private_rooms").get().invite_hash, room.invite);
  assert.equal((await call(1, "join", { ...room, game: "atlas" })).status, 409);
  assert.equal((await call(1, "join", room)).status, 200);
  for (const action of ["close","invite","revoke","transfer"])
    assert.equal((await call(1, action, { ...room, revision: 3, seat: 1 })).status, 409);
  const rotated = await call(0, "invite", { ...room, revision: 3 });
  assert.equal((await call(2, "join", room)).status, 409);
  assert.equal((await call(2, "join", rotated, 7*day)).status, 409);
  assert.equal((await call(0, "revoke", { ...room, revision: 4 })).status, 200);
  assert.equal((await call(2, "join", rotated)).status, 409);
  assert.equal((await call(1, "details", room, 8*day)).status, 200);
});

test("Atlas supports eight seats, account deletion and expiry release memberships", async t => {
  const { db, sql, call, table } = fixture(t);
  const room = await table(0, "atlas");
  for (let i = 1; i <= 7; i++) assert.equal((await call(i, "join", room)).seat, i);
  assert.equal((await call(8, "join", room)).status, 409);
  sql.exec("DELETE FROM users WHERE id='account-1'");
  assert.equal((await call(8, "join", room)).seat, 1);
  sql.exec("DELETE FROM users WHERE id='account-0'");
  assert.equal((await call(8, "details", room)).status, 409);
  await table(2);
  assert.deepEqual((await call(2, "list", {}, 30*day)).rooms, []);
  await pruneRooms(db, 30*day);
  assert.equal(sql.prepare("SELECT count(*) n FROM private_members").get().n, 0);
});
import { privatePlay, advanceDue } from "../src/private-play.js";
import { cpuChoose } from "../src/thirteen.js";
import { backup } from "../src/thirteen-backup.js";

function match(db, room) {
  const devices = Array.from({length:10},()=>crypto.randomUUID());
  return (n,now,move,action=move?"move":"poll",device=devices[n]) => privatePlay(db,{id:"account-"+n},
    {game:room.game,id:room.id,device,action,move},(v,status=200)=>({...v,status}),now);
}

test("private hands survive a device handover, untimed delays and full series",async t=>{
  const {db,call,table,sql}=fixture(t);
  const room=await table();
  await call(1,"join",room);
  const play=match(db,room);
  let now=100;
  for (let n=0;n<4;n++) {
    if (n>=2) await call(n,"join",room);
    await play(n,now,null,"claim");
  }
  let v=await play(0,now);
  for(let deal=1;deal<=3;deal++) {
    v=await play(0,now,{t:"start",revision:v.revision,roster:v.roster,mode:"classic",turnLimit:0,scoring:"wins"});
    assert.equal(v.hand.length,13);
    assert.equal(v.series.deal,deal);
    assert.equal(v.deadline,null);
    assert.doesNotMatch(JSON.stringify(v),/account-|controller|hands|token/);
    assert.equal((await call(2,"leave",{...room,revision:v.roster},now)).status,409);
    assert.equal((await call(0,"close",{...room,revision:v.roster},now)).status,409);
    const other=await play(1,now);
    assert.ok(!other.hand.some(c=>v.hand.some(d=>c.id===d.id)));
    const second=await play(0,now,null,"claim",crypto.randomUUID());
    assert.deepEqual(second.hand,v.hand);
    assert.equal((await play(0,now)).status,423);
    now+=day;
    const back=await play(0,now,null,"claim");
    assert.equal(back.turn,v.turn);
    for(let turn=0;turn<300 && v.playing;turn++) {
      const game=JSON.parse(sql.prepare("SELECT state FROM private_rooms").get().state).game;
      const choice=cpuChoose(game,game.turn);
      const move={t:choice?"play":"pass",ids:choice?.cards.map(c=>c.id),revision:v.revision,roster:v.roster};
      v=await play(game.turn,++now,move);
      assert.equal(v.status,200);
      assert.equal((await play(game.turn,now,move)).status,409);
    }
    assert.equal(v.playing,false);
    assert.equal(v.locked,deal<3);
  }
  assert.equal((await call(0,"details",room,now)).history.length,1);
  assert.equal(sql.prepare("SELECT sum(online_wins) n FROM users").get().n,3);
});

test("live turns keep a deadline, cannot overlap and expire server-side",async t=>{
  const {db,call,table}=fixture(t);
  const room=await table(), other=await table();
  const open=async r=>{
    for(let n=1;n<4;n++) await call(n,"join",r);
    const play=match(db,r);
    for(let n=0;n<4;n++) await play(n,100,null,"claim");
    const v=await play(0,100,{t:"start",revision:0,roster:5,turnLimit:60000});
    return {v,play};
  };
  const {v,play}=await open(room);
  assert.equal(v.deadline,60100);
  assert.equal((await open(other)).v.status,409);
  assert.equal((await play(0,5000,null,"claim")).deadline,60100);
  await advanceDue(db,61000);
  assert.ok((await play(0,61001)).revision>v.revision);
});

for(const live of [false,true]) test("Atlas shared questions, hidden scores, one attempt and ties "+live,async t=>{
  const {db,table,call}=fixture(t);
  const room=await table(0,"atlas");
  await call(1,"join",room);
  const play=match(db,room);
  for(const n of [0,1]) await play(n,100,null,"claim");
  let a=await play(0,100,{t:"start",count:10,category:"mixed",region:"World",live,revision:0,roster:3});
  for(let index=0;index<10;index++) {
    const b=await play(1,100);
    assert.deepEqual(a.question,b.question);
    assert.equal(a.index,index);
    assert.doesNotMatch(JSON.stringify(a),/correct|score|review|account-/);
    const move={t:"answer",index,choice:0,revision:a.revision,roster:3};
    await play(0,100,move);
    assert.equal((await play(0,100,move)).status,409);
    a=await play(1,100,move);
  }
  assert.equal(a.players[0].score,a.players[1].score);
  assert.equal(a.review.length,10);
  assert.equal((await call(0,"details",room,100)).history.length,1);
  assert.equal(a.locked,false);
  if (live) {
    a=await play(0,100,{t:"start",count:20,category:"capital",region:"Asia",live,revision:a.revision,roster:3});
    await advanceDue(db,601000);
    assert.equal((await play(1,601001)).done,true);
  }
});

test("guest invitation permission and room-specific credential",async t=>{
  const {db,call,table}=fixture(t);
  const room=await table();
  const secret=crypto.randomUUID();
  const guest={guestHash:await sha256("guest:"+secret)};
  const reply=(value,status=200)=>({...value,status});
  const join=invite=>privateRooms(db,guest,{action:"join",game:"thirteen",invite},reply,1);
  assert.equal((await join(room.invite)).status,409);
  const {invite}=await call(0,"invite",{...room,revision:2,guests:true});
  assert.equal((await join(invite)).seat,1);
  const input={...room,action:"claim",device:crypto.randomUUID()};
  assert.equal((await privatePlay(db,guest,input,reply,2)).seat,1);
  assert.equal((await privatePlay(db,{guestHash:"other"},input,reply,2)).status,403);
  assert.equal((await call(1,"link",{...room,guest:crypto.randomUUID()})).status,409);
  assert.equal((await call(1,"link",{...room,guest:secret})).status,200);
  assert.equal((await privatePlay(db,guest,input,reply,2)).status,403);
  assert.equal((await call(1,"list")).rooms[0].seat,1);
});

test("Thirteen backups reject stale devices and deletion replay",async t=>{
  const {db}=fixture(t);
  const send=input=>backup(db,{id:"account-1"},input,(data,status=200)=>({...data,status}));
  const preview=await send({action:"preview"});
  const data={v:1,wins:5,practice:{},daily:[],records:{},saves:{}};
  const payload={...preview,action:"save",data};
  assert.equal((await send(payload)).status,200);
  assert.equal((await send(payload)).status,409);
  const current=await send({action:"preview"});
  assert.equal(current.data.wins,5);
  assert.equal((await send({...current,action:"delete"})).status,200);
  assert.equal((await send({...current,action:"save",data})).status,409);
  assert.equal((await send({action:"preview"})).data,null);
});

test("Atlas refreshes once per live question, never per individual answer or idle read",async t=>{
  const { db,table,call }=fixture(t);
  const { id,invite,game }=await table(0,"atlas");
  const devices=Array.from({length:8},()=>crypto.randomUUID());
  let signals=0;
  const request=(n,action,move)=>privatePlay(db,{id:"account-"+n},
    {id,game,action,device:devices[n],move},(data,status=200)=>({...data,status}),100,()=>{signals++;});
  for (let n=0;n<8;n++) {
    if (n) await call(n,"join",{invite,game});
    await request(n,"claim");
  }
  const {roster}=await request(0,"poll");
  assert.equal(signals,0);
  const first=await request(0,"move",{t:"start",category:"capital",count:10,region:"World",live:true,revision:0,roster});
  const move={t:"answer",choice:0,index:0,revision:first.revision,roster};
  assert.equal(signals,1);
  for(let n=0;n<8;n++) {
    assert.equal((await request(n,"move",move)).status,200);
    assert.equal(signals,n===7?2:1);
  }
  assert.equal((await request(1,"move",move)).status,409);
  assert.equal((await request(2,"poll")).index,1);
  assert.equal(signals,2);
});

for (const live of [true,false]) test("Missing flags are excluded equally and never expose private answers, live="+live,async t=>{
  const {db,table,call}=fixture(t);
  const room=await table(0,"atlas");
  await call(1,"join",room);
  const play=match(db,room);
  for(const n of [0,1]) await play(n,100,null,"claim");
  let a=await play(0,100,{t:"start",count:10,category:"flag",region:"World",live,revision:0,roster:3});
  const first={index:0,revision:a.revision,roster:3};
  await play(0,101,{...first,t:"answer",choice:0});
  const listing=(await call(0,"list",{game:"atlas"},101)).rooms[0];
  assert.equal(listing.total,10);
  assert.equal(live?listing.answered:listing.position,1);
  assert.doesNotMatch(JSON.stringify(listing),/choices|correct|score|answers|flag/);
  assert.equal((await play(0,102,{...first,t:"missingFlag"})).status,409);
  a=await play(1,103,{...first,t:"missingFlag"});
  assert.equal(a.voided,1);
  assert.equal(a.index,1);
  assert.equal((await play(1,104,{...first,t:"missingFlag"})).status,409);
  for(let index=1;index<10;index++){
    const move={t:"answer",choice:0,index,roster:3,revision:a.revision};
    await play(0,105,move);
    a=await play(1,105,move);
  }
  assert.equal(a.review.length,9);
  assert.equal(a.total,9);
  assert.equal(a.players[0].score,a.players[1].score);
});
test("Regions cannot give away the answer and text questions cannot be skipped as flags",async t=>{
  const {db,table,call}=fixture(t);
  const room=await table(0,"atlas");
  await call(1,"join",room);
  const play=match(db,room);
  for(const n of [0,1]) await play(n,100,null,"claim");
  const start={t:"start",count:20,category:"region",region:"Asia",live:true,revision:0,roster:3};
  assert.equal((await play(0,100,start)).status,409);
  const a=await play(0,100,{...start,region:"World"});
  assert.equal(a.total,20);
  assert.equal((await play(1,103,{t:"missingFlag",index:0,revision:a.revision,roster:3})).status,409);
});

test("Saved outlines retain their bank when a projection changes", async () => {
  const {atlasRound}=await import("../src/atlas-round.js");
  const members=[{seat:0},{seat:1}];
  const question=bank=>atlasRound({state:JSON.stringify({bank,revision:1,index:0,live:true,due:100,
    questions:[{key:"NZ",type:"outline",choices:["A","B"],correct:0}],answers:{0:[],1:[]}})},
    members,members[0],null,10).view.question;
  assert.notEqual(question(1).path,question(2).path);
  assert.equal(question(1).detail,undefined);
  assert.ok(question(2).detail);
});
