// Build from app code and free packs only. Run from the nested website checkout.
const fs = require('node:fs')
const path = require('node:path')
const root = path.join(__dirname, '../../../apps/snackpack-brain-games-vol-')
const ts = require(root+'3/node_modules/typescript')
const {loadTypeScriptModule:load} = require(root+'3/scripts/testLoader.cjs')
let output = '// Generated from Brain Games with node build.cjs\n'
const packs = {}
for(const [name,vol] of [['star-battle',2],['tents',3],['shikaku',3]]){
  const dir = root+vol+'/components/games/'+name+'/'
  const src = fs.readFileSync(dir+'engine.ts','utf8')
  const js = ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}}).outputText
  if(js.includes('require('))throw Error('Unexpected engine dependency')
  output += 'globalThis.'+(name==='star-battle'?'stars':name)+' = (()=>{\nconst exports = {}\n'+js+'return exports\n})();\n'
  const bank = vol===2 ? require(dir+'puzzles.json').puzzles.filter(p=>p.mode==='easy') : load(dir+'puzzles.ts').EASY
  packs[name]=bank.slice(0,24)
}
output += 'globalThis.packs = '+JSON.stringify(packs)+';\n'
const file = path.join(__dirname,'rules.js')
if(process.argv.includes('--check')){
  if(fs.readFileSync(file,'utf8')!==output)throw Error('Run node build.cjs to update rules')
}else fs.writeFileSync(file,output)
