// Keep the playable versions in main's history, outside the Pages publish tree.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const revision = '044e51fd024f168e549842479601ac0756768be2';
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
if (readdirSync(cwd).some(name => name.toLowerCase() === 'dev')) {
  throw new Error('The dev directory already exists. Keep your local edits and use the existing builds.');
}
if (git('ls-files', '--', 'dev/')) throw new Error('Expected dev/ to be untracked.');
if (git('rev-parse', revision + ':dev') !== '2f155ac6b242fdeb8a8c8b7b7be5149c6bffc8e9') {
  throw new Error('Use a full website clone containing the playtest merge.');
}
git('restore', '--source=' + revision, '--worktree', '--',
  'dev/pantry-ramparts', 'dev/snack-haul-dash', 'dev/rush-survival');
console.log('Playtests ready. Run node scripts/serve-static.mjs and see scripts/game-playtests.md.');
