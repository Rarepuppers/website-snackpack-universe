import {make} from './slaps.js'
export const theme='felt'
export const {start,legal,advance,choose,draw,auto,pace}=make({debt:true,limit:900,players:m=>m==='four'?4:2})
