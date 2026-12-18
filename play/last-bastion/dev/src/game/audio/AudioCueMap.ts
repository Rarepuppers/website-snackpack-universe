import type { CombatEvent } from "../combat/CombatSimulation";
import type { WeaponId } from "../content/weaponCatalog";

/**
 * Stable combat event-to-cue IDs select approved production samples. The
 * synthesis parameters remain a fallback for unavailable samples.
 */
export interface AudioCue {
  id: string;
  frequencyHz: number;
  durationSeconds: number;
  /** 0..1, kept low so overlapping placeholder tones never clip. */
  volume: number;
  oscillator: OscillatorType;
  /** Optional pitch slide destination for simple falling/rising effects. */
  endFrequencyHz?: number;
}

const CUES: Readonly<Partial<Record<CombatEvent["type"], AudioCue>>> = Object.freeze({
  "weapon-fired": cue("rifle-fire", 720, 0.05, 0.05, "square", 520),
  "enemy-hit": cue("impact", 300, 0.05, 0.06, "triangle"),
  "bolt-impact": cue("bolt-impact", 470, 0.07, 0.07, "square", 240),
  "kit-activated": cue("kit-online", 330, 0.15, 0.08, "triangle", 880),
  "enemy-defeated": cue("alien-death", 240, 0.18, 0.09, "sawtooth", 90),
  explosion: cue("explosion", 130, 0.3, 0.12, "sawtooth", 45),
  "player-hit": cue("player-hit", 180, 0.22, 0.14, "square", 110),
  "player-shield-hit": cue("player-shield-hit", 780, 0.1, 0.08, "square", 420),
  "xp-collected": cue("xp", 900, 0.06, 0.05, "sine", 1250),
  "supply-chest-hit": cue("chest-hit", 340, 0.06, 0.07, "square", 220),
  "supply-chest-opened": cue("chest-open", 480, 0.22, 0.1, "sine", 880),
  "supply-chest-destroyed": cue("chest-destroyed", 220, 0.24, 0.11, "sawtooth", 90),
  "level-up": cue("level-up", 620, 0.34, 0.11, "sine", 1150),
  "egg-hatched": cue("hatch", 380, 0.2, 0.08, "triangle", 200),
  "slime-glob-fired": cue("glob", 420, 0.1, 0.06, "sine", 260),
  "slime-impact": cue("glob-impact", 220, 0.14, 0.07, "sine", 120),
  "chain-arc": cue("chain-arc", 1400, 0.06, 0.05, "sawtooth", 700),
  "elite-armour-hit": cue("armour-clank", 520, 0.07, 0.07, "square", 480),
  "ironhide-adapted": cue("ironhide-adapt", 310, 0.16, 0.09, "square", 170),
  "elite-reward-collected": cue("cache", 760, 0.24, 0.1, "sine", 1300),
  // Objective outcomes. The presenter draws these; without a cue the result is
  // visible only if the player happens to be looking at the right part of the
  // screen — and an Escort is most often lost while looking somewhere else.
  // Rising for a win, falling for a loss. Existing synth vocabulary, no new asset.
  "escort-objective-completed": cue("objective-complete", 520, 0.3, 0.1, "sine", 990),
  "deny-objective-completed": cue("objective-complete", 520, 0.3, 0.1, "sine", 990),
  "collect-objective-completed": cue("objective-complete", 520, 0.3, 0.1, "sine", 990),
  "escort-objective-failed": cue("objective-failed", 420, 0.34, 0.11, "sawtooth", 130),
  "deny-objective-failed": cue("objective-failed", 420, 0.34, 0.11, "sawtooth", 130),
  "collect-objective-failed": cue("objective-failed", 420, 0.34, 0.11, "sawtooth", 130),
  "collect-objective-picked-up": cue("objective-pickup", 680, 0.09, 0.06, "sine", 1020),
  "mini-boss-sweep": cue("sweep", 160, 0.24, 0.12, "sawtooth", 80),
  "mini-boss-shockwave": cue("shockwave", 100, 0.32, 0.13, "sawtooth", 40),
  "brood-cleave": cue("brood-cleave", 190, 0.2, 0.11, "sawtooth", 90),
  "brood-acid-volley": cue("brood-acid", 520, 0.14, 0.08, "sine", 250),
  "brood-eggs-laid": cue("brood-eggs", 310, 0.2, 0.08, "triangle", 180),
  "brood-swarm-rush": cue("brood-rush", 240, 0.34, 0.12, "sawtooth", 480),
  "corrupted-marine-warning": cue("marine-knife-warning", 540, 0.22, 0.07, "triangle", 760),
  "corrupted-marine-knife-fired": cue("marine-knife-throw", 880, 0.1, 0.07, "sawtooth", 330),
  "corrupted-marine-knife-impact": cue("marine-knife-impact", 260, 0.1, 0.08, "square", 120),
  "infected-survivor-rush": cue("survivor-rush", 220, 0.3, 0.1, "sawtooth", 420),
  "abomination-recovery": cue("abomination-recovery", 300, 0.18, 0.06, "triangle", 180),
  "abomination-slam-warning": cue("abomination-slam-warning", 150, 0.38, 0.09, "triangle", 85),
  "abomination-slam-impact": cue("abomination-slam-impact", 85, 0.34, 0.13, "sawtooth", 35),
  "ripper-sweep": cue("ripper-sweep", 210, 0.22, 0.1, "sawtooth", 80),
  "razor-scuttler-warning": cue("razor-warning", 520, 0.16, 0.07, "triangle", 760),
  "razor-scuttler-dash": cue("razor-dash", 680, 0.14, 0.08, "sawtooth", 240),
  "razor-scuttler-impact": cue("razor-impact", 220, 0.16, 0.09, "square", 90),
  "quillback-volley": cue("quillback-volley", 680, 0.12, 0.08, "square", 260),
  "quillback-spike-impact": cue("quill-impact", 420, 0.07, 0.05, "triangle", 180),
  "spinewheel-windup": cue("spinewheel-windup", 360, 0.18, 0.07, "triangle", 620),
  "spinewheel-bounce": cue("spinewheel-bounce", 190, 0.12, 0.09, "square", 110),
  "spinewheel-hit": cue("spinewheel-hit", 120, 0.2, 0.11, "sawtooth", 55),
  "spinewheel-recovery": cue("spinewheel-recovery", 500, 0.18, 0.06, "sine", 260),
  "tether-bloom-windup": cue("tether-warning", 440, 0.2, 0.06, "sine", 680),
  "tether-bloom-latched": cue("tether-latched", 260, 0.22, 0.08, "triangle", 520),
  "tether-bloom-broken": cue("tether-break", 720, 0.12, 0.07, "square", 280),
  "tether-bloom-released": cue("tether-release", 310, 0.16, 0.05, "sine", 180),
  "bastion-eater-phase": cue("bastion-phase", 120, 0.48, 0.13, "sawtooth", 420),
  "bastion-eater-claw-warning": cue("bastion-claw-warning", 260, 0.28, 0.08, "triangle", 520),
  "bastion-eater-claw-strike": cue("bastion-claw", 105, 0.3, 0.13, "sawtooth", 45),
  "bastion-eater-charge": cue("bastion-charge", 160, 0.38, 0.12, "square", 70),
  "bastion-eater-tendril": cue("bastion-tendril", 340, 0.3, 0.09, "sine", 120),
  "bastion-eater-eggs": cue("bastion-brood", 280, 0.32, 0.09, "triangle", 150),
  "bastion-eater-breach": cue("bastion-breach", 90, 0.44, 0.13, "sawtooth", 35),
  "bastion-eater-vault": cue("victory-vault", 420, 0.8, 0.12, "sine", 1080),
  "choir-voice-collapsed": cue("choir-collapse", 520, 0.32, 0.1, "sine", 180),
  "choir-merged": cue("choir-merge", 180, 0.55, 0.12, "sawtooth", 720),
  "choir-pulse-warning": cue("choir-warning", 640, 0.24, 0.07, "sine", 920),
  "choir-pulse": cue("choir-pulse", 140, 0.34, 0.12, "triangle", 55),
  "choir-flood-hit": cue("choir-flood", 110, 0.14, 0.07, "sine", 70),
  "sovereign-fabrication-warning": cue("sovereign-warning", 320, 0.28, 0.08, "square", 620),
  "sovereign-fabricated": cue("sovereign-fabricated", 220, 0.34, 0.11, "square", 760),
  "obstacle-destroyed": cue("cover-break", 150, 0.26, 0.11, "square", 60),
  "status-applied": cue("status", 980, 0.12, 0.07, "triangle", 660),
  "powerup-collected": cue("powerup", 540, 0.26, 0.1, "sine", 1080),
  "warp-arrival": cue("warp", 1200, 0.18, 0.08, "sine", 300),
  "ultimate-fired": cue("ultimate", 320, 0.4, 0.13, "sawtooth", 640),
  "fence-activated": cue("fence-on", 220, 0.3, 0.1, "square", 880),
});

/** Roll/dodge feedback is driven by hero state, not a combat event. */
export const EVASIVE_MOVE_CUE: Readonly<AudioCue> = cue("dodge", 460, 0.1, 0.06, "sine", 700);
/** Defeat transition feedback; hero-aware production selection may override it. */
export const HERO_DEATH_CUE: Readonly<AudioCue> = cue("hero-death", 190, 0.42, 0.11, "sawtooth", 55);
/**
 * Medkit/chest heal feedback. Not wired through `cueForEvent`: `player-healed`
 * also fires on every passive regen tick, and that must stay silent so the
 * cue reads as "you picked something up", not a metronome.
 */
export const MEDKIT_HEAL_CUE: Readonly<AudioCue> = cue("heal", 560, 0.16, 0.09, "sine", 940);
/** UI confirm for decision buttons. */
export const UI_CONFIRM_CUE: Readonly<AudioCue> = cue("ui-confirm", 660, 0.09, 0.07, "sine", 880);

export function cueForEvent(eventType: CombatEvent["type"]): AudioCue | null {
  return CUES[eventType] ?? null;
}

const WEAPON_CUES: Readonly<Record<WeaponId, AudioCue>> = Object.freeze({
  "bastion-service-rifle": cue("service-rifle-fire", 720, 0.05, 0.05, "square", 520),
  "marauder-ar": cue("marauder-ar-fire", 610, 0.06, 0.06, "square", 390),
  scattergun: cue("scattergun-fire", 210, 0.12, 0.09, "sawtooth", 95),
  "needle-storm": cue("needle-storm-fire", 406, 0.12, 0.06, "triangle", 141),
  "cinder-fan": cue("cinder-fan-fire", 190, 0.12, 0.06, "triangle", 75),
  "arc-carbine": cue("arc-carbine-fire", 1250, 0.08, 0.06, "sawtooth", 620),
  "cold-snap": cue("cold-snap-fire", 586, 0.12, 0.06, "triangle", 196),
  "ion-net": cue("ion-net-fire", 370, 0.12, 0.06, "triangle", 130),
  "patrol-blade": cue("patrol-blade-swing", 440, 0.14, 0.07, "triangle", 120),
  "bolt-carbine": cue("bolt-carbine-fire", 880, 0.11, 0.08, "square", 360),
  "sunray": cue("sunray-fire", 694, 0.12, 0.06, "triangle", 229),
  "pulse-driver": cue("pulse-driver-fire", 514, 0.12, 0.06, "triangle", 174),
  "ice-pick": cue("ice-pick-fire", 226, 0.12, 0.06, "triangle", 86),
  "bulwark-rotary-cannon": cue("bulwark-rotary-fire", 190, 0.045, 0.045, "square", 145),
  "grenade-tube": cue("grenade-tube-fire", 170, 0.16, 0.08, "triangle", 80),
  "thunderhead": cue("thunderhead-fire", 658, 0.12, 0.06, "triangle", 218),
  "caustic-shell": cue("caustic-shell-fire", 550, 0.12, 0.06, "triangle", 185),
  "bunker-buster": cue("bunker-buster-fire", 442, 0.12, 0.06, "triangle", 152),
  "cryo-mortar": cue("cryo-mortar-fire", 334, 0.12, 0.06, "triangle", 119),
  "injector-carbine": cue("injector-carbine-fire", 630, 0.07, 0.05, "square", 410),
  railspike: cue("railspike-fire", 140, 0.26, 0.13, "sawtooth", 50),
  "flechette-rail": cue("flechette-rail-fire", 622, 0.12, 0.06, "triangle", 207),
  "fission-lance": cue("fission-lance-fire", 262, 0.12, 0.06, "triangle", 97),
  "seeker-swarm": cue("seeker-swarm-fire", 900, 0.09, 0.06, "sine", 1400),
  "storm-chaser": cue("storm-chaser-fire", 730, 0.12, 0.06, "triangle", 240),
  "torchline": cue("torchline-fire", 195, 0.12, 0.06, "triangle", 240),
  "frostbite-array": cue("frostbite-array-fire", 224, 0.12, 0.06, "triangle", 240),
  "shock-web": cue("shock-web-fire", 253, 0.12, 0.06, "triangle", 240),
  "basilisk": cue("basilisk-fire", 282, 0.12, 0.06, "triangle", 240),
  "meteor-rack": cue("meteor-rack-fire", 311, 0.12, 0.06, "triangle", 240),
  "concussion-drum": cue("concussion-drum-fire", 340, 0.12, 0.06, "triangle", 240),
  "glacier-drill": cue("glacier-drill-fire", 369, 0.12, 0.06, "triangle", 240),
  "breach-pistol": cue("breach-pistol-fire", 398, 0.12, 0.06, "triangle", 240),
  "hive-cloud": cue("hive-cloud-fire", 427, 0.12, 0.06, "triangle", 240),
  "solstice": cue("solstice-fire", 456, 0.12, 0.06, "triangle", 240),
  "voltage-driver": cue("voltage-driver-fire", 485, 0.12, 0.06, "triangle", 240),
  "needle-choir": cue("needle-choir-fire", 514, 0.12, 0.06, "triangle", 240),
  "spore-mine": cue("spore-mine-fire", 543, 0.12, 0.06, "triangle", 240),
  "frost-wasp": cue("frost-wasp-fire", 572, 0.12, 0.06, "triangle", 240),
  "arc-saw": cue("arc-saw-fire", 601, 0.12, 0.06, "triangle", 240),
  "sun-wheel": cue("sun-wheel-fire", 630, 0.12, 0.06, "triangle", 240),
  "winter-axe": cue("winter-axe-fire", 659, 0.12, 0.06, "triangle", 240),
  "venom-shiv": cue("venom-shiv-fire", 688, 0.12, 0.06, "triangle", 240),
  "thunder-pike": cue("thunder-pike-fire", 717, 0.12, 0.06, "triangle", 240),
  "reactor-vent": cue("reactor-vent-fire", 746, 0.12, 0.06, "triangle", 240),
  "polar-beam": cue("polar-beam-fire", 775, 0.12, 0.06, "triangle", 240),
  "shard-battery": cue("shard-battery-fire", 804, 0.12, 0.06, "triangle", 240),
  "wisp-battery": cue("wisp-battery-fire", 478, 0.12, 0.06, "triangle", 163),
  "brood-dart": cue("brood-dart-fire", 298, 0.12, 0.06, "triangle", 108),
  "cryo-lance": cue("cryo-lance-beam", 320, 0.05, 0.05, "sine", 340),
  "tesla-coil": cue("tesla-coil-arc", 1400, 0.07, 0.07, "sawtooth", 2200),
  flamethrower: cue("flamethrower-jet", 130, 0.09, 0.08, "sawtooth", 90),
  sawblade: cue("sawblade-spin", 210, 0.04, 0.05, "sawtooth", 240),
  "event-horizon": cue("event-horizon-charge", 90, 0.4, 0.16, "sine", 40),
  // Close-quarters family: short, dry, percussive — they should read as
  // contact rather than discharge.
  "combat-knife": cue("combat-knife-thrust", 520, 0.06, 0.05, "triangle", 300),
  machete: cue("machete-swing", 380, 0.13, 0.07, "triangle", 140),
  "fire-axe": cue("fire-axe-chop", 240, 0.18, 0.09, "sawtooth", 110),
  "shock-baton": cue("shock-baton-jab", 1100, 0.08, 0.06, "sawtooth", 1700),
  "breaching-maul": cue("breaching-maul-slam", 110, 0.28, 0.14, "square", 60),
  "plasma-saber": cue("plasma-saber-arc", 660, 0.12, 0.07, "sine", 900),
  // Elemental balance pass: toxic reads wet and low, cryo reads glassy and
  // high. Distinct cue ids are required — `AudioCueMap.test.ts` asserts it.
  "corrosive-lobber": cue("corrosive-lobber-lob", 200, 0.15, 0.08, "triangle", 90),
  "scourge-repeater": cue("scourge-repeater-spit", 480, 0.07, 0.05, "sawtooth", 260),
  "bile-lance": cue("bile-lance-jet", 160, 0.08, 0.07, "sawtooth", 120),
  "rime-cleaver": cue("rime-cleaver-swing", 820, 0.13, 0.07, "sine", 460),
  // Added 8 Aug 2026 with the Tier 1 hole-filling weapons. Synth cues until
  // audio batch S-series covers them; each borrows the profile of the closest
  // existing weapon of the same attack pattern.
  emberlance: cue("emberlance-lob", 220, 0.16, 0.09, "triangle", 110),
  "storm-coil-beam": cue("storm-coil-arc", 340, 0.08, 0.06, "sawtooth", 260),
  "blight-scythe": cue("blight-scythe-swing", 700, 0.12, 0.07, "sine", 400),
  "hoarfrost-scatter": cue("hoarfrost-scatter-burst", 540, 0.11, 0.08, "triangle", 240),
  "glacier-ward": cue("glacier-ward-chill", 1500, 0.09, 0.06, "sine", 1900),
  "tether-harpoon": cue("tether-harpoon-launch", 300, 0.12, 0.08, "square", 150),
  // The plant, not the stake's own shots: a short mechanical thunk.
  "sentry-stake": cue("sentry-stake-plant", 250, 0.14, 0.09, "square", 420),
  "auxiliary-drone": cue("auxiliary-drone-shot", 1180, 0.07, 0.05, "sine", 760),
});

export function cueForCombatEvent(event: CombatEvent): AudioCue | null {
  if (event.type === "enemy-defeated") {
    if (["scrap-skitterer","arc-warden","cyborg-reclaimer","assembly-prime","foundry-sovereign"].includes(event.enemyType))
      return cue("machine-collapse", 740, 0.22, 0.06, "triangle", 76);
    if (event.enemyType === "the-choir") return cue("choir-silence", 930, 0.7, 0.1, "sine", 110);
    if (event.enemyType === "bastion-eater") return cue("gate-clear", 190, 0.7, 0.1, "triangle", 48);
  }
  return event.type === "weapon-fired" ? WEAPON_CUES[event.weaponId] : cueForEvent(event.type);
}

export function cueForWeaponId(weaponId: WeaponId): AudioCue {
  return WEAPON_CUES[weaponId];
}

function cue(
  id: string,
  frequencyHz: number,
  durationSeconds: number,
  volume: number,
  oscillator: OscillatorType,
  endFrequencyHz?: number,
): AudioCue {
  return Object.freeze({ id, frequencyHz, durationSeconds, volume, oscillator, endFrequencyHz });
}
