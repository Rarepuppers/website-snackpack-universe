export const RACERS = [
  { id:0, name:'Corgi-on-the-Cob', short:'Corgi', kart:'Corn-Cob Cruiser', model:'corn_cob_cruiser', archetype:'balanced', color:'#ffd478' },
  { id:1, name:'Belgian Waffle', short:'Waffle', kart:'Waffle-Iron Racer', model:'waffle_iron_racer', archetype:'drift', color:'#93bcff' },
  { id:2, name:'Bark-B-Q', short:'Bark', kart:'Grill-Box Roadster', model:'grill_box_roadster', archetype:'speed', color:'#fa9c72' },
  { id:3, name:'Booklava', short:'Booklava', kart:'Pastry-Box Buggy', model:'pastry_box_buggy', archetype:'drift', color:'#e0a86b' },
  { id:4, name:'Hop-Tart Bunny', short:'Hop-Tart', kart:'Soda-Can Dragster', model:'soda_can_dragster', archetype:'balanced', color:'#ef9bbc' },
  { id:5, name:'Honey Beats Bear', short:'Honey', kart:'Honey-Jar Monster Kart', model:'honey_jar_monster', archetype:'speed', color:'#fdc35c' },
  { id:6, name:'Sub-Zero Penguin', short:'Sub-Zero', kart:'Ice-Pop Sled', model:'ice_pop_sled', archetype:'drift', color:'#8edcf0' },
  { id:7, name:'Snack-Spector Raccoon', short:'Spector', kart:'Takeout-Box Speeder', model:'takeout_box_speeder', archetype:'speed', color:'#bb99df' },
  { id:8, name:'Corgi-on-the-Cob', short:'Corgi', kart:'Pretzel Roadster', model:'pretzel_roadster', archetype:'balanced', color:'#e59843', goal:{cup:0,stars:2} },
  { id:9, name:'Belgian Waffle', short:'Waffle', kart:'Jam Tart Drifter', model:'jam_tart_drifter', archetype:'drift', color:'#ed759a', goal:{cup:0,stars:5} },
  { id:10, name:'Hop-Tart Bunny', short:'Hop-Tart', kart:'Juice Box Jet', model:'juice_box_jet', archetype:'speed', color:'#80d976' },
  { id:11, name:'Honey Beats Bear', short:'Honey', kart:'Biscuit Buggy', model:'biscuit_buggy', archetype:'balanced', color:'#f6bc73' },
  { id:12, name:'Sub-Zero Penguin', short:'Sub-Zero', kart:'Sherbet Skidder', model:'sherbet_skidder', archetype:'drift', color:'#91e1ed', goal:{cup:1,stars:2} },
  { id:13, name:'Snack-Spector Raccoon', short:'Spector', kart:'Licorice Lightning', model:'licorice_lightning', archetype:'speed', color:'#f395c5', goal:{cup:2,stars:2} },
];

export const STARTER_RACERS = RACERS.slice(0, 2);
export const CUP_RIVALS = RACERS.slice(0, 8);
export const isFreeRacer = ({ id, goal }) => id < STARTER_RACERS.length || goal?.cup === 0;
export const freeRacers = RACERS.filter(isFreeRacer);
export const paidRacers = RACERS.filter(racer => !isFreeRacer(racer));
