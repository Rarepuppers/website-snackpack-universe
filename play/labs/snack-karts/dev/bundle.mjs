import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = process.argv[2];
if (!output) throw new Error('Usage: node dev/bundle.mjs <output.html> [query]');
const target = resolve(output);
const temp = mkdtempSync(join(tmpdir(), 'snack-karts-bundle-'));
const esbuild = process.env.SNACK_KARTS_ESBUILD ?? 'esbuild';
const mime = { '.glb': 'model/gltf-binary', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4',
  '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };

function files(directory) {
  return readdirSync(join(root, directory), { withFileTypes: true }).flatMap(entry => {
    const path = `${directory}/${entry.name}`;
    return entry.isDirectory() ? files(path) : [path];
  });
}

try {
  const outfile = join(temp, 'app.js');
  const result = spawnSync(esbuild, ['app.js', '--bundle', '--format=iife', '--minify', '--target=es2022',
    `--outfile=${outfile}`], { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('esbuild failed');
  const assets = Object.fromEntries([...files('assets'), ...files('data/tracks')].filter(path => mime[extname(path)]).map(path => [
    path, `data:${mime[extname(path)]};base64,${readFileSync(join(root, path)).toString('base64')}`,
  ]));
  const css = readFileSync(join(root, 'style.css'), 'utf8');
  const code = readFileSync(outfile, 'utf8').replaceAll('</script', '<\\/script');
  const page = readFileSync(join(root, 'index.html'), 'utf8')
    .replace('<link rel="stylesheet" href="./style.css">', () => `<style>${css}</style>`)
    .replace('<script type="module" src="./app.js"></script>', () =>
      `<script>globalThis.snackKartsQuery=${JSON.stringify(process.argv[3] ?? '').replaceAll('<', '\\u003c')};globalThis.snackKartsAssets=${JSON.stringify(assets)};\n${code}</script>`);
  writeFileSync(target, page);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
