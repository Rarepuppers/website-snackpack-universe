// A Thirteen table as plain data, with no Cloudflare APIs, so it can be tested in Node.
// Two kinds of table share this code:
//   friend tables: made from an invite link, with a host who starts each deal;
//   open tables:   found through Play online, dealing by themselves. Someone who
//                  arrives mid-deal takes a computer seat at the next deal.
// Tables hold a random seat token and the game. Players appear by a picked nickname
// (signed in) or as a generic "Player"; chat is preset lines only.
import { canBeat, comboName, cpuChoose, identifyCombo, newGame, pass, play, sortCards } from "./thirteen.js";
import { newSeries, settleDeal, seriesScores } from "./thirteen-session.js";
import { COMPUTER, GUEST, SAYING_IDS } from "./catalog.js";

export const CPU_DELAY_MS = 1100;
export const TURN_LIMIT_MS = 60_000;
export const OPEN_TURN_LIMIT_MS = 25_000;
export const TURN_LIMITS = [30_000, 60_000, 90_000];
export const OPEN_FIRST_DEAL_MS = 3_000;
export const OPEN_DEAL_GAP_MS = 8_000;
export const RECONNECT_GRACE_MS = 30_000;
export const ROOM_LIFETIME_MS = 2 * 60 * 60 * 1000;
export const SAY_GAP_MS = 2_500;
export const SAY_SHOW_MS = 8_000;

export function createRoom(now, open = false) {
  return {
    seats: [null, null, null, null], host: null, game: null, deadline: null, touched: now, revision: 0, series: null,
    open, turnLimit: open ? OPEN_TURN_LIMIT_MS : TURN_LIMIT_MS, nextDealAt: null, says: [], humansAtStart: 0, settle: null,
  };
}

const turnLimitOf = (room) => room.turnLimit ?? TURN_LIMIT_MS;
function seatOf(room, token) { return room.seats.findIndex((s) => s && s.token === token); }
const dealing = (room) => !!room.game && room.game.winner === null;
const humansHere = (room) => room.seats.some((s) => s && s.connected);

export function join(room, token, now) {
  let seat = seatOf(room, token);
  if (seat < 0) {
    if (room.game && !room.open) return { error: "This game has already started." };
    seat = room.seats.findIndex((s) => !s);
    if (seat < 0) return { error: "This table is full." };
    room.seats[seat] = { token, connected: true, goneAt: null, pending: !!room.open && dealing(room), who: null, userId: null };
    if (!room.open && room.host === null) room.host = seat;
  }
  room.seats[seat].connected = true;
  room.seats[seat].goneAt = null;
  if (!room.open && (room.host === null || !room.seats[room.host]?.connected)) room.host = seat;
  room.touched = now;
  schedule(room, now);
  return { seat };
}

// Shows a signed-in player's nickname, avatar and badge at the table.
export function identify(room, token, who, userId) {
  const seat = seatOf(room, token);
  if (seat < 0) return;
  room.seats[seat].who = who || null;
  room.seats[seat].userId = userId || null;
}

export function leave(room, token, now) {
  const seat = seatOf(room, token);
  if (seat < 0) return;
  room.seats[seat].connected = false;
  room.seats[seat].goneAt = now;
  if (!room.game || room.seats[seat].pending) {
    room.seats[seat] = null;
    if (room.host === seat) {
      const next = room.seats.findIndex((s) => s);
      room.host = next < 0 ? null : next;
    }
  }
  if (room.host === seat && room.game) {
    const next = room.seats.findIndex(s => s?.connected);
    if (next >= 0) room.host = next;
  }
  schedule(room, now);
}

// True when nobody can take this turn themselves, so the computer plays it.
function isAutomatic(room, seat, now) {
  const s = room.seats[seat];
  return !s || s.pending || (!s.connected && now - s.goneAt >= RECONNECT_GRACE_MS);
}

function schedule(room, now) {
  const game = room.game;
  if (room.open && !dealing(room)) {
    if (!humansHere(room)) { room.deadline = null; room.nextDealAt = null; return; }
    if (!room.nextDealAt) room.nextDealAt = now + (game ? OPEN_DEAL_GAP_MS : OPEN_FIRST_DEAL_MS);
    room.deadline = room.nextDealAt;
    return;
  }
  if (!game || game.winner !== null) { room.deadline = null; return; }
  const s = room.seats[game.turn];
  if (!s || s.pending) room.deadline = now + CPU_DELAY_MS;
  else if (s.connected) room.deadline = now + turnLimitOf(room);
  else room.deadline = Math.max(s.goneAt + RECONNECT_GRACE_MS, now + CPU_DELAY_MS);
}

function countPlayers(room) { return room.seats.filter((s) => s && !s.pending).length; }

export function start(room, token, mode, now, scoring = null, revision, turnLimit) {
  if (room.open) return { error: "Open tables deal by themselves." };
  const seat = seatOf(room, token);
  if (seat < 0 || seat !== room.host) return { error: "Only the host can start." };
  if (revision !== undefined && revision !== (room.revision ?? 0)) return { error: "The table moved on. Try again." };
  if (room.game && room.game.winner === null) return { error: "A game is already running." };
  const continueSeries = room.series && room.series.results.length < 3;
  if (continueSeries) room.game = newGame(room.game.mode);
  else {
    room.series = ["wins", "cards"].includes(scoring) ? newSeries(scoring) : null;
    room.game = newGame(mode === "classic" ? "classic" : "standard");
    if (TURN_LIMITS.includes(turnLimit)) room.turnLimit = turnLimit;
  }
  room.humansAtStart = countPlayers(room);
  room.revision = (room.revision ?? 0) + 1;
  room.touched = now;
  schedule(room, now);
  return {};
}

// Open tables: seat anyone waiting, free seats whose players have gone, and deal.
function dealOpen(room, now) {
  room.seats.forEach((s, i) => {
    if (!s) return;
    if (!s.connected && now - s.goneAt >= RECONNECT_GRACE_MS) room.seats[i] = null;
    else s.pending = false;
  });
  room.nextDealAt = null;
  if (!humansHere(room)) { room.deadline = null; return false; }
  room.game = newGame("standard");
  room.humansAtStart = countPlayers(room);
  room.revision = (room.revision ?? 0) + 1;
  room.touched = now;
  schedule(room, now);
  return true;
}

function advanced(room, now) {
  room.revision = (room.revision ?? 0) + 1;
  room.touched = now;
  const game = room.game;
  if (game.winner !== null) {
    if (room.series) {
      room.series = settleDeal(room.series, room.series.results.length + 1, game.winner, game.hands.map(hand => hand.length));
    }
    // The server records the win for a signed-in player who beat another person.
    const winner = room.seats[game.winner];
    if (winner && winner.userId && room.humansAtStart >= 2) room.settle = { userId: winner.userId };
    if (room.open) room.nextDealAt = now + OPEN_DEAL_GAP_MS;
  }
  schedule(room, now);
}

export function playCards(room, token, ids, now, revision) {
  const seat = seatOf(room, token), game = room.game;
  if (revision !== undefined && revision !== (room.revision ?? 0)) return { error: "The table moved on. Try again." };
  if (!game || game.winner !== null || game.turn !== seat || room.seats[seat]?.pending) return { error: "It isn't your turn." };
  if (!Array.isArray(ids) || new Set(ids).size !== ids.length) return { error: "That's not a valid combination." };
  const cards = ids.map((id) => game.hands[seat].find((c) => c.id === id));
  if (cards.some((c) => !c)) return { error: "That's not a valid combination." };
  const combo = identifyCombo(cards, game.mode);
  if (!combo) return { error: "That's not a valid combination." };
  const opens = !game.firstTurn || cards.some((c) => c.value === 3 && c.suit === 0);
  if (!opens) return { error: "Your first play must include 3♠." };
  if (!canBeat(combo, game.lastCombo, game.mode)) return { error: `${comboName(combo)} doesn't beat the table.` };
  play(game, seat, combo);
  advanced(room, now);
  return {};
}

export function passTurn(room, token, now, revision) {
  const seat = seatOf(room, token), game = room.game;
  if (revision !== undefined && revision !== (room.revision ?? 0)) return { error: "The table moved on. Try again." };
  if (!game || game.winner !== null || game.turn !== seat || room.seats[seat]?.pending) return { error: "It isn't your turn." };
  if (!game.lastCombo || game.lastSeat === seat) return { error: "You lead this round, so choose a card." };
  pass(game, seat);
  advanced(room, now);
  return {};
}

export function sortHand(room, token) {
  const seat = seatOf(room, token), game = room.game;
  if (game && seat >= 0 && !room.seats[seat].pending) game.hands[seat] = sortCards(game.hands[seat], game.mode);
}

// Preset quick-chat: only IDs on the catalogue list, at most one every 2.5 s.
export function say(room, token, id, now) {
  const seat = seatOf(room, token);
  if (seat < 0 || !SAYING_IDS.has(id)) return { error: "That message isn't available." };
  const s = room.seats[seat];
  if (s.saidAt != null && now - s.saidAt < SAY_GAP_MS) return { ignored: true };
  s.saidAt = now;
  room.says = [...(room.says || []).filter((x) => now - x.at < SAY_SHOW_MS), { seat, id, at: now }].slice(-6);
  return {};
}

// Runs at the deadline. Deals open tables, plays computer seats and times out idle players.
export function tick(room, now) {
  if (room.open && !dealing(room)) {
    if (room.deadline === null || now < room.deadline) return false;
    return dealOpen(room, now);
  }
  const game = room.game;
  if (!game || game.winner !== null || room.deadline === null || now < room.deadline) return false;
  const seat = game.turn, s = room.seats[seat];
  if (!isAutomatic(room, seat, now) && !(s && s.connected)) { schedule(room, now); return false; }
  const choice = cpuChoose(game, seat);
  const human = s && !s.pending && s.connected;
  // A leader must play. Anyone else who has timed out, or cannot play, passes.
  if (choice && (!human || !game.lastCombo || game.lastSeat === seat)) play(game, seat, choice);
  else if (choice === null || (game.lastCombo && game.lastSeat !== seat)) pass(game, seat);
  advanced(room, now);
  return true;
}

function seatIdentity(s) {
  if (!s) return { name: COMPUTER.name, icon: COMPUTER.icon, badge: null, kind: "computer" };
  if (s.who) return { ...s.who, kind: "player" };
  return { name: GUEST.name, icon: GUEST.icon, badge: null, kind: "guest" };
}

export function viewFor(room, token, code, now = Date.now()) {
  const seat = seatOf(room, token), game = room.game;
  const pending = seat >= 0 && !!room.seats[seat].pending;
  const view = {
    t: "state", code, seat, host: room.host, open: !!room.open, pending,
    seats: room.seats.map((s) => (s ? (s.pending ? "joining" : s.connected ? "here" : "away") : "cpu")),
    who: room.seats.map(seatIdentity),
    says: (room.says || []).filter((x) => now - x.at < SAY_SHOW_MS).map(({ seat: from, id, at }) => ({ seat: from, id, at })),
    playing: dealing(room),
    deadline: room.deadline,
    nextDealAt: room.open && !dealing(room) ? room.nextDealAt : null,
    turnLimit: turnLimitOf(room),
    revision: room.revision ?? 0,
    supportsSeries: !room.open,
  };
  if (game) {
    Object.assign(view, {
      mode: game.mode, turn: game.turn, passed: game.passed, firstTurn: game.firstTurn, winner: game.winner,
      counts: game.hands.map((h) => h.length),
      table: game.lastCombo ? { cards: game.lastCombo.cards, name: comboName(game.lastCombo), seat: game.lastSeat } : null,
      hand: seat >= 0 && !pending ? game.hands[seat] : [],
    });
    if (room.series) {
      const finished = room.series.results.length === 3;
      view.series = {
        scoring: room.series.scoring, finished,
        deal: room.series.results.length + (view.playing ? 1 : 0),
        ...seriesScores(room.series),
      };
    }
  }
  return view;
}

// What Play online needs to know before sending someone to this table.
export function openStatus(room, now) {
  if (!room || !room.open || expired(room, now)) return { usable: false, people: 0 };
  const people = room.seats.filter((s) => s && (s.connected || now - s.goneAt < RECONNECT_GRACE_MS)).length;
  return { usable: people > 0 && room.seats.some((s) => !s), people };
}

export function expired(room, now) { return now - room.touched > ROOM_LIFETIME_MS; }
