// Run in the companion monorepo. The website loads the checked-in output
// without an app checkout, npm install, extra request or network connection.
const fs = require('node:fs');
const path = require('node:path');
const app = path.resolve(__dirname, '../../apps/snackpack-brain-games');
const ts = require(path.join(app, 'node_modules/typescript'));
const file = path.join(app, 'components/games/kakuro/engine.ts');
const { KAKURO_TEMPLATES } = require(path.join(app, 'scripts/testLoader.cjs')).loadTypeScriptModule(file);
const source = ts.createSourceFile(file, fs.readFileSync(file,'utf8'), ts.ScriptTarget.Latest, true);
const names = ['fillCells','clueSums','runsOf','isSolved','SEARCH_BUDGET','completeBoard'];
const body = names.map(name => {
  const node = source.statements.find(n => n.name?.text === name ||
    n.declarationList?.declarations.some(d => d.name.getText(source) === name));
  if (!node) throw new Error('Missing Kakuro rule ' + name);
  return node.getText(source).replace(/^export /, '');
}).join('\n');
const rules = ts.transpileModule(body,{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText;
const bank = Object.entries(KAKURO_TEMPLATES).map(([mode, entries]) =>
  '    ' + mode + ': [\n' + entries.map(x => '      ' + JSON.stringify(x.rows)).join(',\n') + '\n    ]');
const block = '  var TEMPLATES = {\n' + bank.join(',\n') + '\n  };\n' + rules.trim().replace(/^/gm,'  ');
const page = path.resolve(__dirname,'../play/kakuro/index.html');
const old = fs.readFileSync(page,'utf8');
const marker = /  \/\/ BEGIN Vol 1 Kakuro\n[^]*?\n  \/\/ END Vol 1 Kakuro/;
if (!marker.test(old)) throw Error('Missing Kakuro markers');
const next = old.replace(marker, () => '  // BEGIN Vol 1 Kakuro\n' + block + '\n  // END Vol 1 Kakuro');
if (process.argv.includes('--write')) fs.writeFileSync(page,next);
else if (next !== old) throw Error('Kakuro drift. Run node scripts/sync-kakuro.cjs --write');
