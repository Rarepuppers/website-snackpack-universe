// Key by place and gag, since two props can share a model or a name.
// Lead with an easy-to-recognise landmark. Repeated requests cycle freely.
const clues = {
  'bakery-hills': {
    duckpond: 'Who has a whole pond to paddle in?',
    banner: 'Give the little flags between two poles a flutter.',
    pie: 'Is that pie cool enough to eat yet?',
    apples: 'Pick a snack from the basket of apples.',
    bell: 'Ring the bell to call everyone for pie.',
    tractor: 'Start the engine with the big back wheels.',
    sheep: 'Who brought a woolly coat to the fair?',
    pinwheel: 'Give the four little sails a spin.',
  },
  'honey-harbour': {
    gull: 'Which gull stole a chip near the jetty?',
    tide: 'Find the buoy bobbing by the jetty.',
    hive: 'Where do the bees rehearse their song?',
    sand: 'Which castle might wash away at high tide?',
    chair: 'Take a seat by the sandcastle.',
    shell: 'Hold a shell up to your ear.',
    'gull-two': 'Who is looking for chips below the lighthouse?',
    beacon: 'Help the boats home. Light the beacon!',
  },
  'chilli-ridge': {
    pepper: 'Find a little pepper growing in a pot.',
    drum: 'Give the cook-off a drumroll.',
    lantern: 'Light the lantern on its own stand.',
    kernels: 'Which popcorn cart is furthest right?',
    arch: 'Walk under a row of glowing lanterns.',
    pot: 'What is bubbling in the cooking pot?',
    cart: 'Try the popcorn cart closest to the bottom.',
    rocks: 'Find a face in the rocks.',
  },
  snackville: {
    letters: 'Where do you post a letter?',
    bells: 'Ring the bell on the bicycle.',
    flag: 'Raise the little flags for the parade.',
    pup: 'Which puppy hitched a ride on a cart?',
    cake: 'Count the layers on the party cake.',
    bin: 'Which bin rolls around on wheels?',
    fete: 'Try the game with three round targets.',
    band: 'Set the marching pace on the drum.',
  },
};

export function localSecrets(place, bounds, collected) {
  const {x0,x1,z0,z1} = bounds;
  const entries = [];
  for (const [id, clue] of Object.entries(clues[place.id] ?? {})) {
    if (collected.includes(id)) continue;
    const gag = place.gags.find(item => item.id === id);
    if (!gag) continue;
    const [,x,z] = gag.prop;
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    const area = (z < (z0+z1)/2 ? 'Upper' : 'Lower') + (x < (x0+x1)/2 ? ' left' : ' right');
    entries.push({id, clue, area, look:gag.prop[0]});
  }
  return entries;
}
