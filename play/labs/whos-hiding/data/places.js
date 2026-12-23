import { BAKERY_HILLS } from './bakery-hills.js';
import { HONEY_HARBOUR, CHILLI_RIDGE, SNACKVILLE } from './paid-places.js';

export const PLACES = [
  {...BAKERY_HILLS,short:'Bakery Hills',host:'Granny Crumb',hostId:'mabel',cover:'bakery-hills',theme:'harvest-theme'},
  HONEY_HARBOUR,CHILLI_RIDGE,SNACKVILLE,
];
export const bakery = PLACES[0];
export const placeById = id => PLACES.find(place=>place.id===id) ?? bakery;
export function dailyPlace(date) {
  const day = Math.floor(Date.parse(date+'T00:00:00Z') / 86400000);
  return PLACES[day % PLACES.length] ?? bakery;
}
