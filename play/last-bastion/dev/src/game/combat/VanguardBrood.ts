/** Frame order matches render-vanguard.py. Variants inherit the parent species' drops and bestiary credit. */
export const brood = [
  ["Ravager","Sidestep its short burst of speed."],
  ["Lurker","Watch the dust ring. It dives before a fast approach."],
  ["Spitter","Slip through gaps in its three-way acid fan."],
  ["Brute","A straight rush locks onto your last position."],
  ["Stalker","Circles at midrange before closing from the side."],
  ["Broodmother","Destroy the nest carrier before it hatches a pair."],
  ["Leaper","Move away from its landing line during the wind-up."],
  ["Parasite","Break contact to clear its slowing field."],
  ["Shielder","Break its shield before it refreshes nearby allies."],
  ["Screamer","Interrupt the call before its neighbours accelerate."],
  ["Mortar Beast","Leave the marked impact point before the acid lands."],
  ["Hunter Drone","Orbits while firing paired needles."],
  ["Reflector","Its bright shell absorbs most damage during the wind-up."],
  ["Tunnel Worm","It dives, then surges along the marked path."],
  ["Corrupted Sniper","Break the sight line when the red laser appears."],
  ["Exploder","Leave the orange circle before it ruptures."],
] as const;

export function broodIndex(seed:number,id:number,wave:number) {
  return ((seed>>>0)+Math.floor(id/11)*7+wave*3)%brood.length;
}
