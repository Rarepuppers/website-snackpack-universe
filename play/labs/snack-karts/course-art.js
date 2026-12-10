import * as T from './vendor/three.module.min.js';

// Distances are lap fractions from the start grid. Each setting has a
// near-grid silhouette and separate points of interest deeper in the lap.
export const COURSE_ART = {
  lunchbox: { ground: 'gingham', colors: [0x77998b, 0x527b75], edge: 0xf0d292,
    hero: [.032, 1, 1.7], details: [[.38,-1,'landmark_lunchbox',1.25], [.71,1,'prop_cookie',2]] },
  breakfast: { ground: 'maple', colors: [0xc99767, 0xaa6e46], edge: 0xf5dfae,
    hero: [.026, 1, 1.35], details: [[.22,1,'prop_butter',1.75], [.73,-1,'prop_crumb_b',1.8]],
    scenery: [
      { fraction:.150, side:1, model:'scenery_bakery_pit', scale:1.6 },
      { fraction:.415, side:1, model:'scenery_bakery_board', scale:1.55 },
      { fraction:.72, side:1, model:'scenery_bakery_shelf', scale:1.95, setback:6, highOnly:true },
    ] },
  sink: { ground: 'tile', colors: [0xa8b4ab, 0x82958e], edge: 0xc7eca9,
    hero: [.033, -1, 1.35], details: [[.24,1,'prop_sponge',1.7], [.66,-1,'prop_bowl',1.75]] },
  toaster: { ground: 'maple', colors: [0xb98451, 0x946036], edge: 0xf8c665,
    hero: [.045, 1, 1.4], details: [[.28,1,'prop_loaf',1.8], [.69,-1,'prop_crumb_b',1.7]] },
  stove: { ground: 'enamel', colors: [0x777283, 0x505061], edge: 0xc7c9bb,
    hero: [.038, 1, 1.3], details: [[.29,-1,'prop_pan',2.4], [.69,1,'prop_teapot',1.8]] },
  picnic: { ground: 'gingham', colors: [0xb3906c, 0x815b59], edge: 0xf7dbb4,
    hero: [.030, 1, 1.35], details: [[.30,1,'prop_plate',2.3], [.68,-1,'prop_picnic',2.4]] },
  melon: { ground: 'grass', colors: [0x779552, 0x5c743f], edge: 0xdce298,
    hero: [.033, -1, 1.5], details: [[.25,1,'prop_melon',2.15], [.66,-1,'prop_melon',2.4]] },
  ant: { ground: 'soil', colors: [0xb39461, 0x9c744e], edge: 0xd2dc9b,
    hero: [.037, -1, 1.45], details: [[.35,-1,'prop_ant_hill',1.8], [.72,1,'prop_sandwich',2.1]] },
  fountain: { ground: 'tile', colors: [0x8aaba0, 0x62837f], edge: 0xe0dfbc,
    hero: [.029, 1, 1.32], details: [[.41,-1,'prop_fountain',2.05], [.74,1,'prop_plate',2.05]] },
  market: { ground: 'market', colors: [0x746987, 0x5c526e], edge: 0xedd8a3,
    hero: [.033, 1, 1.55], details: [[.27,-1,'prop_market_shelf',2.1], [.74,1,'prop_basket',2.15]] },
  freezer: { ground: 'tile', colors: [0x8da7bb, 0x5e7991], edge: 0xbfebf7,
    hero: [.034, -1, 1.5], details: [[.38,1,'prop_slushie',2.1], [.68,-1,'prop_basket',2.1]] },
  shelf: { ground: 'market', colors: [0x867487, 0x625672], edge: 0xe9b986,
    hero: [.040, 1, 1.40], details: [[.31,1,'prop_market_shelf',2.5], [.67,-1,'prop_basket',2.1]] },
  checkout: { ground: 'market', colors: [0x816c88, 0x624c67], edge: 0xf0ab83,
    hero: [.032, -1, 1.55], details: [[.29,-1,'prop_checkout',2.1], [.68,1,'prop_checkout',2.1]],
    scenery: [
      { fraction:.129, side:1, model:'scenery_checkout_crew', scale:1.65 },
      { fraction:.45, side:-1, model:'scenery_checkout_display', scale:1.75 },
      { fraction:.76, side:1, model:'scenery_checkout_windows', scale:2.05, setback:6, highOnly:true },
    ] },
};

const SIZE = 64;
const PATTERNS = {
  maple: (x, y) => y % 16 === 0 ? .82 : .13 + .09 * Math.sin(y * 1.4 + Math.sin(x * Math.PI / 32) * 1.4),
  tile: (x, y) => x % 32 < 2 || y % 32 < 2 ? .9 : ((x >> 5) + (y >> 5)) % 2 * .19,
  enamel: (x, y) => x % 16 === 0 && y % 16 === 0 ? .64 : .05,
  gingham: (x, y) => .08 + ((x >> 5) + (y >> 5)) * .34 + ((x + y) % 4 === 0 ? .12 : 0),
  grass: (x, y) => (x * 17 + y * 29 + x * y * 11) % 13 < 2 ? .70 : .12,
  soil: (x, y) => (x * 7 + y * 31 + x * y * 13) % 19 < 3 ? .54 : .05,
  market: (x, y) => y % 32 < 2 || (x + (y >= 32 ? 16 : 0)) % 32 < 2 ? .71 : .1,
};

export function tabletop(art, low) {
  const paint = new T.Color(art.colors[0]);
  const material = new T.MeshStandardMaterial({ color: paint, roughness: 0.88 });
  if (!low) {
    const pixels = new Uint8Array(SIZE * SIZE * 4);
    const pattern = PATTERNS[art.ground];
    const base = new T.Color(art.colors[0]).convertLinearToSRGB();
    const accent = new T.Color(art.colors[1]).convertLinearToSRGB();
    const mix = new T.Color();
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        mix.lerpColors(base, accent, pattern(x, y));
        pixels.set([mix.r*255, mix.g*255, mix.b*255, 255], (y*SIZE+x)*4);
      }
    }
    const map = new T.DataTexture(pixels, SIZE, SIZE);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(14, 14);
    map.generateMipmaps = true;
    map.magFilter = T.LinearFilter;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.needsUpdate = true;
    material.map = map;
    material.color.set(0xffffff);
  }
  const mesh = new T.Mesh(new T.BoxGeometry(105, 1.4, 106), material);
  mesh.position.y = -0.83;
  mesh.userData.owned = true;
  return mesh;
}
