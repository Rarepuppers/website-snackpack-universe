import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { catalogueURL, parseCatalogue } from '../catalogue.js';
import { complete, createGame, drop, orient, preview, unpack } from '../engine.js';
import { solve } from '../solver.js';
import { levels } from '../levels.js';

export const catalogue = parseCatalogue(JSON.parse(readFileSync(catalogueURL, 'utf8')));

// A deliberately simple first-fit player. It never backtracks or reorders
// pieces after choosing descending volume, with catalogue order for ties.
export function greedy(level) {
  const state = createGame(level,catalogue);
  const pieces = [...state.items].sort((a,b) => orient(b.item).cells.length -
    orient(a.item).cells.length || a.prop.localeCompare(b.prop) || a.id-b.id);
  const [w,d] = state.size;
  for (const { id } of pieces) {
    if (state.source && !unpack(state,id)) return { complete:false, packed:state.placements.size };
    let choice;
    for (let rotation=0; rotation<4 && !choice; rotation++) {
      for (let z=0; z<d && !choice; z++) {
        for (let x=0; x<w && !choice; x++) {
          const move = preview(state,id,x,z,rotation);
          if (move?.kind === 'fit') choice = move;
        }
      }
    }
    if (!choice) return { complete: false, packed: state.placements.size };
    drop(state,id,choice.x,choice.z,choice.rotation);
  }
  return { complete: complete(state), packed: state.placements.size };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const index = Number(process.argv[2] ?? 1) - 1;
  if (!levels[index]) throw new Error('Usage: node dev/solve.mjs [level number 1–20]');
  const result = solve(createGame(levels[index], catalogue), { limit: 4 });
  console.log(JSON.stringify({ level: levels[index].id, ...result }, null, 2));
  if (!result.solutions.length) process.exitCode = 1;
}
