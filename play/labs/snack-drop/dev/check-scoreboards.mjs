import assert from "node:assert/strict";
import { regularKey, dailyKey, recordScore, scoreRows, trimDaily, pendingScore, cleanInitials } from "../scoreboards.js";

const store = {};
const key = regularKey("classic", "pantry", 2);
const add = (id, score, endedAt) => recordScore(store, key, { id, score, endedAt, initials: null });
for (const [i, score] of [20, 40, 30, 45, 35].entries()) assert(add(String(i), score, i));
assert(!add("sixth", 19, 6));
assert(add("tied", 40, 7));
assert(!add("tied", 42, 8));
assert.deepEqual(scoreRows(store, key).map(row => row.id), ["3", "1", "tied", "4", "2"]);
assert.deepEqual(scoreRows(store, regularKey("pro", "pantry", 1)), []);
assert.equal(pendingScore(store, null).row.id, "tied");
assert.equal(cleanInitials("<A!bcd"), "ABC");

const daily = {};
for (let day = 1; day <= 9; day++) {
  const key = dailyKey(`2027-01-0${day}`, "market", 2);
  assert(recordScore(daily, key, { id: String(day), score: 100, endedAt: day }));
}
trimDaily(daily);
assert.equal(Object.keys(daily).length, 7);
assert.equal(scoreRows(daily, dailyKey("2027-01-02", "market", 2)).length, 0);
assert.equal(scoreRows(daily, dailyKey("2027-01-03", "market", 2)).length, 1);
console.log("Scores tie-breaks, sixth-place rejection and displacement, run ID deduplication and Daily retention passed");
