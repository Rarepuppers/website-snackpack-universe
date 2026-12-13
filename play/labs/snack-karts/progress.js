export const GARAGE = [
  { id:'stock', slot:'paint', name:'Factory paint', free:true },
  { id:'mint', slot:'paint', name:'Mint paint', price:70, color:'#83d6a5' },
  { id:'berry', slot:'paint', name:'Berry paint', price:95, stars:3, color:'#ff91bf' },
  { id:'gold', slot:'paint', name:'Golden Whisk', price:0, paid:true, color:'#ffc555' },
  { id:'classic', slot:'wheels', name:'Classic wheels', free:true },
  { id:'checks', slot:'wheels', name:'Kitchen checks', kitchen:true, free:true, color:'checks' },
  { id:'cream', slot:'wheels', name:'Cream wheels', price:80, color:'#f9dda2' },
  { id:'blue-rims', slot:'wheels', name:'Blue rims', price:100, stars:5, color:'#67cdfa' },
  { id:'spark', slot:'trail', name:'Spark trail', free:true },
  { id:'honey', slot:'trail', name:'Honey trail', free:true, ribbon:true, color:'#ffb326' },
  { id:'mint-trail', slot:'trail', name:'Mint trail', price:110, stars:6, color:'#9fffb2' },
  { id:'indigo', slot:'trail', name:'Indigo trail', price:125, stars:9, color:'#a9a1ff' },
  { id:'signature', slot:'body', name:'Signature kart', free:true },
  { id:'toaster_turbo', slot:'body', name:'Toaster Turbo', price:130, native:true },
  { id:'milk_carton_buggy', slot:'body', name:'Milk Carton Buggy', price:145, stars:4, native:true },
  { id:'shopping_cart_cruiser', slot:'body', name:'Shopping-Cart Cruiser', price:160, stars:7, native:true },
  { id:'boba_cup_capsule', slot:'body', name:'Boba-Cup Capsule', price:180, stars:10, native:true },
];

export const starTotal = save => Object.values(save.stars).reduce((count, marks) =>
  count + marks.filter(Boolean).length, 0);
export function addStars(save, track, earned) {
  const previous = save.stars[track] ?? [false,false,false];
  save.stars[track] = previous.map((value,i) => value || !!earned[i]);
}

export function garageAvailable(save, item, native, paid) {
  return (!item.ribbon || save.breakfastRibbon) && (!item.kitchen || save.kitchenComplete) && (!item.native || native) && (!item.paid || paid) && starTotal(save) >= (item.stars ?? 0);
}

export function equipment(save, native, paid) {
  const equipped = {};
  for (const [slot,id] of Object.entries(save.equipped)) {
    const item = GARAGE.find(entry => entry.id === id && entry.slot === slot);
    if (item && garageAvailable(save,item,native,paid) && (item.free || item.paid || save.owned.includes(id))) {
      equipped[slot] = slot === 'body' ? item.id : item.color;
    }
  }
  return equipped;
}
