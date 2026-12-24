// Checks every Cryptogram quote against its source book.
// Save the plain-text books as <folder>/<Project Gutenberg number>.txt, then run:
//   node scripts/verify-quotes.mjs <folder>
import fs from 'node:fs'
import path from 'node:path'
import {QUOTES} from '../play/brain-games/ports/quotes.js'
const folder=process.argv[2]
if(!folder)throw Error('Give the folder that holds the book texts')
const letters=text=>text.toLowerCase().replace(/[^a-z]/g,'')
const books={}
const wrong=QUOTES.filter(([id,text])=>{
  // Curly quotes are several bytes; none of them are letters once decoded.
  books[id]??=letters(fs.readFileSync(path.join(folder,id+'.txt'),'utf8').replace(/\[\d+\]/g,''))
  return !books[id].includes(letters(text))
})
if(wrong.length){console.error(wrong);process.exit(1)}
console.log(QUOTES.length+' quotes match their books')
