import type { LocalSaveStore } from "../save/LocalSaveStore";
import {
  crossings,
  berths,
  ferryCount,
  ferryGuardian,
  key,
  stock,
  read,
  start,
  regions,
  sortie,
  champion,
  champions,
  levels,
  modes,
  missions,
  currentCall,
  signal,
  chart,
  directive,
  commission,
  week,
  weekRule,
  retry,
  type Contract,
  chooseEvent,
  service,
  finish,
  sets,
  finales,
  routes,
  campaign,
  schedule,
  lengthOf,
  type Mode,
  type Run,
  type Mission,
} from "./Campaign";
import { insignia } from "../ui/ReforgedIcons";
import { isHeroDeploymentUnlocked } from "../progression/ArmoryProgression";
import { WEAPON_CATALOG as guns, type WeaponId } from "../content/weaponCatalog";
import { relicById, artifactById } from "../content/relicCatalog";
import { itemById } from "../content/itemCatalog";
import { evolutions } from "../content/Ascendancy";
import { queueSync } from "../save/ArcadeSave";
import "./bridge.css";

const pilots = {
  marine: "A former dock guard. The families at Pier Nine still call him by his first name.",
  scout: "The courier who mapped a path through the Hive. The Choir remembers her footsteps.",
  medic: "A quarantine surgeon carrying the last uncontaminated blood samples.",
  assault: "The gunner who stayed behind when the outer batteries fell.",
  tactician: "One of the engineers who taught the Foundry to tell friend from foe.",
};
const journals = {
  marine:
    "Pier Nine · A child returned my old brass key. Her family kept it through four evacuations. I promised to open the gate myself.",
  scout:
    "Hive courier · The Choir learned my stride. I broke the rhythm with a dash and heard a thousand feet miss a step.",
  medic:
    "Ward six · Sato found the first clean blood sample in a patient we had already written off. I crossed out the red tag.",
  assault: "Gun line · We left the battery charged. When the fleet called back, the hills answered for us.",
  tactician: "Foundry key · I taught the presses to recognise a human hand. Today one stopped for a child.",
};
const descriptions: Record<Mode, string> = {
  "Night Ferry":
    "Four crews are stranded. At each stop, rescue ten people or refit your weapons and hull. Beat the guardian with all four crews to earn the Dawn livery.",
  Campaign: "Escort the evacuation through eight sectors. Your choices decide who reaches the gate.",
  "Long Drop": "20 waves. Prepare for hordes, champions and a major contact every tenth wave.",
  Weekly: "A shared ten-wave operation. New chart each Monday UTC. Ranked enemies return fire.",
  "Boss Rush": "Face all eight guardians in sequence. Recover and upgrade between encounters.",
  Ironman: "One convoy. Leaving an active battle costs the run. Safe to pause between stops.",
  Custom: "Choose your starting weapon, battlefield, threat and operation length.",
  Endless: "Survive escalating waves until defeat or extraction. Set a personal record.",
  "New Game+": "Return with enhanced enemy pressure and a second chance to change the outcome.",
  "Apex Hunts": "Three enhanced bosses. Break their shields and survive the second phase.",
};
const art = [
  "title-menu-backdrop-v1-3840x2160",
  "bastion-logistics-map-backdrop-v1-1536x1024",
  "arctic-relay-map-backdrop-v1-1536x1024",
  "machine-foundry-map-backdrop-v1-1536x1024",
  "science-wing-map-backdrop-v1-1536x1024",
  "alien-hive-map-backdrop-v1-1536x1024",
  "alien-hive-map-backdrop-v1-1536x1024",
  "convoy-crossing-v1",
];
const facilities = [
  ["Intelligence", "Reveal an extra hidden rescue location.", 3, 0],
  ["Medical bay", "Restore 1 HP after each victory.", 6, 0],
  ["Workshop", "Recover 8 more scrap after each battle.", 9, 0],
  ["Research lab", "Start with one sample outside Weekly.", 12, 1],
  ["Hangar", "Start with a restored defence battery.", 15, 2],
  ["Armoury", "Reduce the cost of tuning your lead weapon.", 18, 2],
] as const;
const traits = ["signals", "clinic", "engineer", "biologist", "gunner", "quartermaster"];
const services: Record<string, string> = {
  "Field medicine": "Trade 1 sample to recover 4 HP.",
  Medical: "Restore health to capacity.",
  Research: "Recover a clean sample.",
  "Safe Haven": "Recover 3 HP and rescue five civilians.",
  Shrine: "Trade 2 HP for two defence batteries.",
  Anomaly: "Equip an experimental artifact. Gain one mutation.",
  Secret: "Recover eight survivors and a sample.",
  Armoury: "Raise your lead weapon by one tier.",
  Shop: "Relic supply exhausted.",
};

export function openBridge(store: LocalSaveStore) {
  const root = document.createElement("main");
  root.className = "ex-bridge";
  document.body.append(root);
  const save = store.load();
  let initial;
  try {
    initial = read(store);
  } catch {
    const warning = document.createElement("p");
    warning.textContent =
      "This fleet record cannot be opened. Export a backup through Settings before restoring progress.";
    const home = document.createElement("a");
    home.href = "?flow=menu";
    home.textContent = "Home";
    root.append(warning, home);
    return;
  }
  const f = initial;
  let crossing = -1;
  let doctrine: Run["doctrine"];
  let contract: Contract | undefined, alternative: WeaponId | undefined;
  const retryLast = () => {
    confirm = false;
    retry(f);
    screen = "Operations";
    commit();
  };
  const canRetry = () => f.last && (f.last.mode !== "Weekly" || f.last.seed === week());
  function history(s: NonNullable<typeof f.last>, prefix: string) {
    tag(
      "p",
      prefix +
        " · " +
        s.mode +
        " / " +
        s.hero.toUpperCase() +
        " / " +
        levels[s.level] +
        " · " +
        s.outcome +
        " · " +
        s.turn +
        " wins · " +
        s.people +
        " rescued",
      "readout",
    );
    tag(
      "p",
      [
        s.priority,
        s.doctrine,
        s.alternative && guns[s.alternative]?.displayName,
        s.contract && s.contract + (s.signed ? " ✓" : " unfinished"),
        s.path?.join(" › "),
      ]
        .filter(Boolean)
        .join(" · "),
      "muted",
    );
  }
  let screen = f.debrief ? "Aftermath" : "Operations",
    mode: Mode =
      new URLSearchParams(location.search).get("operation") === "ferry" ||
      (!f.starts && !f.last && !f.log.length)
        ? "Night Ferry"
        : "Campaign",
    pilot = save.selectedHeroId,
    level = 0,
    limit = 20,
    sector = 0;
  let kit: WeaponId = "marauder-ar",
    confirm = false,
    busy = false;
  let parent: HTMLElement = root;
  const eligible = Object.keys(pilots).filter((id) =>
    isHeroDeploymentUnlocked(id as keyof typeof pilots, save.progress.purchasedArmoryNodeIds),
  );
  const quiet = save.settings.reducedMotionEnabled || save.settings.reducedFlashEnabled;
  if (quiet) root.classList.add("still");
  let audio: AudioContext | undefined;
  function note(freq = 196) {
    if (
      !save.settings.masterVolume ||
      !save.settings.sfxVolume ||
      !save.settings.soundEnabled ||
      !window.AudioContext
    )
      return;
    try {
      audio ??= new AudioContext();
      const ctx = audio,
        t = ctx.currentTime;
      for (const [i, n] of [1, 1.5, 2].entries()) {
        const o = ctx.createOscillator(),
          g = ctx.createGain();
        o.type = "triangle";
        o.frequency.value = freq * n;
        g.gain.setValueAtTime(
          Math.max(0.0001, 0.018 * save.settings.masterVolume * save.settings.sfxVolume),
          t + i * 0.07,
        );
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.07 + 0.36);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(t + i * 0.07);
        o.stop(t + i * 0.07 + 0.4);
      }
    } catch {
      /* The next action can still proceed without audio. */
    }
  }
  function tag<T extends keyof HTMLElementTagNameMap>(type: T, text = "", cls = "", host = parent) {
    const el = document.createElement(type);
    el.className = cls;
    el.textContent = text;
    host.append(el);
    return el;
  }
  function button(label: string, fn: () => void, detail = "", cls = "", disabled = false) {
    const b = tag("button", "", cls);
    tag("b", label, "", b);
    if (detail) tag("small", detail, "", b);
    if (detail && parent.className === "grid" && label !== "Champion") {
      const art: Record<string, string> = {
        Horde: "toxic",
        Boss: "reactor",
        Escort: "vanguard",
        Salvage: "magnet",
        Liberation: "boost",
        Elite: "blade",
        "Mini-boss": "cannon",
        Defence: "shield",
        Rescue: "medic",
        Fortify: "shield",
        Cure: "blood",
        "Frozen Relay first": "recon",
        "Industrial Foundry first": "boost",
        "Tow the workshop": "vanguard",
        "Strip the transport": "magnet",
        "Pass the signal": "speed",
        "Seal the pod": "toxic",
        "Share medical supplies": "medic",
        "Divert the patrol": "recon",
        Combat: "ammo",
        "Restore the guns": "ammo",
        "Escort the families": "medic",
        "Take the specimen": "toxic",
        "Bypass the call": "speed",
        "Safe Haven": "shield",
        Secret: "recon",
        Anomaly: "charge",
        Shrine: "blood",
        Armoury: "gun",
        Shop: "box",
      };
      const glyph = art[label];
      if (glyph) b.insertAdjacentHTML("afterbegin", insignia(glyph));
    }
    b.disabled = disabled;
    b.onclick = () => {
      if (!busy) {
        note(cls === "mission" ? 294 : cls === "danger" ? 147 : 196);
        fn();
      }
    };
    return b;
  }
  function select(
    label: string,
    opts: string[],
    values: string[],
    selected: string,
    fn: (id: string) => void,
  ) {
    const field = tag("label", label),
      box = tag("select", "", "", field);
    opts.forEach((o, i) => box.add(new Option(o, values[i])));
    box.value = selected;
    box.onchange = () => {
      fn(box.value);
      draw();
      root.querySelectorAll("select").forEach((el) => {
        if (el.parentElement?.firstChild?.textContent === label) el.focus();
      });
    };
  }
  function commit(launch = false) {
    confirm = false;
    if (!store.saveExodus(JSON.stringify(f))) {
      root.replaceChildren();
      parent = root;
      tag("h2", "Checkpoint unavailable");
      tag("p", "The last saved route is intact. Keep this page open while you free storage.");
      button("Retry save", () => commit(launch));
      return;
    }
    if (launch && f.run) {
      if (f.run.mode === "Ironman") sessionStorage.setItem("exodus-iron", key(f.run));
      busy = true;
      location.replace(sortie(f.run));
      return;
    }
    queueSync();
    draw();
  }
  function panel(title: string, kicker: string, desc: string) {
    tag("span", kicker, "kicker");
    tag("h1", title);
    tag("p", desc, "lead");
  }
  function row(cls = "grid") {
    parent = tag("div", "", cls);
  }
  function end() {
    parent = parent.parentElement!;
  }
  function page(s: string) {
    screen = s;
    confirm = false;
    draw();
  }
  function launch(r: Run, m: Mission) {
    r.fight = m;
    if (r.mode === "Ironman") r.launched = true;
    commit(true);
  }
  function badge(b: HTMLElement, i: number) {
    const icon = tag("i", "", "portrait", b);
    icon.style.backgroundPosition = "0 " + i * 20 + "%";
    b.prepend(icon);
  }
  function inventory(r: Run) {
    const b = r.build;
    panel(
      "Manifest",
      "WORKSHOP / INVENTORY",
      b
        ? "Two weapons of the same damage type give +12% damage per active set. Select a weapon to star it in your records."
        : "Clear a battle to inspect your field equipment.",
    );
    if (!b) return;
    tag(
      "p",
      "Active sets · " +
        (sets(r).join(", ") || "None") +
        "   /   " +
        b.scrap +
        " scrap   /   Level " +
        b.level,
    );
    row();
    for (const w of [...b.weapons, ...(b.weaponStash ?? [])]) {
      if (!w) continue;
      const id = w.weaponId as WeaponId,
        g = guns[id],
        star = f.favourites.includes(id);
      if (!g) continue;
      const card = button(
        (star ? "★ " : "") + g.displayName + " · " + w.tier,
        () => {
          f.favourites = star ? f.favourites.filter((k) => k !== id) : [...f.favourites, id];
          commit();
        },
        (b.weapons.includes(w) ? "Mounted" : "Reserve") +
          " · " +
          g.damageType +
          " · " +
          g.rangeMetres +
          " m · " +
          Math.round(r.stats[id] ?? 0) +
          " damage dealt · " +
          evolutions[id].ability,
      );
      const frame = evolutions[id].frame + Number(w.tier === 5);
      const icon = tag("i", "", "weapon", card);
      icon.style.backgroundPosition =
        ((frame % 12) * 100) / 11 + "% " + (Math.floor(frame / 12) * 100) / 11 + "%";
      card.prepend(icon);
    }
    end();
    tag("h2", "Equipment");
    tag(
      "p",
      "Field kit · " +
        (b.fieldRecord?.primary ?? b.storedKit ?? "Empty") +
        " / " +
        (b.fieldRecord?.secondary ?? "Empty"),
    );
    for (const id of b.ownedItemIds ?? []) {
      const item = itemById(id);
      if (item) tag("p", item.name + " · " + item.description);
    }
    for (const id of b.relicIds ?? []) {
      const relic = relicById(id);
      tag("p", relic.name + " · " + relic.description);
    }
    if (b.equippedArtifactId) {
      const art = artifactById(b.equippedArtifactId);
      tag("p", art.name + " · " + art.description);
    }
    tag("p", "Press I during combat for full tuning, reserve swaps and weapon comparisons.");
  }
  function deploy() {
    panel(
      mode === "Night Ferry" ? "Night Ferry" : "Fleet operations",
      "AFTERMATH / COMMAND DECK",
      mode === "Night Ferry"
        ? "Five fights until sunrise. Inez has one ferry left and the docks are going dark."
        : "The Brood took the colonies. Our own factories turned against us. Eight sectors stand between the last civilian fleet and an open gate.",
    );
    row("controls");
    select("Operation", [...modes], [...modes], mode, (id) => (mode = id as Mode));
    if (mode !== "Weekly") {
      select(
        "Pilot",
        eligible.map((v) => v.toUpperCase()),
        eligible,
        pilot,
        (id) => (pilot = id as typeof pilot),
      );
      select("Threat", levels, levels, levels[level]!, (id) => (level = levels.indexOf(id)));
    }
    if (mode === "Campaign") {
      select(
        "Optional contract",
        ["No contract", "Lifeline", "Light touch"],
        ["", "Lifeline", "Light touch"],
        contract ?? "",
        (v) => (contract = (v || undefined) as Contract | undefined),
      );
      if (f.awards?.includes(pilot))
        select(
          "Pilot speciality",
          ["Standard", "Courier · +6 rescued", "Field lab · +1 sample"],
          ["", "Courier", "Field lab"],
          doctrine ?? "",
          (v) => (doctrine = (v || undefined) as Run["doctrine"]),
        );
      const options: WeaponId[] = [];
      if (f.awards?.includes("Lifeline")) options.push("patrol-blade");
      if (f.awards?.includes("Light touch")) options.push("arc-carbine");
      if (options.length)
        select(
          "Loadout",
          ["Pilot kit", ...options.map((k) => guns[k].displayName + " only")],
          ["", ...options],
          alternative ?? "",
          (v) => (alternative = (v || undefined) as WeaponId | undefined),
        );
    }
    if (mode === "Night Ferry" && f.ferryBest) {
      select(
        "Crossing",
        ["Random", ...crossings.map(([name], i) => name + (f.crossings?.includes(i) ? " ✓" : ""))],
        ["-1", "0", "1", "2"],
        String(crossing),
        (id) => (crossing = Number(id)),
      );
    }
    if (mode === "Custom") {
      select(
        "Sector",
        regions.map((a) => a[0]),
        regions.map((_, i) => String(i)),
        String(sector),
        (v) => (sector = Number(v)),
      );
      select(
        "Weapon",
        Object.values(guns).map((g) => g.displayName),
        Object.keys(guns),
        kit,
        (id) => (kit = id as WeaponId),
      );
      select(
        "Waves",
        ["5", "10", "15", "20", "30"],
        ["5", "10", "15", "20", "30"],
        String(limit),
        (v) => (limit = Number(v)),
      );
    }
    end();
    if (mode !== "Night Ferry") tag("h2", mode);
    else {
      if (f.ferryBest) history(f.ferryBest, "Best crossing · " + ferryCount(f.ferryBest) + "/4 crews");
      tag(
        "p",
        "Move with WASD or the left stick. Keep moving as you fire. Spend scrap between fights.",
        "readout",
      );
    }
    tag("p", descriptions[mode]);
    if (mode === "Weekly") {
      tag(
        "p",
        "Week " +
          week() +
          " · Marine / Recruit · Service Rifle · Veteran perk · no HQ or mastery · " +
          weekRule(week()),
        "readout",
      );
      if (f.weekly?.seed === week()) history(f.weekly, "Weekly best");
    } else {
      if (mode === "Campaign" && !eligible.includes("scout"))
        tag("p", "Unlock Scout in the Hangar for a rechargeable shield on Recruit.", "muted");
      if (mode === "Campaign" && contract)
        tag(
          "p",
          contract === "Lifeline"
            ? "Bring 12 aboard before winning an Escort or Rescue. Unlock the Patrol Blade, a pilot log and amber livery."
            : "Damage a Champion with a light weapon and win. Unlock the Arc Carbine, a pilot log and violet livery.",
          "readout",
        );
      if (mode === "Night Ferry" && level === 1 && ["scout", "medic", "tactician"].includes(pilot))
        tag(
          "p",
          "Veteran ferry · Keep your second starting weapon." +
            (pilot === "scout" ? " Your two shield points recharge after 3 seconds." : ""),
          "readout",
        );
      if ((mode === "Campaign" || mode === "Night Ferry") && pilot === "scout" && !level)
        tag(
          "p",
          "Scout · Two shield points. Break contact for 3 seconds to recharge. Dash for 2.5 seconds of faster fire.",
          "readout",
        );
      tag("p", pilots[pilot] + "   /   " + (f.starsByHero[pilot] ?? 0) + " battles won", "muted");
      if (
        !(mode === "Campaign" && alternative) &&
        level === 0 &&
        mode !== "Custom" &&
        ["scout", "tactician", "medic"].includes(pilot)
      )
        tag(
          "p",
          mode === "Night Ferry" && pilot === "tactician"
            ? "Recruit support · Marauder AR and Event Horizon."
            : mode === "Campaign" && pilot === "tactician"
              ? "Recruit support · Marauder AR and faster Event Horizon pulls during the first two Hordes."
              : "Recruit support · Start with a second weapon.",
          "muted",
        );
    }
    const locked = (mode === "New Game+" || mode === "Apex Hunts" || mode === "Endless") && !f.endings.length;
    button(
      locked ? "Complete the campaign to unlock" : "Deploy",
      () => {
        const r = start(
          mode === "Weekly" ? week() : Math.floor(Math.random() * 2147483646) + 1,
          pilot,
          level,
          mode,
        );
        if (mode === "Night Ferry" && crossing >= 0)
          r.seed = Math.floor((r.seed - 1) / 3) * 3 + (crossing || 3);
        if (mode === "Campaign") {
          if (f.awards?.includes(pilot)) r.doctrine = doctrine;
          r.contract = contract;
          r.alternative = alternative;
        }
        r.sector = mode === "Custom" ? sector : mode === "Apex Hunts" ? 3 : 0;
        if (mode === "Custom") {
          r.limit = limit;
          r.kit = kit;
        }
        commission(f, r);
        commit();
      },
      "",
      "primary",
      locked,
    );
    if (canRetry())
      button("Retry " + f.last!.mode, retryLast, "Same seed and starting choices · " + f.last!.hero, "retry");
    if (f.best && mode === "Campaign") history(f.best, "Best campaign");
    tag(
      "p",
      "Command HQ saves between battles. Existing Expedition and Daily records stay separate.",
      "muted",
    );
  }
  function manifest(r: Run) {
    const berth = berths[r.turn];
    const guardian = regions[ferryGuardian(r.seed)]![2];
    tag(
      "h2",
      crossings[ferryGuardian(r.seed)]![0] +
        " · " +
        ferryCount(r) +
        "/4 crews aboard · " +
        guardian +
        " at dawn",
    );
    row("manifest");
    berths.forEach(([name, , mission], i) => {
      const state =
        i === r.turn ? "now" : i > r.turn ? "ahead" : r.path?.[i] === mission ? "aboard" : "refit";
      const tile = tag("span", "", state);
      tag("b", name, "", tile);
      tag("i", "", "shuttle", tile).setAttribute("aria-hidden", "true");
      tag("small", state.toUpperCase(), "", tile);
    });
    end();
    tag(
      "p",
      berth?.[1] ??
        "The ferry is in the launch corridor. Draw the guardian away from the docks and keep a clear escape lane.",
      "lead",
    );
  }
  function route(r: Run) {
    const region = regions[r.sector]!;
    panel(
      r.aftermath && campaign(r) && r.turn === 6 && !r.order ? "Sector crossing" : region[0],
      r.mode + " / " + levels[r.level] + " / " + region[5],
      r.aftermath && campaign(r) && r.turn === 6 && !r.order
        ? "Two stations have gone dark. The fleet can reach only one before the Foundry sends reinforcements."
        : r.mode === "Night Ferry"
          ? "Night Ferry · Contact " + (r.turn + 1) + " of 5"
          : campaign(r)
            ? region[4]
            : descriptions[r.mode],
    );
    if (campaign(r)) {
      row("timeline chart");
      const order = r.order ?? regions.map((_, i) => i);
      order.forEach((id, i) => {
        const s = regions[id]!,
          past = order.indexOf(r.sector) > i;
        const tile = tag("span", s[0], r.sector === id ? "here" : past ? "past" : "");
        tile.title = s[2] + " · " + s[4];
        const glyph = tag("i", past ? "✓" : String(i + 1).padStart(2, "0"), "", tile);
        tile.prepend(glyph);
      });
      end();
    } else {
      if (r.mode === "Night Ferry") manifest(r);
      else {
        if (r.mode === "Weekly" && r.aftermath) tag("p", weekRule(r.seed), "readout");
        row("timeline");
        const last = Math.min(lengthOf(r), r.turn + 7);
        for (let n = r.turn + 1; n <= last; n++)
          tag("span", n + " " + schedule(r, n), n === r.turn + 1 ? "here" : "");
        end();
      }
    }
    tag(
      "p",
      r.hero.toUpperCase() +
        "  /  " +
        (r.build
          ? Math.ceil(r.build.health) + "/" + r.max + " HP · " + Math.floor(r.build.scrap) + " scrap · "
          : "") +
        r.people +
        " rescued · " +
        r.guard +
        " batteries · " +
        r.science +
        (r.science === 1 ? " sample · " : " samples · ") +
        r.changed +
        " mutations",
      "readout",
    );
    if (r.aftermath && campaign(r)) {
      if (r.contract || r.priority)
        tag(
          "p",
          [
            r.contract && "Contract · " + r.contract + (r.signed ? " ✓" : ""),
            r.priority && "Siege order · " + r.priority,
          ]
            .filter(Boolean)
            .join("   /   "),
          "muted",
        );
      if (r.turn === 6 && !r.order && !r.step) {
        tag("h2", "Choose the next crossing");
        tag("p", "Visit both sectors. Reinforcements will raise the second sector by one threat level.");
        row();
        button(
          "Frozen Relay first",
          () => {
            chart(r, false);
            commit();
          },
          "Activate radar to see the next champion and reveal hidden stops.",
        );
        button(
          "Industrial Foundry first",
          () => {
            chart(r, true);
            commit();
          },
          "Open a repair line for 2 extra HP after every guardian.",
        );
        end();
        return;
      }
      if (r.turn === 12 && !r.priority && !r.step) {
        tag("h2", "Midpoint · Fleet report");
        tag("p", "Four sectors remain. Choose one priority for the final siege. This order is permanent.");
        row();
        for (const [id, detail] of [
          ["Rescue", "Eight join now. Allied shuttles divert 25% of ordinary threats at Bastion."],
          ["Fortify", "One battery now. Siege guns cut enemy health by another 20% at Bastion."],
          ["Cure", "One sample now. Reach the final guardian with three samples for a 30% health reduction."],
        ] as const)
          button(
            id,
            () => {
              directive(r, id);
              commit();
            },
            detail,
          );
        end();
        return;
      }
      const msg = signal(r);
      if (msg) {
        tag("h2", (r.pending ? "Return transmission · " : "Side channel · ") + msg.title);
        tag("p", msg.body);
        row();
        for (const [title, detail, act] of msg.options)
          button(
            title,
            () => {
              act();
              f.log.unshift(r.notices!.at(-1)!);
              commit();
            },
            detail,
          );
        end();
        return;
      }
      if (r.flags.includes("tow"))
        tag("p", "Inez is on the tow line. Escort the workshop safely to the stronghold.", "readout");
      if (r.order && r.turn >= 9 && r.turn < 12)
        tag("p", "Enemy reinforcements arrived · +1 threat level", "readout");
      if (r.notices?.length) tag("p", r.notices.at(-1)!, "muted");
      if (r.flags.includes("redirect")) tag("p", "Juno · Next Horde diverted by 35%.", "readout");
      if (r.flags.includes("outbreak")) tag("p", "Alert · One extra threat level next contact.", "readout");
      if (r.flags.includes("radar") && r.step === 1)
        tag("p", "Relay scan · " + champion({ ...r, turn: r.turn + 1 })[0] + " ahead", "readout");
      if (r.sector === 7)
        tag(
          "p",
          r.priority === "Rescue"
            ? "Shuttles drawing fire · reduced field pressure"
            : r.priority === "Fortify"
              ? "Siege batteries firing · weakened contacts"
              : r.science >= 3
                ? "Cure ready · guardian weakened"
                : "Collect three samples to arm the cure",
          "readout",
        );
    }
    if (campaign(r))
      tag(
        "p",
        [
          "Distress signal  ›  Field operation  ›  Ranked contact  ›  ",
          "Field operation  ›  Ranked contact  ›  ",
          "Ranked contact  ›  ",
          "Final contact  ›  ",
        ][r.step] + region[2],
        "muted",
      );
    if (r.fight) {
      button("Resume " + r.fight, () => launch(r, r.fight!), "Checkpoint before contact", "primary");
      return;
    }
    if (campaign(r) && r.step === 0) {
      const d = currentCall(r);
      tag("h2", "Distress signal · " + d.title);
      tag("p", d.text);
      if (r.aftermath && r.lastChoice !== undefined)
        tag(
          "p",
          "Last order · " +
            ["Rescue", "Batteries", "Research", "Detonate", "Bypass"][r.lastChoice] +
            ". " +
            (r.changed >= 2
              ? "Another mutation will bind the fleet to the Choir."
              : r.guard < 2
                ? "Defences are below cure strength."
                : r.science < 3
                  ? "Research still needs samples."
                  : "Keep the convoy safe."),
          "muted",
        );
      const choose = (n: number) => {
        chooseEvent(r, n);
        f.log.unshift(
          d.name +
            " / " +
            d.title +
            " · " +
            ["rescued", "site secured", "sample taken", "reactor armed", "bypassed"][n],
        );
        commit();
      };
      row();
      button("Escort the families", () => choose(0), "Bring 12 aboard with " + d.name + ". " + d.benefit);
      button(
        "Restore the guns",
        () => choose(1),
        "Leave the crew. Recover a sample and a defence battery. Each battery weakens contacts by 5.5%, up to four.",
      );
      button(
        "Take the specimen",
        () => choose(2),
        "Gain two samples and a mutation. The next contact has 15% more health.",
      );
      button(
        "Bypass the call",
        () => choose(4),
        r.build
          ? "Recover 40 scrap. Abandoned ground becomes a nest for the next fight."
          : "Leave the survivors behind. The next contact gains 15% health.",
      );
      if (r.sector === 7)
        button(
          "Arm the reactors",
          () => choose(3),
          "Destroy Bastion with the Hive after the battle. Irreversible.",
          "danger",
        );
      end();
    } else {
      tag("h2", "Choose contact");
      row();
      for (const [index, m] of routes(r).entries()) {
        const c = champion(r);
        const b = button(
          m,
          () => launch(r, m),
          (m === "Boss" ? region[2] + " · " : m === "Champion" ? c[0] + " · " + c[2] + " " : "") +
            missions[m] +
            (r.aftermath && m === "Horde" && r.mode === "Campaign" && r.sector < 2 && !r.level
              ? " The south edge stays clear of new spawns for 7 seconds."
              : ""),
          "mission",
        );
        if (r.mode === "Night Ferry" && m !== "Boss") {
          const title = b.querySelector("b")!;
          title.textContent = (index ? "Refit · " : "Rescue · ") + m;
          tag(
            "small",
            index
              ? "Win for +3 HP and +1 lead weapon tier (max 5). Leave this crew behind."
              : "Bring this crew aboard · 10 passengers.",
            "payout",
            b,
          );
        }
        if (r.mode === "Night Ferry" && m === "Escort")
          b.querySelector("small")!.textContent =
            "Circle the ferry. Clear nearby enemies before they damage it.";
        if (m === "Champion") badge(b, champions.indexOf(c));
        if (m === "Boss" && r.sector === 5) badge(b, 5);
      }
      end();
      if (
        !(r.aftermath && r.mode === "Weekly" && r.seed % 3 === 1) &&
        r.build &&
        !r.flags.includes("stop-" + r.turn)
      ) {
        tag("h2", "Optional stop · choose one");
        row();
        const stops = ["Medical", "Research", "Safe Haven", "Shrine", "Anomaly", "Shop"];
        for (const name of [
          stops[(r.seed + r.turn) % 6]!,
          stops[(r.seed + r.turn + 3) % 6]!,
          "Armoury",
          ...(r.mode === "Night Ferry" && r.science > 0 && r.build.health < r.max ? ["Field medicine"] : []),
          ...(r.flags.includes("signals") || r.flags.includes("radar") ? ["Secret"] : []),
        ]) {
          const offer = name === "Shop" ? stock(r) : undefined;
          const cost = offer ? 50 : name === "Armoury" ? (r.flags.includes("quartermaster") ? 40 : 65) : 0;
          button(
            name,
            () => {
              r.build!.scrap -= cost;
              service(r, name);
              commit();
            },
            (offer ? offer.name + " · " + offer.description : services[name]) +
              (cost ? " · " + cost + " scrap" : ""),
            "",
            cost > r.build.scrap ||
              (name === "Shop" && !offer) ||
              (name === "Armoury" && (!r.build.weapons[0] || r.build.weapons[0].tier >= 5)) ||
              (name === "Shrine" && r.build.health <= 2),
          );
        }
        end();
      }
    }
    if (r.turn) tag("p", f.log.slice(0, 2).join("  /  "), "muted");
    if (confirm)
      button("Keep fighting", () => {
        confirm = false;
        draw();
      });
    button(
      confirm ? "Confirm extraction" : "Extract",
      () => {
        if (!confirm) {
          confirm = true;
          draw();
          return;
        }
        confirm = false;
        finish(f, "Extracted");
        screen = "Aftermath";
        commit();
      },
      "Keep permanent rewards. End this operation.",
      "danger",
    );
  }
  function headquarters() {
    panel(
      "Command HQ",
      "RESEARCH / " + f.data + " DATA · " + f.cores + " CORES · " + f.marks + " MARKS",
      "Projects apply from your next deployment outside Weekly. Each pilot earns discounted weapon tuning after twelve victories.",
    );
    row();
    facilities.forEach(([name, desc, cost, cores], i) => {
      const id = traits[i]!,
        owned = f.upgrades.includes(id);
      button(
        name + (owned ? " ✓" : ""),
        () => {
          f.upgrades.push(id);
          f.data -= cost;
          f.cores -= cores;
          f.marks -= i + 1;
          commit();
        },
        desc + (owned ? "" : " · " + cost + " data, " + cores + " cores, " + (i + 1) + " marks"),
        "",
        owned || f.data < cost || f.cores < cores || f.marks < i + 1,
      );
    });
    end();
    if (f.awards?.length) {
      tag("h2", "Convoy livery");
      tag("p", "Pilots with a log can choose Courier or Field lab on their next campaign.");
      row();
      for (const id of ["Standard", "Lifeline", "Light touch", "Dawn"])
        if (id === "Standard" || f.awards.includes(id))
          button(
            id,
            () => {
              f.badge = id;
              commit();
            },
            id === "Standard"
              ? "Mint"
              : id === "Lifeline"
                ? "Amber"
                : id === "Dawn"
                  ? "Sunrise coral"
                  : "Violet",
          );
      end();
      for (const [id, text] of Object.entries(journals))
        if (f.awards.includes(id)) tag("p", id.toUpperCase() + " · " + text, "readout");
    }
    tag("h2", "Barracks");
    for (const [id, bio] of Object.entries(pilots))
      tag("p", id.toUpperCase() + " · " + (f.starsByHero[id] ?? 0) + " victories · " + bio);
    tag("p", "Use the Hangar on the home screen to unlock additional pilots.");
    tag("h2", "Pilot mastery");
    row("controls");
    select(
      "Pilot",
      eligible.map((v) => v.toUpperCase()),
      eligible,
      pilot,
      (v) => (pilot = v as typeof pilot),
    );
    end();
    const xp = f.starsByHero[pilot] ?? 0;
    const perks = f.specs[pilot] ?? [];
    tag(
      "p",
      xp +
        " victories · Train one speciality at 3 wins, a second at 9 and a third at 18. At 12, lead weapon tuning is discounted.",
    );
    const unlocked = [3, 9, 18].filter((n) => n <= xp).length;
    row();
    for (const [id, title, desc] of [
      ["triage", "Triage", "Recover 2 extra HP after a battle below 45% health."],
      ["hunter", "Hunter", "Earn 2 extra research for each champion."],
      ["scavenger", "Scavenger", "Salvage 20 extra scrap from each horde."],
    ] as const) {
      const owned = perks.includes(id);
      button(
        title + (owned ? " ✓" : ""),
        () => {
          f.specs[pilot] = [...perks, id];
          commit();
        },
        desc,
        "",
        owned || unlocked <= perks.length,
      );
    }
    end();
  }
  function archive() {
    panel(
      "Archive",
      "SIEGE RECORDS / " + f.endings.length + " OF 6 ENDINGS",
      "The Fallen are soldiers who still answer dead commanders. The Foundry builds their replacements. The Ascended bind alien tissue to the machines.",
    );
    tag(
      "p",
      "Endless record · " + f.record + "   /   Pilot and threat victories · " + f.stars.length + " of 30",
    );
    if (f.ferryBest) history(f.ferryBest, "Night Ferry · " + ferryCount(f.ferryBest) + " of 4 crews");
    tag("h2", "Ferry transmissions · " + (f.crossings?.length ?? 0) + "/3");
    tag(
      "p",
      "Bring at least three crews past each guardian. After your first crossing, choose your destination at deployment.",
    );
    row();
    crossings.forEach(([name, text], i) => {
      const tile = tag("article");
      tag("b", name, "", tile);
      tag("small", f.crossings?.includes(i) ? text : "Signal lost · " + regions[i]![2], "", tile);
    });
    end();
    tag("p", f.stars.join(" • "));
    tag("p", "Starred weapons · " + f.favourites.map((id) => guns[id as WeaponId]?.displayName).join(", "));
    row();
    finales.forEach(([name, story], i) => {
      const tile = tag("article");
      tag("b", name, "", tile);
      tag(
        "small",
        f.endings.includes(name)
          ? story
          : [
              "Win with fewer than 20 rescued.",
              "Rescue at least 20 civilians.",
              "Restore four batteries.",
              "Arm the reactors at Bastion.",
              "Accept three mutations.",
              "Rescue 40, recover three samples, restore two batteries and stay below three mutations.",
            ][i],
        "",
        tile,
      );
    });
    end();
    tag(
      "p",
      "Final orders take priority in this order · reactors, contamination, cure, batteries, evacuation, last stand.",
      "muted",
    );
    tag("h2", "Campaign history");
    tag(
      "p",
      (f.starts ?? 0) +
        " starts · " +
        (f.retries ?? 0) +
        " same-seed retries · " +
        (f.clears ?? 0) +
        " clears since Aftermath",
    );
    if (f.exits)
      tag(
        "p",
        "Early extractions · " +
          Object.entries(f.exits)
            .map(([k, n]) => k + " × " + n)
            .join(" / "),
        "muted",
      );
    if (f.best) history(f.best, "Best campaign");
    if (f.weekly) history(f.weekly, "Weekly · " + f.weekly.seed);
    if (f.last) history(f.last, "Last operation");
    tag("h2", "Memorial");
    tag("p", f.memorial.join("  /  ") || "No losses recorded.");
    tag("h2", "Mission log");
    f.log.forEach((text) => tag("p", text));
  }
  function draw() {
    root.replaceChildren();
    root.classList.toggle("ferry", (f.run?.mode ?? mode) === "Night Ferry");
    root.dataset.livery = f.badge ?? "Standard";
    parent = root;
    root.scrollTop = 0;
    const image = new URL(
      "./game-assets/" + art[f.run?.sector ?? (screen === "Aftermath" ? 7 : 0)] + ".webp",
      location.href,
    );
    root.style.setProperty("--art", 'url("' + image.href + '")');
    const sky = tag("div", "", "sky");
    sky.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 16; i++) {
      const ship = tag("i", "", "", sky);
      ship.style.cssText =
        "top:" + ((i * 47) % 94) + "%;left:" + ((i * 29) % 91) + "%;animation-delay:-" + i + "s";
    }
    row("top");
    tag("strong", "LAST BASTION   /   AFTERMATH");
    button(f.run ? "Route" : "Operations", () => page("Operations"));
    if (f.run) button("Inventory", () => page("Inventory"));
    button("Command HQ", () => page("HQ"));
    button("Archive", () => page("Archive"));
    const back = tag("a", "Home");
    back.href = "?flow=menu";
    end();
    row("station");
    root.classList.toggle("transmission", screen === "Aftermath");
    if (screen === "Aftermath" && f.debrief) {
      const convoy = tag("div", "", "departure");
      convoy.setAttribute("aria-hidden", "true");
      for (let i = 0; i < (f.debrief === "Convoy lost" ? 1 : 7); i++) {
        const craft = tag("i", "", "", convoy);
        craft.style.cssText =
          "top:" +
          (14 + i * 9) +
          "%;left:" +
          (68 + Math.abs(3 - i) * 6) +
          "%;animation-delay:" +
          i * 0.45 +
          "s";
      }
      const message =
        f.debrief === "Night Ferry complete" && f.last
          ? ferryCount(f.last) >= 3
            ? crossings[ferryGuardian(f.last.seed)]![1]
            : "Bring three crews home to recover this crossing’s transmission."
          : finales.find((a) => a[0] === f.debrief)?.[1];
      panel(f.debrief, "FLEET TRANSMISSION", message ?? "Command has received your flight record.");
      tag("p", f.log[0]);
      if (f.last) {
        const s = f.last;
        tag("p", s.reason, "readout");
        tag(
          "p",
          "Earned · " +
            s.earnings[0] +
            " data · " +
            s.earnings[1] +
            " cores · " +
            s.earnings[2] +
            " marks" +
            (s.signed ? " · " + s.contract + " complete. Visit HQ for your pilot log." : ""),
        );
        if (s.top) tag("p", "Weapon damage · " + s.top);
        if (s.hits && Object.values(s.hits).some((value) => value > 0))
          tag(
            "p",
            "Incoming damage · " +
              Object.entries(s.hits)
                .filter(([, v]) => v > 0)
                .map(([k, v]) => k + " " + Math.round(v))
                .join(" / "),
            "muted",
          );
        if (f.debrief === "Convoy lost") {
          const contact = s.path?.at(-1);
          tag(
            "p",
            "Next attempt · " +
              (contact === "Escort" || contact === "Rescue"
                ? "Circle the transport and clear enemies beside it first."
                : contact === "Boss"
                  ? "Save your dash for the guardian’s wind-up. Tune your lead weapon before launching."
                  : contact === "Horde"
                    ? "Keep an open lane behind you. Survive the timer instead of chasing every pickup."
                    : s.mode === "Night Ferry"
                      ? "Take a refit for repairs and a stronger lead weapon."
                      : "Spend scrap at the Armoury between contacts to raise your lead weapon tier."),
            "readout",
          );
        }
        history(s, "This operation");
        if (f.previous) history(f.previous, "Previous");
        if (canRetry())
          button(
            "Retry same seed",
            retryLast,
            f.last.mode === "Weekly"
              ? "Restart with the shared kit."
              : "Restart this operation with your current HQ.",
          );
      }
      button(
        "Return to command",
        () => {
          delete f.debrief;
          screen = "Operations";
          commit();
        },
        "",
        "primary",
      );
    } else if (screen === "HQ") headquarters();
    else if (screen === "Archive") archive();
    else if (f.run && screen === "Inventory") inventory(f.run);
    else if (f.run) route(f.run);
    else deploy();
    end();
    root
      .querySelector<HTMLElement>(".station button:enabled,.station select")
      ?.focus({ preventScroll: true });
  }
  if (f.run?.mode === "Ironman" && f.run.launched) {
    finish(f, "Signal lost");
    screen = "Aftermath";
    commit();
  } else draw();
  function move(dir: number) {
    const all = [...root.querySelectorAll<HTMLElement>("button:enabled,a,select")];
    if (all.length)
      all[(all.indexOf(document.activeElement as HTMLElement) + dir + all.length) % all.length]?.focus();
  }
  window.addEventListener("keydown", (e) => {
    if (e.repeat && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      return;
    }
    if (e.key === "Escape") page("Operations");
    if (e.target instanceof HTMLSelectElement) return;
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      move(["ArrowDown", "ArrowRight"].includes(e.key) ? 1 : -1);
    }
  });
  let down = false;
  function pad() {
    if (document.hidden) {
      requestAnimationFrame(pad);
      return;
    }
    const p = navigator.getGamepads?.().find((v) => v?.connected);
    const hit = (i: number) => !!p?.buttons[i]?.pressed;
    const dir = hit(12) ? -1 : hit(13) ? 1 : 0,
      side = hit(14) ? -1 : hit(15) ? 1 : 0;
    if (!down) {
      const el = document.activeElement;
      if (side && el instanceof HTMLSelectElement) {
        el.selectedIndex = (el.selectedIndex + side + el.length) % el.length;
        el.dispatchEvent(new Event("change"));
      } else if (dir || side) move(dir || side);
      else if (hit(0) && el instanceof HTMLElement) el.click();
      else if (hit(1)) page("Operations");
    }
    down = !!(dir || side || hit(0) || hit(1));
    requestAnimationFrame(pad);
  }
  pad();
}
