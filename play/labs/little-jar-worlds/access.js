// Ownership only removes the purchase requirement. Story goals still apply.
import { visitors as woodlandVisitors } from "./woodland.js";
import {guests as postGuests} from "./seed-post.js";
const freeVisitors = new Set([...woodlandVisitors,...postGuests.filter(v=>v.route==="rain")].map(v=>v.id));
export const visitorIncluded = (id, full) => full || id==="inchworm" || freeVisitors.has(id);
export function accessFor({full,home,visitor,extra=false,goal="",condition="",tray=false}){
  const paid = extra || (home && !["woodland","build"].includes(home)) ||
    (visitor && !visitorIncluded(visitor,full));
  if (!full && paid) return {kind:"paid",label:"🔒 Full Game"};
  if (tray && full) return {kind:"tray",label:"Show all pieces"};
  if (goal) return {kind:"earn",label:"🌱 "+goal};
  if (condition) return {kind:"habitat",label:"🍃 "+condition};
  return {kind:"ready",label:""};
}
