// Each test starts with empty storage. For multi-turn games an earlier valid save
// can still be present while the final turn is waiting for the debounce.
export async function waitForSave(page, positions = null) {
  await page.waitForFunction(expected => Object.keys(localStorage).some(key => {
    if (!/^sp_.*_save_/.test(key)) return false;
    const save = JSON.parse(localStorage.getItem(key));
    if (!save?.payload || !save.updatedAt) return false;
    return !expected || expected.every((text, i) => text === 'Square ' + save.payload.players[i].pos);
  }), positions, { polling: 50, timeout: 5000 });
}

// Restart tests use an isolated context with one game and one save slot.
export async function waitForSaveCleared(page) {
  await page.waitForFunction(() => !Object.keys(localStorage).some(key => /^sp_.*_save_/.test(key)));
}
