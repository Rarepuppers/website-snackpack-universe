import {make} from './slaps.js'
export const theme='felt'
export const {start,legal,advance,choose,draw,auto,pace}=make({slap:p=>p.at(-1)?.rank===11})
