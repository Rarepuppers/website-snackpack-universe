// Each region has six possible distress calls. Their survivors travel with the fleet.
const crew = [
  ["engineer", "Inez", "A mechanic recovers 8 extra scrap after each victory."],
  ["clinic", "Sato", "A field surgeon restores 1 HP after every victory."],
  ["signals", "Juno", "A signal officer reveals the hidden rescue stop."],
  ["quartermaster", "Pax", "The quartermaster discounts weapon tuning."],
  ["biologist", "Asha", "The biologist contributes two samples."],
  ["gunner", "Finch", "The gunner adds a battery to the defence grid."],
] as const;
const calls = [
  ["The freight lift", "Inez has welded a nursery into a freight lift. The doors only open from outside."],
  ["White flag", "A surgical tent flashes an old surrender code. The Fallen know it too."],
  ["The school band", "Children tap their coordinates down a copper wire. The signal is getting quieter."],
  ["Dry dock", "Dockhands cling to the spine of an unfinished carrier. Cutting it loose will wake the nest."],
  ["Red rain", "Farm workers shelter beneath glass stained red by the first spores."],
  ["Six shots", "A militia unit has six rounds left. There are twelve people in the cellar."],
  [
    "Dead man's switch",
    "An engineer holds the breaker that keeps the sentry guns from firing on the convoy.",
  ],
  ["No insignia", "Deserters have been treating both sides in a sealed ammunition bunker."],
  [
    "False sunrise",
    "A captured searchlight paints a safe lane through the mines. Someone has to stay behind.",
  ],
  ["Paper orders", "A supply train is still waiting for a commander who died on the first day."],
  ["The last witness", "A pathologist has found something moving inside the officers’ identity tags."],
  ["No ceasefire", "The battery crew have barricaded themselves inside a gun pointed at the gate."],
  ["Black ice", "A relay repair crew is marooned on a drifting slab of frozen coolant."],
  ["Sleepers", "A backup incubator has power for one more hour. The patients are still dreaming."],
  ["Echo station", "The operator has been answering distress calls for eleven days without relief."],
  ["Ice road", "A broken crawler blocks the last pass. Its cargo bay is full of stowaways."],
  ["Clear water", "A drilling team found clean water under the ice. Something found them first."],
  ["Snow blind", "Two scouts are guiding the lost by firing tracers through the whiteout."],
  ["Lockout", "Machinists are trapped in an assembly line that no longer recognises its stop command."],
  ["The furnace ward", "Heatstroke patients are being carried across an exposed gantry."],
  [
    "Shift change",
    "A warning siren sounds every time the drones switch shifts. A technician is hiding in the horn.",
  ],
  ["Last shipment", "A crane operator is lifting a container of refugees over the smelter."],
  ["Living steel", "A metallurgist has grown a sample that recoils from human touch."],
  ["Recoil", "A test crew aims a prototype railgun at their own factory. The weapon is wired to the door."],
  ["Air gap", "A maintenance team cut the network by hand. Their sealed room is running out of air."],
  ["Patient zero", "The first patient remembers all the names the Brood took. A medic refuses to leave her."],
  [
    "Black box",
    "An analyst can reconstruct the first transmission if someone retrieves his hearing implant.",
  ],
  ["Lost property", "The lab’s evidence vault holds the belongings of everyone listed as missing."],
  [
    "Control group",
    "A dozen volunteers never received the treatment. They may be the only uninfected people here.",
  ],
  ["Wrong uniform", "Security officers removed their armour when it began to move without them."],
  ["Silt pump", "The pump station is sinking. A repair crew is still trying to fill the last tanker."],
  ["Breathing room", "A field surgeon shares one respirator among three families."],
  ["Drift beacon", "A relay mast on a stranded barge is sending a warning in your own voice."],
  ["The toll", "Fuel merchants ask for a berth on the fleet in exchange for opening the pipeline."],
  ["Green tide", "A botanist found a moss that filters the spores. The marsh is swallowing her shelter."],
  ["Last match", "A demolition team waits beside a leaking tank. Their detonator has stopped answering."],
  ["Skin of the ship", "Engineers have carved a refuge into a wreck the Hive is slowly digesting."],
  ["Second pulse", "The medic hears two heartbeats in each survivor. One stops when the Choir sings."],
  ["Counterpoint", "A radio operator has learned to hide human voices between the notes of the Choir."],
  ["The collectors", "A salvage party is pulling identity discs from the nest walls. Some are still warm."],
  ["The quiet clutch", "A scientist has isolated eggs that refuse the collective signal."],
  ["Friendly fire", "The Hive has learned your recognition codes. A gun crew is using hand signals instead."],
  ["Launch clamps", "A technician can release the last shuttle manually. The clamps are outside the shield."],
  ["Triage", "The hospital barge cannot launch while its docking tunnel is crowded with patients."],
  [
    "Home frequency",
    "An operator hears a colony everyone thought lost. They are asking for the gate to stay open.",
  ],
  ["Cargo limit", "A freighter has enough room for the last district if its munitions are dumped."],
  ["The antidote", "A lab team has one working dose. The gate can broadcast its pattern across the network."],
  ["Rear guard", "The last gun crew reports that every ship has cleared the perimeter except theirs."],
] as const;
export function dispatch(sector: number, seed: number) {
  const i = (seed + sector * 5) % 6;
  const [title, text] = calls[sector * 6 + i]!;
  const [flag, name, benefit] = crew[i]!;
  return { title, text, flag, name, benefit };
}
export const missions = {
  Combat: "Clear the approach. Recover supplies and XP.",
  Horde: "Survive the timer. Earn 45 bonus scrap.",
  Champion: "Hunt a named elite for a relic and 3 research.",
  Boss: "Defeat the sector guardian. Earn a core and tune the lead weapon.",
  Elite: "Break the patrol. Recover a relic.",
  "Mini-boss": "Kill the heavy contact for a relic.",
  Escort: "Protect the transport for 10 evacuees.",
  Rescue: "Escort survivors. Bring 10 aboard.",
  Defence: "Deny the channel. Restore a defence battery.",
  Liberation: "Clear the works for a specialist shop and a battery.",
  Salvage: "Collect the cargo for a sample and 55 bonus scrap.",
};
