import { existsSync, readdirSync } from 'node:fs';

const reserved = new Set(['daily', 'together', 'stats', 'profile', 'last-bastion', 'shared-assets', 'social', 'sprites', 'tiles', 'docs']);
const selected = process.env.SP_VISUAL_GAMES?.split(',');
const available = readdirSync('play', { withFileTypes: true })
  .filter(entry => entry.isDirectory() && !reserved.has(entry.name) && existsSync('play/' + entry.name + '/index.html'))
  .map(entry => entry.name);
export const games = selected ?? available;
for (const game of games) {
  if (!available.includes(game)) throw Error('Missing game page: ' + game);
}
