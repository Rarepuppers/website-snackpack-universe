export const CUPS = [
  { id:'kitchen', name:'Kitchen Counter Cup', tracks:['breakfast-dash','sink-spiral','toaster-alley','stovetop-circuit'] },
  { id:'picnic', name:'Picnic Cup', tracks:['checkered-meadow','watermelon-canyon','ant-hill-expressway','fountain-plaza'] },
  { id:'midnight', name:'Midnight Cup', tracks:['aisle-4-sprint','slushie-freeze','snack-shelf-ascent','checkout-blitz'] },
];
export const TRACK_NAMES = {
  'breakfast-dash':'Breakfast Dash','sink-spiral':'Sink Spiral','toaster-alley':'Toaster Alley','stovetop-circuit':'Stovetop Circuit',
  'checkered-meadow':'Checkered Meadow','watermelon-canyon':'Watermelon Canyon','ant-hill-expressway':'Ant Hill Expressway',
  'fountain-plaza':'Fountain Plaza','aisle-4-sprint':'Aisle 4 Sprint','slushie-freeze':'Slushie Freeze',
  'snack-shelf-ascent':'Snack Shelf Ascent','checkout-blitz':'Checkout Blitz',
};
const EPOCH = Date.UTC(2026, 11, 7);
export const edition = () => globalThis.snackKartsEdition === 'native' ? 'native' : 'web';
export const dailyDay = (now = Date.now()) => Math.floor((now-EPOCH)/86400000);
export function dailyTrack(day, native) {
  const ids = (native ? CUPS : CUPS.slice(0,1)).flatMap(cup => cup.tracks);
  return ids[((day % ids.length) + ids.length) % ids.length];
}

export function canEnter({ native, paid, mode, cup, track, day, raceClass, racer, gold }) {
  if (!native && (cup !== 0 || racer > 1)) return false;
  if (racer > 1 && !paid) return false;
  if (raceClass !== '100' && (!paid || !gold || mode === 'daily')) return false;
  if (mode === 'daily') return track === dailyTrack(day, native);
  return cup === 0 || paid;
}
