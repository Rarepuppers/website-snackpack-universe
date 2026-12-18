import { reportArcade } from "../save/ArcadeSave";
import { campaignNodeClearScrap, convoyServiceXP } from "../expedition/CampaignTuning";
import Phaser from "phaser";
import { GAME_ASSETS } from "../assets/GameAssetManifest";
import { CONVOY_CROSSING, mapBackdropAssetForTheme } from "../assets/MapAssetManifest";
import { queueGameAssets } from "../assets/PhaserAssetQueue";
import { likelyNextNodeBackdropAsset } from "../assets/NextNodeBackdropPreload";
import { cloneTransformationAffinityState } from "../transformations/TransformationAffinity";
import { LocalSaveStore } from "../save/LocalSaveStore";
import { createLocalSaveStore } from "../save/SaveStorage";
import { SaveHandoffRecovery } from "../save/SaveHandoffRecovery";
import { ARENA_THEMES } from "../rendering/arenaThemes";
import { uiTextResolution } from "../rendering/DisplayScaling";
import { resolvePerkModifiers } from "../perks/perkCatalog";
import {
  ACT_NAMES, actIndex, nextDepotDistance, expeditionNodeById,
  type ExpeditionNode,
  type ExpeditionNodeType,
} from "../expedition/ExpeditionMap";
import {
  hasPendingEncounter,
  isExpeditionComplete,
  moveToNode,
  nodePresentation,
  resumeExpeditionRun,
  selectableNodeIds,
  startExpeditionRun,
  type ExpeditionRun,
} from "../expedition/ExpeditionRun";
import {
  ambushEncounterForNode,
  expeditionEncounterForNode,
  expeditionEncounterUrl,
  objectiveModeLabel,
} from "../expedition/ExpeditionEncounter";
import { shopProfileById } from "../content/shopProfiles";
import { normalizeThreatTier, threatTierDefinition } from "../expedition/ThreatTier";
import { expeditionMapGamepadIntent } from "../input/ExpeditionMapInput";
import { createNodeMedallionIcon } from "../ui/NodeMedallionIcon";
import { createClearedBadgeIcon, createObjectiveBadgeIcon } from "../ui/MapStateIcons";

const WIDTH = 960;
const HEIGHT = 540;
const PANEL = 0x1d2938;
const IVORY = "#e8e2d4";
const TEAL = "#68e4e8";
const TEAL_HEX = 0x68e4e8;
const ORANGE = "#ff9a52";
const MUTED = "#8fa1b3";
const MAP_LEFT = 90;
const MAP_RIGHT = WIDTH - 90;
const LANE_TOP = 130;
const LANE_GAP = 110;

const NODE_LABELS: Readonly<Record<ExpeditionNodeType, string>> = Object.freeze({
  combat: "COMBAT",
  elite: "ELITE — guaranteed cache",
  "mini-boss": "MINI-BOSS — arsenal reward",
  "supply-depot": "SUPPLY DEPOT — safe",
  "weapon-cache": "WEAPON CACHE — safe",
  shrine: "SHRINE — a bargain",
  event: "EVENT — unknown",
  liberation: "OCCUPIED SITE — clear it to trade",
  boss: "THE BASTION EATER",
});

/** Versioned convoy map. Travel commits only after a second confirmation. */
export class ExpeditionScene extends Phaser.Scene {
  private saveStore!: LocalSaveStore;
  private run!: ExpeditionRun;
  private saveRecovery!: SaveHandoffRecovery;
  private root!: Phaser.GameObjects.Container;
  private focusIndex = 0;
  private travelling = false;
  private armedNodeId: number | null = null;
  private overview = false;
  private comms = false;
  private offset = 0;
  private dragStart = 0;
  private dragOffset = 0;
  private dragging = false;
  private reduced = false;

  private centerRoute(): void {
    const current = expeditionNodeById(this.run.map, this.run.state.currentNodeId)!;
    this.offset = Phaser.Math.Clamp((current.column - 1) * 200, 0, 620);
  }

  private setView(overview: boolean): void {
    if (this.travelling || this.saveRecovery.active) return;
    this.overview = overview;
    this.armedNodeId = null;
    this.centerRoute();
    this.render();
  }

  private pulseTime = 0;
  private mapRevealBonusColumns = 0;
  private backdropPreloadKey = "";

  constructor() {
    super("expedition");
  }

  init(): void {
    this.saveStore = createLocalSaveStore(typeof window !== "undefined" ? window : null);
    this.saveRecovery = new SaveHandoffRecovery(this.saveStore);
    this.mapRevealBonusColumns = resolvePerkModifiers(this.saveStore.load().selectedPerkId).mapRevealBonusColumns;
    this.run = this.restoreOrStartRun();
    if (this.run.state.chartVersion && this.run.state.currentNodeId === this.run.map.startNodeId) this.focusIndex = 1;
    // Persist the first chart too. A refresh before travelling must keep its seed.
    if (!this.saveStore.load().expedition && !new URLSearchParams(location.search).has("mapseed")) this.autosave();
  }

  preload(): void {
    queueGameAssets(this, [CONVOY_CROSSING, GAME_ASSETS["vanguard-contacts"], this.currentBackdropAsset()]);
  }

  create(): void {
    this.root = this.add.container(0, 0);
    this.reduced = this.saveStore.load().settings.reducedMotionEnabled || matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.centerRoute();
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      this.dragStart = p.x;
      this.dragOffset = this.offset;
      this.dragging = false;
    });
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => {
      if (this.overview || this.comms || this.travelling || !p.isDown || p.downY < 90 || p.downY > 410) return;
      const delta = this.dragStart - p.x;
      if (!this.dragging && Math.abs(delta) < 8) return;
      this.dragging = true;
      this.armedNodeId = null;
      this.offset = Phaser.Math.Clamp(this.dragOffset + delta, 0, 620);
      this.render();
    });
    window.addEventListener("keydown", this.handleKey);
    this.events.once("shutdown", () => { window.removeEventListener("keydown", this.handleKey); this.saveRecovery.destroy(); });
    this.input.gamepad?.on("down", (_pad: unknown, button: { index: number }) => {
      if (this.saveRecovery.active) { if (button.index === 0) this.saveRecovery.retry(); return; }
      if (this.travelling) return;
      if (button.index === 4 || (this.comms && (button.index === 0 || button.index === 1))) return this.toggleComms();
      if (this.comms) return;
      if (button.index === 3) return this.setView(!this.overview);
      if (button.index === 2) return this.setView(false);
      const intent = expeditionMapGamepadIntent(button.index);
      if (intent === "previous") this.moveFocus(-1);
      else if (intent === "next") this.moveFocus(1);
      else if (intent === "confirm") this.confirmFocusedNode();
      else if (intent === "back") window.location.href = "?screen=title";
    });
    this.render();
    window.setTimeout(() => this.preloadLikelyNextBackdrop(), 0);
    if (isExpeditionComplete(this.run)) {
      this.saveStore.clearExpedition();
    } else if (hasPendingEncounter(this.run)) {
      window.setTimeout(() => this.launchCurrentEncounter(), 0);
    }
  }

  override update(_time: number, delta: number): void {
    this.pulseTime += delta;
    const token = this.root.getByName("current-pulse") as Phaser.GameObjects.Arc | null;
    if (!this.reduced) token?.setScale(1 + Math.sin(this.pulseTime / 260) * 0.12);
  }

  /** `?mapseed=N` reviews a deterministic fresh chart; otherwise resume or roll. */
  private restoreOrStartRun(): ExpeditionRun {
    const params = new URLSearchParams(window.location.search);
    const requested = Number(params.get("mapseed"));
    const requestedThreatTier = normalizeThreatTier(Number(params.get("threat")));
    if (Number.isFinite(requested) && requested > 0) {
      return startExpeditionRun(Math.floor(requested), requestedThreatTier, false, params.get('chart') === '1' ? undefined : 2);
    }
    const saved = this.saveStore.load().expedition;
    if (saved) {
      const resumed = resumeExpeditionRun({
        mapSeed: saved.mapSeed,
        chartVersion: saved.chartVersion,
        finale: saved.finale,
        threatTier: normalizeThreatTier(saved.threatTier),
        currentNodeId: saved.currentNodeId,
        clearedNodeIds: saved.clearedNodeIds,
        build: saved.build,
        metrics: saved.metrics,
      });
      if (resumed) {
        return resumed;
      }
      this.saveStore.clearExpedition();
    }
    reportArcade("start");
    return startExpeditionRun((Date.now() % 100000) + 1, requestedThreatTier, this.saveStore.load().progress.threatTierVictories[0] > 0, 2);
  }

  private readonly handleKey = (event: KeyboardEvent): void => {
    if (this.saveRecovery.active) return;
    if (this.travelling) {
      return;
    }
    if (event.repeat) return;
    if (event.code === "KeyI" || (this.comms && ["Enter","Escape","Space"].includes(event.code))) {
      event.preventDefault();
      this.toggleComms();
      return;
    }
    if (this.comms) return;
    switch (event.code) {
      case "KeyM": this.setView(!this.overview); break;
      case "KeyC": this.setView(false); break;
      case "ArrowUp": case "KeyW": case "ArrowLeft": case "KeyA":
        event.preventDefault();
        this.moveFocus(-1);
        break;
      case "ArrowDown": case "KeyS": case "ArrowRight": case "KeyD":
        event.preventDefault();
        this.moveFocus(1);
        break;
      case "Enter": case "Space": case "NumpadEnter":
        event.preventDefault();
        this.confirmFocusedNode();
        break;
      case "Escape":
        if (this.armedNodeId !== null) { this.armedNodeId = null; this.render(); return; }
        event.preventDefault();
        window.location.href = "?screen=title";
        break;
    }
  };

  private moveFocus(step: number): void {
    this.centerRoute();
    const selectable = selectableNodeIds(this.run);
    if (selectable.length === 0) {
      return;
    }
    this.focusIndex = (this.focusIndex + step + selectable.length) % selectable.length;
    this.armedNodeId = null;
    this.render();
    window.setTimeout(() => this.preloadLikelyNextBackdrop(), 0);
  }

  private confirmFocusedNode(): void {
    this.centerRoute();
    const selectable = selectableNodeIds(this.run);
    const targetId = selectable[this.focusIndex];
    if (targetId === undefined) {
      return;
    }
    if (this.armedNodeId !== targetId) {
      this.signal(false); this.armedNodeId = targetId;
      this.render();
      window.setTimeout(() => this.preloadLikelyNextBackdrop(), 0);
      return;
    }
    this.travelTo(targetId);
  }

  private focusNode(targetId: number): void {
    const selectable = selectableNodeIds(this.run);
    const index = selectable.indexOf(targetId);
    if (this.saveRecovery.active || index < 0 || index === this.focusIndex) return;
    this.focusIndex = index;
    this.armedNodeId = null;
    this.render();
    window.setTimeout(() => this.preloadLikelyNextBackdrop(), 0);
  }

  private selectNode(targetId: number): void {
    const selectable = selectableNodeIds(this.run);
    const index = selectable.indexOf(targetId);
    if (this.saveRecovery.active || index < 0) return;
    this.focusIndex = index;
    if (this.armedNodeId === targetId) {
      this.travelTo(targetId);
      return;
    }
    this.signal(false); this.armedNodeId = targetId;
    this.render();
    window.setTimeout(() => this.preloadLikelyNextBackdrop(), 0);
  }

  private travelTo(targetId: number): void {
    const next = moveToNode(this.run, targetId);
    if (!next || this.travelling) {
      return;
    }
    // State advances and autosaves immediately — the dropship flight is pure
    // decoration, so a hidden tab (paused render loop) can never wedge a run.
    const from = this.nodePosition(expeditionNodeById(this.run.map, this.run.state.currentNodeId)!);
    const to = this.nodePosition(expeditionNodeById(this.run.map, targetId)!);
    this.run = next;
    this.focusIndex = 0;
    this.autosave();
    this.render();
    window.setTimeout(() => this.preloadLikelyNextBackdrop(), 0);

    this.signal(true);
    this.travelling = true;
    if (this.reduced) { this.launchCurrentEncounter(); return; }
    const token = this.add.image(from.x, from.y, "vanguard-contacts",0)
      .setDisplaySize(58,58).setDepth(50)
      .setRotation(Math.atan2(to.y - from.y, to.x - from.x) - .45);
    this.tweens.add({ targets: token, x: to.x, y: to.y, duration: 420 });
    // Wall-clock unlock: tweens pause with the render loop, input must not.
    window.setTimeout(() => {
      if (token.active) {
        token.destroy();
      }
      this.travelling = false;
      this.launchCurrentEncounter();
    }, 450);
  }

  private launchCurrentEncounter(): void {
    const node = expeditionNodeById(this.run.map, this.run.state.currentNodeId);
    if (!node || !hasPendingEncounter(this.run)) return;
    // Shrine/Event nodes resolve on their own decision screen, which commits the
    // node or routes an ambush into combat; everything else is a combat encounter.
    if (node.type === "shrine" || node.type === "event") {
      const pending = this.saveStore.load().expedition?.pendingAmbush;
      if (pending) {
        const encounter = ambushEncounterForNode(this.run.state.mapSeed, node, pending, this.run.state.threatTier);
        this.saveRecovery.continueWhenSaved(() => { window.location.href = expeditionEncounterUrl(encounter) + "&ambush=" + pending; });
        return;
      }
      this.saveRecovery.continueWhenSaved(() => { window.location.href = `?screen=event&expedition=1&node=${node.id}`; });
      return;
    }
    this.saveRecovery.continueWhenSaved(() => {
      window.location.href = expeditionEncounterUrl(
        expeditionEncounterForNode(this.run.state.mapSeed, node, this.run.state.threatTier),
      );
    });
  }

  /** Autosave on every arrival back at the map, per the persistence design. */
  private autosave(): void {
    if (isExpeditionComplete(this.run)) {
      this.saveStore.clearExpedition();
      return;
    }
    this.saveStore.saveExpedition({
      mapSeed: this.run.state.mapSeed,
      chartVersion: this.run.state.chartVersion,
      finale: this.run.state.finale,
      threatTier: this.run.state.threatTier,
      currentNodeId: this.run.state.currentNodeId,
      clearedNodeIds: [...this.run.state.clearedNodeIds],
      build: this.run.state.build === null ? null : {
        ...this.run.state.build,
        weapons: this.run.state.build.weapons.map((weapon) => ({ ...weapon })),
        upgrades: this.run.state.build.upgrades.map((upgrade) => ({ ...upgrade })),
        transformation: cloneTransformationAffinityState(this.run.state.build.transformation),
      },
      metrics: this.run.state.metrics,
    });
  }

  private nodePosition(node: ExpeditionNode): { x: number; y: number } {
    const x = MAP_LEFT + (this.overview ? node.column * (MAP_RIGHT - MAP_LEFT) / (this.run.map.columns - 1) : node.column * 200 - this.offset);
    if (this.run.map.lanes === 5) return { x, y: 136 + node.lane * 57 };
    return { x, y: LANE_TOP + node.lane * LANE_GAP };
  }

  private render(): void {
    (window as unknown as { __expeditionState?: object }).__expeditionState = {
      currentNodeId: this.run.state.currentNodeId,
      cleared: this.run.state.clearedNodeIds.length,
      selectable: selectableNodeIds(this.run),
      focusedNodeId: selectableNodeIds(this.run)[this.focusIndex] ?? null,
      armedNodeId: this.armedNodeId,
      comms: this.comms, overview: this.overview, offset: this.offset,
      complete: isExpeditionComplete(this.run),
      seed: this.run.state.mapSeed,
      threatTier: this.run.state.threatTier,
    };
    this.root.removeAll(true);
    const currentNode = expeditionNodeById(this.run.map, this.run.state.currentNodeId)!;
    const currentTheme = ARENA_THEMES.find((theme) => theme.id === currentNode.themeId) ?? ARENA_THEMES[0]!;
    this.renderBackdrop(currentTheme);
    this.root.add(this.text(70, 32, "CONVOY ROUTE", IVORY, "24px"));
    const threat = threatTierDefinition(this.run.state.threatTier);
    this.root.add(this.text(70, 61, `THREAT ${threat.tier}  ${threat.name}`, threat.tier > 0 ? ORANGE : TEAL, "11px"));
    this.root.add(this.text(WIDTH - 70, 38, `SEED ${this.run.state.mapSeed}`, MUTED, "12px").setOrigin(1, 0));

    const build = this.run.state.build;
    const status = build ? (build.storedKit ? "KIT  •  " : "") + "HP " + Math.ceil(build.health) + "   LV " + build.level + "   SCRAP " + build.scrap : "ESCORT THE CONVOY";
    this.root.add(this.text(470, 42, status, IVORY, "14px", true));
    this.root.add(this.text(470, 65, (this.run.state.clearedNodeIds.length - 1) + " / 7 STOPS   •   " + (this.run.state.finale ?? "containment-underworld").replaceAll("-", " ").toUpperCase(), TEAL, "11px", true));
    for (const [x, label, toggle] of [[709, this.overview ? "M  DETAIL" : "M  OVERVIEW", true], [836, "C  CENTER", false]] as const) {
      const tab = this.add.rectangle(x, 69, 116, 28, 0x102738).setStrokeStyle(1, 0x46707b).setInteractive({useHandCursor:true});
      tab.on("pointerup", () => { if (!this.dragging) this.setView(toggle && !this.overview); });
      this.root.add([tab, this.text(x,69,label,TEAL,"12px",true)]);
    }
    const radio = this.add.rectangle(709, 32, 116, 27, 0x142637).setStrokeStyle(1,0x806243).setInteractive({useHandCursor:true});
    radio.on("pointerup", () => { if (!this.dragging && !this.travelling) this.toggleComms(); });
    this.root.add([radio,this.text(709,32,"I  COMMS","#ffcb78","12px",true)]);
    if (this.run.state.chartVersion) this.renderActs();
    this.renderEdges();
    this.renderNodes();
    this.renderIntelCard();
    if (this.comms) {
      const region = this.run.state.finale;
      const dispatch = region === "alien-hive" ? ["THE CHOIR", "Watch the pulse warning. Move out before the voices converge."]
        : region === "machine-foundry" ? ["FOUNDRY SOVEREIGN", "Watch for fabrication. Clear the reinforcements before they surround you."]
        : ["BASTION EATER","Watch the rush. Use its recovery window to strike the exposed node."];
      const shade = this.add.rectangle(480,270,960,540,0x040c18,.84).setInteractive();
      shade.on("pointerup", () => this.toggleComms());
      this.root.add([shade, this.add.rectangle(480,270,710,292,0x101e2d).setStrokeStyle(2,0x488598),
        this.text(153,151,"CONVOY COMMS   /   MISSION LOG",TEAL,"15px"),
        this.text(153,188,"ESCORT THE EVACUATION",IVORY,"24px"),
        this.text(153,228,"Six sectors. One gate. Each stop saves your progress. Your build lasts this run.",IVORY,"13px"),
        this.text(153,252,"Green clinic = depot    Gold silo = specialist shop    Orange = danger",IVORY,"13px"),
        this.text(153,296,"FINAL CONTACT   /   " + dispatch[0],ORANGE,"15px"),
        this.text(153,324,dispatch[1]!,IVORY,"13px"),
        this.text(480,384,"TAP TO CLOSE   •   I / ESC / B   RETURN TO ROUTE",TEAL,"13px",true)]);
      return;
    }

    if (isExpeditionComplete(this.run)) {
      this.root.add(this.add.rectangle(WIDTH / 2, HEIGHT / 2, 560, 130, PANEL).setStrokeStyle(2, TEAL_HEX).setDepth(60));
      this.root.add(this.text(WIDTH / 2, HEIGHT / 2 - 22, "EXPEDITION COMPLETE", TEAL, "24px", true).setDepth(61));
      this.root.add(this.text(WIDTH / 2, HEIGHT / 2 + 18, "The convoy escaped. ESC returns to the title.", IVORY, "13px", true).setDepth(61));
    } else {
      this.root.add(this.text(
        70,
        HEIGHT - 30,
        "ARROWS PREVIEW  •  ENTER CONFIRM  •  DRAG TO PAN  •  ESC BACK",
        MUTED,
        "12px",
      ));
    }
  }

  /** Presentation-only region dressing; route state and node readability stay code-owned. */
  private toggleComms(): void {
    this.armedNodeId = null;
    this.comms = !this.comms;
    this.render();
  }

  private renderBackdrop(theme: (typeof ARENA_THEMES)[number]): void {
    this.root.add(this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, theme.backdropColor));
    const backdropAsset = mapBackdropAssetForTheme(theme.id);
    if (this.textures.exists(CONVOY_CROSSING.id)) {
      const width = this.overview || this.reduced ? 960 : 1620;
      const left = width === 960 ? 0 : -this.offset * (width - WIDTH) / 620;
      this.root.add(this.add.image(left, width === 960 ? 90 : 0, CONVOY_CROSSING.id).setOrigin(0)
        .setDisplaySize(width, width / 3).setAlpha(0.9));
      const column = expeditionNodeById(this.run.map,this.run.state.currentNodeId)!.column;
      if (this.run.state.chartVersion && column >= 2 && this.textures.exists(backdropAsset.id)) {
        this.root.add(this.add.image(480,270,backdropAsset.id).setDisplaySize(1080,720).setAlpha(column >= 5 ? .27 : .16));
      }
      this.root.add(this.add.rectangle(480, 270, WIDTH, HEIGHT, 0x06101f, .28));
      this.root.add(this.add.rectangle(480, 45, WIDTH, 90, 0x040e1a, .74));
      this.root.add(this.add.rectangle(480, 523, WIDTH, 34, 0x040e1a, .84));
      this.root.add(this.text(WIDTH - 70, HEIGHT - 30, theme.name.toUpperCase(), IVORY, "11px").setOrigin(1, 0));
      return;
    }
    if (this.textures.exists(backdropAsset.id)) {
      // Full-bleed, like the shell backdrops. At 768x512 the plate stopped
      // 96px short of each edge while the route frame below spans the canvas,
      // so two misaligned rectangles framed the map.
      this.root.add(this.add.image(WIDTH / 2, HEIGHT / 2, backdropAsset.id)
        .setDisplaySize(1180, 787).setX(WIDTH / 2 + (this.overview || this.reduced ? 0 : 95 - this.offset * 0.30))
        .setAlpha(0.72));
    }
    this.root.add(this.add.rectangle(WIDTH / 2, HEIGHT / 2 + 10, WIDTH - 72, HEIGHT - 108, theme.backdropColor, 0.46)
      .setStrokeStyle(1, theme.floorTint, 0.2));
    const seed = this.run.state.mapSeed + this.run.state.currentNodeId * 17;
    // Distant transit towers share one draw layer. Their movement is slower
    // than the foreground chart, and never changes the intel horizon.
    const skyline = this.add.graphics();
    const shift = this.overview || this.reduced ? 0 : this.offset * .42;
    const moon = 755 - shift * .38;
    skyline.fillStyle(0x7cbace,.09).fillCircle(moon,219,96);
    skyline.lineStyle(2,0x92c7e0,.14).strokeCircle(moon,219,96);
    skyline.fillStyle(0x071523,.68).fillCircle(moon+18,209,88);
    for (let i=0; i<43; i++) {
      const x = i*31 - shift;
      const top = 400 - 27 - Math.abs(Math.sin(i*78 + seed))**4 * 125;
      skyline.fillStyle(0x08131e,.6).fillRect(x,top,28,401-top);
      skyline.fillStyle(0x659ab1,.22).fillRect(x,top,28,2);
      for (let j=0; j<3; j++) skyline.fillStyle(0xffc579,.24).fillRect(x+5+j*6,top+9,3,2);
      if (i % 4 === 1) {
        skyline.fillStyle(0x69929e,.34).fillRect(x+12,top-35,2,35);
        skyline.fillStyle(0xff8a4d,.5).fillCircle(x+13,top-35,2);
      }
    }
    this.root.add(skyline);
    this.root.add(this.text(WIDTH - 70, HEIGHT - 30, theme.name.toUpperCase(), MUTED, "11px").setOrigin(1, 0));
  }

  private currentBackdropAsset() {
    const currentNode = expeditionNodeById(this.run.map, this.run.state.currentNodeId);
    return mapBackdropAssetForTheme(currentNode?.themeId ?? "bastion-standard");
  }

  /** Preloads one likely destination after the current map has rendered. */
  private preloadLikelyNextBackdrop(): void {
    if (this.travelling || !this.scene.isActive()) return;
    const selectable = selectableNodeIds(this.run);
    const focusedId = selectable[this.focusIndex];
    const asset = likelyNextNodeBackdropAsset(this.run.map, this.run.state.currentNodeId, selectable, focusedId);
    if (asset.id === this.currentBackdropAsset().id || asset.id === this.backdropPreloadKey || this.textures.exists(asset.id)) return;
    this.backdropPreloadKey = asset.id;
    if (queueGameAssets(this, [asset]) > 0 && !this.load.isLoading()) {
      this.load.start();
    }
  }

  private signal(departure: boolean): void {
    const settings = this.saveStore.load().settings;
    const volume = settings.masterVolume * settings.uiVolume;
    if (!settings.soundEnabled || !volume || !("context" in this.sound)) return;
    const context = (this.sound as Phaser.Sound.WebAudioSoundManager).context;
    if (!context || context.state !== "running") return;
    const at = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const length = departure ? .32 : .09;
    oscillator.frequency.setValueAtTime(departure ? 208 : 540, at);
    oscillator.frequency.exponentialRampToValueAtTime(departure ? 624 : 720, at+length);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(.045*volume, at+.012);
    gain.gain.exponentialRampToValueAtTime(.0001, at+length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at+length);
  }

  private renderActs(): void {
    const current = expeditionNodeById(this.run.map,this.run.state.currentNodeId)!;
    const active = actIndex(Math.min(7,current.column+1));
    const step = this.overview ? (MAP_RIGHT-MAP_LEFT)/7 : 200;
    const left = MAP_LEFT - (this.overview ? 0 : this.offset);
    const rail = this.add.graphics();
    this.root.add(rail);
    for (const [index,start] of [0,3,6].entries()) {
      const x = left + (start-.5)*step;
      if (index > 0) {
        rail.lineStyle(1,0x84cfc9,.34);
        for (let y=107;y<395;y+=10) rail.lineBetween(x,y,x,y+4);
      }
      const end = left+([2.5,5.5,7.5][index]!)*step;
      const a = Math.max(40,x+5), b = Math.min(920,end-5);
      if (b-a < 130) continue;
      rail.fillStyle(index===active ? 0x23525a : 0x101e2d,.94).fillRoundedRect(a,89,b-a,18,4);
      this.root.add(this.text((a+b)/2,98,ACT_NAMES[index]!,index===active ? IVORY : MUTED,"11px",true));
    }
  }

  private renderEdges(): void {
    const lines = this.add.graphics().setDepth(1);
    const selected = selectableNodeIds(this.run)[this.focusIndex];
    const reachable = new Set([this.run.state.currentNodeId]);
    for (const node of this.run.map.nodes) {
      if (reachable.has(node.id)) for (const id of node.next) reachable.add(id);
    }
    for (const node of this.run.map.nodes) {
      const from = this.nodePosition(node);
      for (const nextId of node.next) {
        const target = expeditionNodeById(this.run.map, nextId)!;
        const to = this.nodePosition(target);
        const activeEdge = node.id === this.run.state.currentNodeId
          && selectableNodeIds(this.run).includes(nextId);
        const visible = this.isInsideIntelHorizon(target);
        const projection = node.id === selected;
        const visited = this.run.state.clearedNodeIds.includes(node.id) && this.run.state.clearedNodeIds.includes(nextId);
        const elbow = (from.x + to.x) / 2;
        lines.lineStyle(activeEdge || projection ? 7 : 4, 0x031020, visited || projection || activeEdge ? .9 : .45)
          .beginPath().moveTo(from.x,from.y).lineTo(elbow-22,from.y)
          .lineTo(elbow+22,to.y).lineTo(to.x,to.y).strokePath();
        lines.lineStyle(activeEdge || projection ? 3 : 1.5, projection ? 0xffcb78 : activeEdge ? TEAL_HEX : visited ? 0x70cba9 : 0x91acc5,
          activeEdge || projection || visited ? .95 : !reachable.has(node.id) ? .09 : visible ? .68 : .24);
        const mid = (from.x + to.x) / 2;
        lines.beginPath().moveTo(from.x, from.y).lineTo(mid - 22, from.y)
          .lineTo(mid + 22, to.y).lineTo(to.x, to.y).strokePath();
      }
    }
    this.root.add(lines);
  }

  private renderNodes(): void {
    const selectable = selectableNodeIds(this.run);
    const focusedId = selectable[this.focusIndex];
    for (const node of this.run.map.nodes) {
      const { x, y } = this.nodePosition(node);
      const presentation = nodePresentation(this.run, node.id);
      const intelVisible = this.isInsideIntelHorizon(node);
      const landmark = this.run.state.chartVersion && ["supply-depot","liberation","mini-boss","elite"].includes(node.type);
      const known = intelVisible || landmark;
      const focused = node.id === focusedId;
      const armed = node.id === this.armedNodeId;
      const fill = presentation === "current" ? 0x24506b
        : presentation === "reachable" ? 0x24384f
          : presentation === "cleared" ? 0x1a222e
            : presentation === "open" ? PANEL : 0x181f29;
      const stroke = armed ? 0xff9a52
        : presentation === "current" || focused ? TEAL_HEX
        : presentation === "reachable" ? 0x4f8ca3
          : presentation === "cleared" ? 0x2c3947 : 0x33475e;
      const radius = this.run.map.lanes === 5 && node.type !== "boss" ? 16 : node.type === "boss" ? 26 : node.type === "mini-boss" || node.type === "elite" ? 21 : 18;
      const medallion = this.add.circle(x, y, radius, fill)
        .setStrokeStyle(focused || armed ? 3 : 2, stroke)
        .setDepth(10)
        .setAlpha(!known ? 0.48 : presentation === "unreachable" ? 0.35 : presentation === "cleared" ? 0.55 : 1);
      this.root.add(medallion);
      const glyphColor = node.type === "boss" || node.type === "mini-boss" || node.type === "elite" ? ORANGE
        : node.type === "supply-depot" ? "#9cf7ad" : node.type === "liberation" ? "#ffce78"
        : presentation === "current" || presentation === "reachable" || focused ? TEAL : MUTED;
      if ((known || presentation==="current") && this.textures.exists("vanguard-contacts")) {
        const frame = presentation==="current" ? 0 : node.type==="boss" ? 7 : node.type==="supply-depot" ? 2
          : node.type==="liberation" ? 3 : node.type==="elite" || node.type==="mini-boss" ? 4
          : node.type==="event" ? 5 : node.type==="shrine" ? 6 : 1;
        const size = radius*(frame===0?2.85:2.38);
        const halo = this.add.circle(x,y,radius+2,0x071525,.82)
          .setStrokeStyle(focused?3:1.5,frame===0?0xffcb78:Phaser.Display.Color.HexStringToColor(glyphColor).color,focused?.98:.72);
        const model = this.add.image(x,y,"vanguard-contacts",frame).setDisplaySize(size,size)
          .setAlpha(presentation==="unreachable"?.52:1);
        this.root.add([halo,model]);
        if(!this.reduced && frame===0) {
          const hover=this.tweens.add({targets:model,y:y-3,duration:1150,yoyo:true,repeat:-1,ease:"Sine.inOut"});
          model.once("destroy",()=>hover.remove());
        }
      } else if (presentation === "current") {
        const ship = this.add.graphics();
        ship.fillStyle(0xffcb78).beginPath().moveTo(x+13,y).lineTo(x-10,y-10).lineTo(x-5,y).lineTo(x-10,y+10).closePath().fillPath();
        this.root.add(ship);
      } else if (known) {
        this.root.add(createNodeMedallionIcon(this, node.type, x, y, Phaser.Display.Color.HexStringToColor(glyphColor).color)
          .setDepth(11).setAlpha(presentation === "unreachable" ? 0.4 : 1));
      } else {
        this.root.add(this.text(x, y - 1, "?", MUTED, "16px", true).setDepth(11).setAlpha(0.7));
      }
      const objectiveMode = intelVisible
        ? expeditionEncounterForNode(this.run.state.mapSeed, node, this.run.state.threatTier).objectiveMode
        : null;
      if (objectiveMode && presentation !== 'unreachable' && presentation !== 'cleared') {
        this.root.add(createObjectiveBadgeIcon(this, objectiveMode, x + radius + 4, y - 9));
      }
      if (presentation === "cleared") {
        this.root.add(createClearedBadgeIcon(this, x + radius - 2, y + radius - 2).setAlpha(0.8));
      }
      if (intelVisible && presentation === "unreachable") {
        // A barred badge communicates a closed route without relying on desaturation.
        const closed = this.add.graphics().setDepth(12);
        closed.fillStyle(0x101720, 1).fillCircle(x + radius - 2, y + radius - 2, 5);
        closed.lineStyle(2, 0x8fa1b3, 1).lineBetween(x + radius - 5, y + radius - 2, x + radius + 1, y + radius - 2);
        this.root.add(closed);
      }
      if (focused || armed) {
        const brackets = this.add.graphics().setDepth(12).lineStyle(2, armed ? 0xff9a52 : TEAL_HEX, 1);
        const inset = radius + 5;
        for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
          brackets.beginPath().moveTo(x + dx * inset, y + dy * (inset - 6))
            .lineTo(x + dx * inset, y + dy * inset).lineTo(x + dx * (inset - 6), y + dy * inset).strokePath();
        }
        this.root.add(brackets);
        if (armed && this.overview) this.root.add(this.text(x, y + radius + 14, "READY", ORANGE, "9px", true).setDepth(12));
      }
      if (presentation === "current") {
        const pulse = this.add.circle(x, y, radius + 7).setStrokeStyle(2, TEAL_HEX, 0.85).setDepth(9);
        pulse.setName("current-pulse");
        this.root.add(pulse);
      }
      if (!this.overview && intelVisible && (presentation === "reachable" || presentation === "current")) {
        const label = presentation === "current" ? "CONVOY" : node.type === "combat" && node.chartVersion ? (objectiveMode ? objectiveModeLabel(objectiveMode).toUpperCase() : "PATROL") : node.type === "boss" ? "FINAL GATE" : node.type.replace("-", " ").toUpperCase();
        this.root.add(this.add.rectangle(x,y+radius+12,label.length*7.6+14,18,0x071522,.88));
        this.root.add(this.text(x,y+radius+12,label,presentation === "current" ? "#ffcb78" : focused ? IVORY : TEAL,"12px",true));
      }
      if (presentation === "reachable" && !this.comms) {
        const zone = this.add.zone(x - radius, y - radius, radius * 2, radius * 2).setOrigin(0, 0).setInteractive();
        zone.on("pointerover", (p: Phaser.Input.Pointer) => { if (!p.isDown && !this.travelling) this.focusNode(node.id); });
        zone.on("pointerup", (p: Phaser.Input.Pointer) => { if (!this.dragging && !this.travelling && p.getDistance() < 9) this.selectNode(node.id); });
        this.root.add(zone);
      }
    }
  }

  private isInsideIntelHorizon(node: ExpeditionNode): boolean {
    const current = expeditionNodeById(this.run.map, this.run.state.currentNodeId)!;
    return node.type === 'boss' || node.column <= current.column + 2 + this.mapRevealBonusColumns;
  }

  private renderIntelCard(): void {
    const selectable = selectableNodeIds(this.run);
    const focusedId = selectable[this.focusIndex];
    if (focusedId === undefined) {
      return;
    }
    const node = expeditionNodeById(this.run.map, focusedId)!;
    const theme = ARENA_THEMES.find((candidate) => candidate.id === node.themeId);
    const objectiveMode = expeditionEncounterForNode(
      this.run.state.mapSeed,
      node,
      this.run.state.threatTier,
    ).objectiveMode;
    const threat = node.type === "boss" ? "EXTREME"
      : node.type === "mini-boss" ? "SEVERE"
        : node.type === "elite" ? "HIGH"
          : node.type === "event" ? "UNKNOWN"
            : node.type === "shrine" ? "CHOICE"
              : node.type === "combat" || node.type === "liberation" ? (node.column >= 5 ? "ELEVATED" : "MODERATE") : "NONE";
    const accent = threat==="SEVERE"||threat==="EXTREME"||threat==="HIGH" ? 0xff8956 : 0x53dfdf;
    this.root.add(this.add.rectangle(WIDTH / 2, HEIGHT - 80, 752, 82, 0x071624,.96)
      .setStrokeStyle(1, this.armedNodeId === focusedId ? 0xff9a52 : 0x3b4d63).setDepth(20));
    this.root.add(this.add.rectangle(106,HEIGHT-80,4,80,accent));
    this.root.add(this.add.rectangle(854,HEIGHT-80,4,80,accent));
    const scrap = campaignNodeClearScrap(node.type, node.column);
    const xp = node.chartVersion ? convoyServiceXP(node.type,node.column) : 0;
    const benefit = node.type === "boss" ? "EVACUATION" : node.type === "shrine" || node.type === "event" ? "CHOICE" : (scrap ? "+" + scrap + " SCRAP • " : "") + (xp ? "+" + xp + " XP • " : "") + "SHOP";
    const shop = node.shopProfileId ? shopProfileById(node.shopProfileId) : null;
    const title = shop ? "LIBERATE  /  " + shop.name.toUpperCase() + "  •  " + Math.round(100*shop.priceMultiplier) + "% PRICES" + (shop.stock.repair ? "" : "  •  NO REPAIRS") : node.type !== "boss" ? NODE_LABELS[node.type] : node.themeId === "alien-hive" ? "THE CHOIR" : node.themeId === "machine-foundry" ? "FOUNDRY SOVEREIGN" : NODE_LABELS.boss;
    const distance = nextDepotDistance(this.run.map,node);
    const forecast = node.type === "boss" ? "FINAL CONTACT" : distance === 0 ? (this.run.state.build?.storedKit ? "KIT FULL • REPAIR AVAILABLE" : "REPAIR OR STORE A KIT")
      : distance === null ? "NO MORE DEPOTS" : "THEN DEPOT IN " + distance + (distance === 1 ? " STOP" : " STOPS");
    const objectiveSuffix = objectiveMode ? `  •  OBJECTIVE ${objectiveModeLabel(objectiveMode)}` : "";
    this.root.add(this.text(WIDTH / 2, HEIGHT - 103, `${title}${objectiveSuffix}`, TEAL, "15px", true).setDepth(21));
    this.root.add(this.text(
      WIDTH / 2,
      HEIGHT - 80,
      `${theme?.name ?? "Unknown region"}  •  THREAT ${threat}  •  ${benefit}  •  STOP ${node.column}/7`,
      MUTED,
      "12px",
      true,
    ).setDepth(21));
    this.root.add(this.text(
      WIDTH / 2,
      HEIGHT - 56,
      forecast + "    /    " + (this.armedNodeId === focusedId ? "CONFIRM AGAIN TO DEPLOY" : "GOLD LINE = NEXT ROUTE  •  CONFIRM TO ARM"),
      this.armedNodeId === focusedId ? ORANGE : MUTED,
      "12px",
      true,
    ).setDepth(21));
  }

  private text(
    x: number,
    y: number,
    content: string,
    color: string,
    size: string,
    centered = false,
  ): Phaser.GameObjects.Text {
    const label = this.add.text(x, y, content, {
      fontFamily: "Consolas, monospace",
      fontSize: size,
      color,
      align: centered ? "center" : "left",
    }).setResolution(uiTextResolution());
    if (centered) label.setOrigin(0.5, 0.5);
    return label;
  }
}
