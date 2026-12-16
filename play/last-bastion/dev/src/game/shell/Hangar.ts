import { ROSTER } from "./ScreenFlow";
import { heroDefinition, isHeroId } from "../hero/HeroCatalog";
import type { GameProgress } from "../save/LocalSaveStore";
import { isHeroDeploymentUnlocked } from "../progression/ArmoryProgression";

export function openHangar(progress: GameProgress, station: (id: string) => void): void {
  if (document.querySelector(".convoy-hangar")) return;
  const dialog = document.createElement("dialog");
  dialog.className = "convoy-hangar";
  dialog.setAttribute("aria-label","Convoy headquarters");
  dialog.innerHTML = '<header><div><small>BASTION   /   OPERATIONS</small><h2>Convoy hangar</h2></div><button type="button">Back</button></header><section></section><p aria-live="polite"></p><footer></footer>';
  dialog.querySelector("button")!.onclick = () => dialog.close();
  const bay = dialog.querySelector("section")!;
  const detail = dialog.querySelector("p")!;
  const footer = dialog.querySelector("footer")!;
  const practice = document.createElement("button");
  footer.append(practice);
  ROSTER.forEach(({id,name}, index) => {
    if (!isHeroId(id)) return;
    const hero = heroDefinition(id);
    const card = document.createElement("button");
    card.innerHTML = "<i></i><b></b><small></small>";
    card.querySelector("i")!.style.backgroundPositionX = index * 25 + "%";
    card.querySelector("b")!.textContent = name;
    card.querySelector("small")!.textContent = progress.veteranSuits?.includes(id) ? "VETERAN" :
      isHeroDeploymentUnlocked(id,progress.purchasedArmoryNodeIds) ? "READY" : "TRAINING ONLY";
    card.onclick = () => {
      for (const item of bay.children) item.setAttribute("aria-pressed",String(item === card));
      detail.textContent = hero.passive.name + "   /   " + hero.passive.description + "   •   " + hero.ultimate.name + "   /   " + hero.ultimate.description;
      practice.textContent = "Practice • " + name;
      practice.onclick = () => { location.href = "?screen=game&practice=1&hero=" + id + "&theme=bastion-standard"; };
    };
    bay.append(card);
    if (!index) card.click();
  });
  for (const [id,label] of [["armory","Armory"],["records","Records"],["codex","Codex"]] as const) {
    const button = document.createElement("button");
    button.textContent = label;
    button.onclick = () => { dialog.close(); station(id); };
    footer.append(button);
  }
  const note = document.createElement("small");
  note.textContent = "Practice uses the signature loadout. No rewards or records. Win a real run to unlock its veteran finish.";
  dialog.append(note);
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  bay.querySelector("button")?.focus();
}

export function hangarPad(index: number): boolean {
  const dialog = document.querySelector<HTMLDialogElement>(".convoy-hangar[open]");
  if (!dialog) return false;
  const buttons = Array.from(dialog.querySelectorAll("button"));
  const focus = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (index === 1) dialog.close();
  if (index === 0) buttons[focus]?.click();
  if ([12,13,14,15].includes(index)) {
    const step = index === 12 || index === 14 ? -1 : 1;
    buttons[(focus + buttons.length + step) % buttons.length]?.focus();
  }
  return true;
}
