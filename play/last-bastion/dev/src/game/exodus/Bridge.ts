import type { LocalSaveStore } from "../save/LocalSaveStore";
import {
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
  dispatch,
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
const descriptions: Record<Mode, string> = {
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
  ["Research lab", "Start each operation with one sample.", 12, 1],
  ["Hangar", "Start with a restored defence battery.", 15, 2],
  ["Armoury", "Reduce the cost of tuning your lead weapon.", 18, 2],
] as const;
const traits = ["signals", "clinic", "engineer", "biologist", "gunner", "quartermaster"];
const services: Record<string, string> = {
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
  let screen = f.debrief ? "Aftermath" : "Operations",
    mode: Mode = "Campaign",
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
    if (!save.settings.soundEnabled || !window.AudioContext) return;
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
        note();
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
      "Exodus",
      "VANGUARD / COMMAND DECK",
      "The Brood took the colonies. Our own factories turned against us. Eight sectors stand between the last civilian fleet and an open gate.",
    );
    row("controls");
    select("Operation", [...modes], [...modes], mode, (id) => (mode = id as Mode));
    select(
      "Pilot",
      eligible.map((v) => v.toUpperCase()),
      eligible,
      pilot,
      (id) => (pilot = id as typeof pilot),
    );
    select("Threat", levels, levels, levels[level]!, (id) => (level = levels.indexOf(id)));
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
    tag("h2", mode);
    tag("p", descriptions[mode]);
    tag("p", pilots[pilot] + "   /   " + (f.starsByHero[pilot] ?? 0) + " battles won", "muted");
    if (level === 0 && mode !== "Custom" && ["scout", "tactician", "medic"].includes(pilot))
      tag("p", "Recruit support · Start with a second weapon.", "muted");
    const locked = (mode === "New Game+" || mode === "Apex Hunts" || mode === "Endless") && !f.endings.length;
    button(
      locked ? "Complete the campaign to unlock" : "Deploy",
      () => {
        const seed =
          mode === "Weekly"
            ? Math.floor((Date.now() / 86400000 + 3) / 7)
            : Math.floor(Math.random() * 2147483646) + 1;
        const r = (f.run = start(seed, pilot, level, mode));
        delete f.debrief;
        r.flags = [...f.upgrades, ...(f.specs[pilot] ?? [])];
        if (r.flags.includes("gunner")) r.guard++;
        if (r.flags.includes("biologist")) r.science++;
        if ((f.starsByHero[pilot] ?? 0) >= 12) r.flags.push("quartermaster");
        r.sector = mode === "Custom" ? sector : mode === "Apex Hunts" ? 3 : 0;
        r.limit = limit;
        r.kit = kit;
        commit();
      },
      "",
      "primary",
      locked,
    );
    tag(
      "p",
      "Command HQ saves between battles. Existing Expedition and Daily records stay separate.",
      "muted",
    );
  }
  function route(r: Run) {
    const region = regions[r.sector]!;
    panel(region[0], r.mode + " / " + levels[r.level] + " / " + region[5], campaign(r)?region[4]:descriptions[r.mode]);
    if (campaign(r)) {
      row("timeline chart");
      regions.forEach((s, i) => {
        const tile = tag("span", s[0], r.sector === i ? "here" : r.sector > i ? "past" : "");
        tile.title = s[2] + " · " + s[4];
        const glyph = tag("i", r.sector > i ? "✓" : String(i + 1).padStart(2, "0"), "", tile);
        tile.prepend(glyph);
      });
      end();
    } else {
      row("timeline");
      const last = Math.min(lengthOf(r), r.turn + 7);
      for (let n = r.turn + 1; n <= last; n++)
        tag("span", n + " " + schedule(r, n), n === r.turn + 1 ? "here" : "");
      end();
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
      const d = dispatch(r.sector, r.seed);
      tag("h2", "Distress signal · " + d.title);
      tag("p", d.text);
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
      for (const m of routes(r)) {
        const c = champion(r);
        const b = button(
          m,
          () => launch(r, m),
          (m === "Boss" ? region[2] + " · " : m === "Champion" ? c[0] + " · " + c[2] + " " : "") +
            missions[m],
          "mission",
        );
        if (m === "Champion") badge(b, champions.indexOf(c));
        if (m === "Boss" && r.sector === 5) badge(b, 5);
      }
      end();
      if (r.build && !r.flags.includes("stop-" + r.turn)) {
        tag("h2", "Optional stop · choose one");
        row();
        const stops = ["Medical", "Research", "Safe Haven", "Shrine", "Anomaly", "Shop"];
        for (const name of [
          stops[(r.seed + r.turn) % 6]!,
          stops[(r.seed + r.turn + 3) % 6]!,
          "Armoury",
          ...(r.flags.includes("signals") ? ["Secret"] : []),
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
      "Permanent projects apply from your next deployment. Each pilot earns discounted weapon tuning after twelve victories.",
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
    tag("h2", "Memorial");
    tag("p", f.memorial.join("  /  ") || "No losses recorded.");
    tag("h2", "Mission log");
    f.log.forEach((text) => tag("p", text));
  }
  function draw() {
    root.replaceChildren();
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
    tag("strong", "LAST BASTION   /   EXODUS");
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
      panel(f.debrief, "FLEET TRANSMISSION", finales.find((a) => a[0] === f.debrief)?.[1] ?? f.log[0] ?? "");
      tag("p", f.log[0]);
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
    if (e.key === "Escape") page("Operations");
    if (e.target instanceof HTMLSelectElement) return;
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      move(["ArrowDown", "ArrowRight"].includes(e.key) ? 1 : -1);
    }
  });
  let down = false;
  function pad() {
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
