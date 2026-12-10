export const SKIN_STARS = {
  classic:0, crumb:1, berry:2, mint:3, choc:4, sprinkle:5,
  honey:6, chilli:7, night:8, frost:12, toast:18, picnic:24,
  waffle:30, jam:36, rope:48, lime:60, lantern:75, pie:90, feast:108,
};
export const skinName = id => id === "golden" ? "Golden Vortex" : id[0].toUpperCase()+id.slice(1);
