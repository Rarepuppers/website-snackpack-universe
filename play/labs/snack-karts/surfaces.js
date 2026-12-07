const profile = (label, speed, acceleration, turn, slide, color) =>
  Object.freeze({ label, speed, acceleration, turn, slide, color });

export const SURFACES = Object.freeze({
  road: profile('Road', 1, 1, 1, 1, 0x625056),
  curb: profile('Kerb', 0.95, 0.94, 0.95, 1.1, 0xbc8765),
  packedDirt: profile('Packed dirt', 0.97, 0.91, 0.92, 1.19, 0xb68c56),
  dirt: profile('Dirt', 0.67, 0.63, 0.80, 1.32, 0xc99a63),
  crumbs: profile('Crumbs', 0.8, 0.82, 0.87, 1.2, 0xbf9065),
  milk: profile('Milk', 0.65, 0.72, 0.73, 1.4, 0xeee3cb),
  grass: profile('Grass', 0.72, 0.71, 0.83, 1.16, 0x80985e),
  gravel: profile('Gravel', 0.83, 0.78, 0.86, 1.32, 0xba9f78),
  water: profile('Water', 0.86, 0.80, 0.72, 1.5, 0x75b8c9),
  oil: profile('Oil', 0.91, 0.72, 0.42, 2.1, 0x50364e),
  ice: profile('Ice', 0.93, 0.76, 0.50, 1.9, 0xa2d9eb),
});

export function handling(surface, purpleBoost) {
  return purpleBoost ? SURFACES.road : SURFACES[surface] ?? SURFACES.road;
}
