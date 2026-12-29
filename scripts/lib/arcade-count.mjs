import fs from 'node:fs';

/** Playable arcade games = unique tiles in the public arcade. */
export function countArcadeGames() {
  // Include games hosted outside /play/ and exclude non-game directories.
  const hub = fs.readFileSync("play/index.html", "utf8");
  const links = Array.from(hub.matchAll(/<a class="game-tile" href="([^"]+)"/g), m => m[1]);
  if (!links.length || new Set(links).size !== links.length) throw Error("Check arcade tiles");
  return links.length;
}
