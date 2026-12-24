import {make} from './slaps.js'
export const theme='felt'
export const {start,legal,advance,choose,draw,auto,pace}=make({word:'Snap!',slap:p=>p.length>1&&p.at(-1).rank===p.at(-2).rank})
