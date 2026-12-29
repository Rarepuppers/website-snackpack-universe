// node --test workers/arcade-rooms/test/profiles.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { ADJECTIVES, AVATARS, BADGES, NOUNS, NUMBERS, SAYINGS, styles, nicknameText, randomNickname, validNickname } from "../src/catalog.js";
import { earnedItems, progressFrom, publicIdentity, verifyGoogleToken } from "../src/accounts.js";

const DAY = 86_400_000;

test("nicknames come only from the lists", () => {
  assert.ok(validNickname("Jade", "Tiger", 42));
  assert.ok(validNickname("Jade", "Tiger", 0));
  assert.ok(!validNickname("jade", "Tiger", 42));
  assert.ok(!validNickname("Jade", "Tiger", 69));
  assert.ok(!validNickname("Jade", "Tiger", 88));
  assert.ok(!validNickname("Jade", "Tiger", 100));
  assert.ok(!validNickname("Jade", "<script>", 1));
  for (let i = 0; i < 200; i++) { const n = randomNickname(); assert.ok(validNickname(n.adj, n.noun, n.num)); }
  assert.equal(new Set(ADJECTIVES).size, ADJECTIVES.length);
  assert.equal(new Set(NOUNS).size, NOUNS.length);
  assert.ok(!NUMBERS.includes(14) && !NUMBERS.includes(18));
});

test("every name style supports its suggested combinations and single-word handles", () => {
  assert.equal(Object.keys(styles).length, 12);
  for (const [first, last] of Object.values(styles)) {
    for (const noun of last.split(" ")) {
      assert.equal(nicknameText("", noun, 0), noun);
      assert.ok(validNickname("", noun, 0));
      for (const adj of first.split(" ")) assert.ok(validNickname(adj, noun, 42));
    }
  }
  assert.ok(!validNickname("", "", 0));
});

test("catalogue IDs are unique and every rule is reachable", () => {
  for (const list of [AVATARS, BADGES, SAYINGS]) assert.equal(new Set(list.map((x) => x.id)).size, list.length);
  const keys = new Set(["signedIn", "wins", "starts", "gamesTried", "bastionWins", "thirteenWins", "onlineWins", "daysPlayed", "memberDays", "supporter"]);
  for (const item of [...AVATARS, ...BADGES]) assert.ok(keys.has(item.unlock.key), item.id);
});

test("a new account starts with the free avatars and the Welcome badge only", () => {
  const user = { created_at: 0, days_played: 1, online_wins: 0 };
  const items = earnedItems(progressFrom(user, [], 1000));
  assert.deepEqual(items.filter((i) => i.startsWith("badge:")), ["badge:welcome"]);
  assert.equal(items.filter((i) => i.startsWith("avatar:")).length, 14);
});

test("play, loyalty and online wins unlock their items; supporter items stay locked", () => {
  const user = { created_at: 0, days_played: 30, online_wins: 1 };
  const stats = [{ game: "thirteen", starts: 60, wins: 12 }, { game: "2048", starts: 50, wins: 0 }];
  const progress = progressFrom(user, stats, 31 * DAY);
  assert.equal(progress.thirteenWins, 12);
  assert.equal(progress.gamesTried, 2);
  assert.equal(progress.memberDays, 31);
  const items = new Set(earnedItems(progress));
  for (const id of ["avatar:dragon", "avatar:lion", "avatar:koala", "avatar:whale", "avatar:dino", "badge:member-month", "badge:days-30", "badge:online-1", "badge:thirteen-10", "badge:wins-10"]) assert.ok(items.has(id), id);
  for (const id of ["avatar:eagle", "avatar:gem", "badge:supporter", "badge:member-year", "badge:wins-50"]) assert.ok(!items.has(id), id);
  const veteran = new Set(earnedItems(progressFrom(user, stats, 731 * DAY)));
  assert.ok(veteran.has("badge:member-2y") && veteran.has("avatar:crown"));
});

test("public identity never carries account details", () => {
  const who = publicIdentity({ id: "secret-id", sub_hash: "x", adj: "Jade", noun: "Tiger", num: 42, avatar: "tiger", badge: "first-win" });
  assert.deepEqual(who, { name: "Jade Tiger 42", icon: "🐯", badge: { icon: "🏅", name: "First win" } });
  assert.equal(publicIdentity(null).name, "Player");
});

test("Google ID tokens are checked for signature, audience, issuer and expiry", async () => {
  const pair = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" };
  const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  async function token(payload, kid = "k1") {
    const head = b64({ alg: "RS256", kid }), body = b64(payload);
    const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(head + "." + body));
    return head + "." + body + "." + Buffer.from(sig).toString("base64url");
  }
  const keys = async () => [jwk];
  const now = 1_000_000_000_000;
  const good = { aud: "client", iss: "https://accounts.google.com", sub: "123", exp: now / 1000 + 60 };
  assert.equal((await verifyGoogleToken(await token(good), "client", now, keys)).sub, "123");
  await assert.rejects(verifyGoogleToken(await token({ ...good, aud: "other" }), "client", now, keys));
  await assert.rejects(verifyGoogleToken(await token({ ...good, iss: "evil.example" }), "client", now, keys));
  await assert.rejects(verifyGoogleToken(await token({ ...good, exp: now / 1000 - 1 }), "client", now, keys));
  await assert.rejects(verifyGoogleToken(await token(good, "k2"), "client", now, keys));
  const forged = (await token(good)).split(".");
  forged[1] = b64({ ...good, sub: "999" });
  await assert.rejects(verifyGoogleToken(forged.join("."), "client", now, keys));
  await assert.rejects(verifyGoogleToken(await token(good), "", now, keys), "no client ID means no sign-in");
});

test("Last Bastion unlocks are independent of other Arcade wins", () => {
  const items = wins => earnedItems(progressFrom({created_at:0}, [{game:"last-bastion",starts:5,wins}], 0));
  assert.ok(items(1).includes("badge:bastion-held"));
  assert.ok(!items(1).includes("avatar:bastion-pilot"));
  assert.ok(items(3).includes("avatar:bastion-pilot"));
});
