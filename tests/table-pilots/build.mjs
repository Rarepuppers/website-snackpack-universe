import {stripTypeScriptTypes} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
const read = path => readFileSync(new URL(path,import.meta.url),'utf8')
const base = '../../../apps/snackpack-brain-games'
const source = (folder,vol='') => read(base+vol+'/components/games/'+folder)
const games = {Gin:source('gin-rummy/engine.ts'), Mancala:source('mancala/engine.ts'), Boxes:source('dots-and-boxes/engine.ts','-vol-3')}
let out = '// Generated from Brain Games. Edit the app engines and run node build.mjs.\n'+source('shared/searchBudget.js')+'\n'
for (const [name,src] of Object.entries(games)) {
  const js = stripTypeScriptTypes(src).replace(/^import .*searchBudget'.*$/m,'const {choose,tick}=globalThis.SnackPackSearch')
  const names = [...js.matchAll(/^export (?:const|function) (\w+)/gm)].map(m=>m[1])
  out += `globalThis.${name} = (()=>{\n${js.replace(/^export /gm,'')}\nreturn {${names.join(',')}}\n})();\n`
}
out=out.replace(/[ \t]+$/gm,'').replace(/\n{3,}/g,'\n\n')
if(process.argv.includes('--check')){
  if(out!==read('rules.js'))throw Error('Run node build.mjs to refresh the pilots')
}else writeFileSync(new URL('rules.js',import.meta.url),out)
