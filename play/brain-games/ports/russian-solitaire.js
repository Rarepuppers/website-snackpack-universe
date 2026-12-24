// Yukon's table and moves, with columns that build down in one suit.
export {move,moves,view} from './yukon-solitaire.js'
import {start as deal} from './yukon-solitaire.js'
export const start=()=>deal('advanced')
