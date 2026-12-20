// Small route diagrams, drawn in the same direction as the actual table.
const plates = {
  bakery: `
    <path stroke="#ffa681" stroke-width="8" d="m17 34 20 11m46-11L63 45"/>
    <path d="M14 81 36 72M86 81 64 72" stroke="#7fe5df" stroke-width="7"/>
    <path d="M49 13 25 34 8 55 27 76 76 15" class="trail"/>
    <circle cx="76" cy="15" r="7"/><circle cx="24" cy="15" r="6"/>`,
  harbour: `
    <ellipse cx="51" cy="60" rx="23" ry="13" fill="#f28931" opacity=".75"/>
    <path d="M50 5 33 26" stroke="#f0b963" stroke-width="4"/>
    <path d="M17 35Q25 12 41 26L47 29 29 47Z"/><circle cx="40" cy="43" r="4"/>
    <path d="M69 11 44 34 84 71" class="trail"/><circle cx="84" cy="71" r="7"/>`,
  ridge: `
    <rect x="8" y="67" width="33" height="15" rx="5" fill="#ef7150"/>
    <path d="M14 67V57Q25 47 35 57V67Z"/>
    <path d="M24 51V16M78 14V52M65 62 37 31" class="trail"/>
    <circle cx="24" cy="14" r="6"/>
    <g stroke-width="5" fill="#16142e"><circle cx="78" cy="65" r="11" stroke="#f57356"/>
    <circle cx="34" cy="25" r="10" stroke="#f57356"/></g>`,
  cellar: `
    <path d="M13 15H87" stroke="#f9dcb0" stroke-width="4"/>
    <circle cx="24" cy="15" r="8"/><circle cx="76" cy="15" r="8"/>
    <path d="M14 12H34M66 12H86" stroke="#f68051" stroke-width="8"/>
    <circle cx="50" cy="56" r="22" fill="none" stroke="#8ecfcb" stroke-width="3"/>
    <path d="M24 53A27 27 0 0 1 65 33L64 25M65 33H55" class="trail"/>
    <circle cx="28" cy="56" r="6"/><circle cx="72" cy="56" r="6"/>`,
};

export function routePlate(world) {
  return `<svg viewBox="0 0 100 92" fill="#ffd16b" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${plates[world]}</svg>`;
}

export function recordEncore(save, id, run) {
  save.encores ??= {};
  const prev = save.encores[id] || { best: 0, cleared: false };
  save.encores[id] = {
    best: Math.max(prev.best, run.score),
    cleared: prev.cleared || run.outcome === 'won',
  };
  return prev;
}
