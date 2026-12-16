// One authenticated slot. Random revisions prevent stale devices from overwriting a recreated slot.
export async function bastion(db, user, input, json) {
  if (input?.action === "read") {
    const row = await db
      .prepare("SELECT revision,snapshot,previous,updated FROM bastion_saves WHERE user_id=?")
      .bind(user.id)
      .first();
    return json(
      row
        ? { ...row, snapshot: JSON.parse(row.snapshot), previous: JSON.parse(row.previous) }
        : { revision: null, snapshot: null, previous: null },
    );
  }
  const conflict = () => json({ error: "Cloud progress changed. Reopen Cloud saves to compare." }, 409);
  const expected = input?.revision;
  if (typeof expected !== "string" && expected !== null) return json({ error: "Missing revision." }, 400);
  if (input.action === "delete") {
    const result = await db
      .prepare("DELETE FROM bastion_saves WHERE user_id=? AND revision=?")
      .bind(user.id, expected)
      .run();
    return result.meta.changes ? json({ deleted: true }) : conflict();
  }
  const s = input.snapshot;
  if (
    input.action !== "write" ||
    s?.version !== 17 ||
    !Array.isArray(s.runHistory) ||
    !Number.isSafeInteger(s.progress?.runsFinished) ||
    !Number.isSafeInteger(s.progress.victories) ||
    s.progress.victories < 0 ||
    s.progress.runsFinished < s.progress.victories ||
    (s.expedition !== null && !Array.isArray(s.expedition?.clearedNodeIds)) ||
    "settings" in s ||
    "controls" in s
  )
    return json({ error: "Unsupported save." }, 400);
  const snapshot = JSON.stringify(s);
  if (new TextEncoder().encode(snapshot).length > 700000)
    return json({ error: "Save too large. Use local export." }, 413);
  const revision = crypto.randomUUID(),
    updated = Date.now();
  const result =
    expected === null
      ? await db
          .prepare(
            "INSERT INTO bastion_saves(user_id,revision,snapshot,updated) VALUES(?,?,?,?) ON CONFLICT(user_id) DO NOTHING",
          )
          .bind(user.id, revision, snapshot, updated)
          .run()
      : await db
          .prepare(
            "UPDATE bastion_saves SET previous=snapshot,snapshot=?,revision=?,updated=? WHERE user_id=? AND revision=?",
          )
          .bind(snapshot, revision, updated, user.id, expected)
          .run();
  return result.meta.changes ? json({ revision, updated }) : conflict();
}
