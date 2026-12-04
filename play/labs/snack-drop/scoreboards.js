const BOARD_SIZE = 5;
const DAILY_DATES = 7;

export function regularKey(mode, crate, rules) {
  return `${mode}:${crate}:${rules}`;
}

export function dailyKey(day, crate, rules) {
  return `${day}:${crate}:${rules}`;
}

export function scoreRows(store, key) {
  const rows = store?.[key];
  if (!Array.isArray(rows)) return [];
  return rows.filter(row => row && typeof row.id === "string" &&
    Number.isSafeInteger(row.score) && row.score >= 0 &&
    Number.isSafeInteger(row.endedAt) && row.endedAt >= 0).slice(0, BOARD_SIZE);
}

export function recordScore(store, key, entry) {
  const rows = scoreRows(store, key);
  if (rows.some(row => row.id === entry.id)) return false;
  const top = [...rows, entry]
    .sort((a, b) => b.score - a.score || a.endedAt - b.endedAt)
    .slice(0, BOARD_SIZE);
  if (!top.includes(entry)) return false;
  store[key] = top;
  return true;
}

export function recentDates(dates) {
  return [...new Set(dates)].filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date)).sort().slice(-DAILY_DATES).reverse();
}

export function trimDaily(store) {
  const dates = new Set(recentDates(Object.keys(store).map(key => key.split(":")[0])));
  for (const key of Object.keys(store)) {
    if (!dates.has(key.split(":")[0])) delete store[key];
  }
}

export function cleanInitials(value) {
  return typeof value === "string" ? value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3) : "";
}

export function pendingScore(regular, daily) {
  let pending = null;
  for (const [group, store] of [["regular", regular], ["daily", daily]]) {
    for (const key of Object.keys(store ?? {})) {
      for (const row of scoreRows(store, key)) {
        if (row.initials === null && (!pending || row.endedAt >= pending.row.endedAt)) {
          pending = { group, key, row };
        }
      }
    }
  }
  return pending;
}
