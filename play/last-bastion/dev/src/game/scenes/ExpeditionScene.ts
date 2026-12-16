import { reportArcade } from "../save/ArcadeSave";
import Phaser from "phaser";
import { mapBackdropAssetForTheme } from "../assets/MapAssetManifest";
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
  expeditionNodeById,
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
  expeditionEncounterForNode,
  expeditionEncounterUrl,
  objectiveModeLabel,
} from "../expedition/ExpeditionEncounter";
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

/**
 * Task 38 behavior gate: the 20-node starchart screen with vector-authored
 * medallions and route lines. Traversal advances the dropship and autosaves
 * schema-v2 state on every arrival; node → encounter wiring is Task 39, so
 * selecting a node currently scouts it directly.
 */
export class ExpeditionScene extends Phaser.Scene {
  private saveStore!: LocalSaveStore;
  private run!: ExpeditionRun;
  private saveRecovery!: SaveHandoffRecovery;
  private root!: Phaser.GameObjects.Container;
  private focusIndex = 0;
  private travelling = false;
  private armedNodeId: number | null = null;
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
    // Persist the first chart too. A refresh before travelling must keep its seed.
    if (!this.saveStore.load().expedition && !new URLSearchParams(location.search).has("mapseed")) this.autosave();
  }

  preload(): void {
    queueGameAssets(this, [this.currentBackdropAsset()]);
  }

  create(): void {
    this.root = this.add.container(0, 0);
    window.addEventListener("keydown", this.handleKey);
    this.events.once("shutdown", () => { window.removeEventListener("keydown", this.handleKey); this.saveRecovery.destroy(); });
    this.input.gamepad?.on("down", (_pad: unknown, button: { index: number }) => {
      if (this.saveRecovery.active) { if (button.index === 0) this.saveRecovery.retry(); return; }
      if (this.travelling) return;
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
    token?.setScale(1 + Math.sin(this.pulseTime / 260) * 0.12);
  }

  /** `?mapseed=N` reviews a deterministic fresh chart; otherwise resume or roll. */
  private restoreOrStartRun(): ExpeditionRun {
    const params = new URLSearchParams(window.location.search);
    const requested = Number(params.get("mapseed"));
    const requestedThreatTier = normalizeThreatTier(Number(params.get("threat")));
    if (Number.isFinite(requested) && requested > 0) {
      return startExpeditionRun(Math.floor(requested), requestedThreatTier);
    }
    const saved = this.saveStore.load().expedition;
    if (saved) {
      const resumed = resumeExpeditionRun({
        mapSeed: saved.mapSeed,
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
    return startExpeditionRun((Date.now() % 100000) + 1, requestedThreatTier);
  }

  private readonly handleKey = (event: KeyboardEvent): void => {
    if (this.saveRecovery.active) return;
    if (this.travelling) {
      return;
    }
    switch (event.code) {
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
        event.preventDefault();
        window.location.href = "?screen=title";
        break;
    }
  };

  private moveFocus(step: number): void {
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
    const selectable = selectableNodeIds(this.run);
    const targetId = selectable[this.focusIndex];
    if (targetId === undefined) {
      return;
    }
    if (this.armedNodeId !== targetId) {
      this.armedNodeId = targetId;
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
    this.armedNodeId = targetId;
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

    this.travelling = true;
    const token = this.add.triangle(from.x, from.y, 0, -9, 8, 7, -8, 7, 0xffd36b)
      .setDepth(50)
      .setRotation(Math.atan2(to.y - from.y, to.x - from.x) + Math.PI / 2);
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
    const x = MAP_LEFT + (node.column / (this.run.map.columns - 1)) * (MAP_RIGHT - MAP_LEFT);
    return { x, y: LANE_TOP + node.lane * LANE_GAP };
  }

  private render(): void {
    (window as unknown as { __expeditionState?: object }).__expeditionState = {
      currentNodeId: this.run.state.currentNodeId,
      cleared: this.run.state.clearedNodeIds.length,
      selectable: selectableNodeIds(this.run),
      focusedNodeId: selectableNodeIds(this.run)[this.focusIndex] ?? null,
      armedNodeId: this.armedNodeId,
      complete: isExpeditionComplete(this.run),
      seed: this.run.state.mapSeed,
      threatTier: this.run.state.threatTier,
    };
    this.root.removeAll(true);
    const currentNode = expeditionNodeById(this.run.map, this.run.state.currentNodeId)!;
    const currentTheme = ARENA_THEMES.find((theme) => theme.id === currentNode.themeId) ?? ARENA_THEMES[0]!;
    this.renderBackdrop(currentTheme);
    this.root.add(this.text(70, 32, "EXPEDITION MAP", IVORY, "24px"));
    const threat = threatTierDefinition(this.run.state.threatTier);
    this.root.add(this.text(70, 61, `THREAT ${threat.tier}  ${threat.name}`, threat.tier > 0 ? ORANGE : TEAL, "11px"));
    this.root.add(this.text(WIDTH - 70, 38, `SEED ${this.run.state.mapSeed}`, MUTED, "12px").setOrigin(1, 0));

    this.renderEdges();
    this.renderNodes();
    this.renderIntelCard();

    if (isExpeditionComplete(this.run)) {
      this.root.add(this.add.rectangle(WIDTH / 2, HEIGHT / 2, 560, 130, PANEL).setStrokeStyle(2, TEAL_HEX).setDepth(60));
      this.root.add(this.text(WIDTH / 2, HEIGHT / 2 - 22, "EXPEDITION COMPLETE", TEAL, "24px", true).setDepth(61));
      this.root.add(this.text(WIDTH / 2, HEIGHT / 2 + 18, "The Bastion Eater's node is cleared. ESC returns to the title.", IVORY, "13px", true).setDepth(61));
    } else {
      this.root.add(this.text(
        70,
        HEIGHT - 30,
        "ARROWS / D-PAD PREVIEW  •  ENTER / A CONFIRM  •  ESC / B TITLE",
        MUTED,
        "12px",
      ));
    }
  }

  /** Presentation-only region dressing; route state and node readability stay code-owned. */
  private renderBackdrop(theme: (typeof ARENA_THEMES)[number]): void {
    this.root.add(this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, theme.backdropColor));
    const backdropAsset = mapBackdropAssetForTheme(theme.id);
    if (this.textures.exists(backdropAsset.id)) {
      // Full-bleed, like the shell backdrops. At 768x512 the plate stopped
      // 96px short of each edge while the route frame below spans the canvas,
      // so two misaligned rectangles framed the map.
      this.root.add(this.add.image(WIDTH / 2, HEIGHT / 2, backdropAsset.id)
        .setDisplaySize(WIDTH, WIDTH * (512 / 768))
        .setAlpha(0.72));
    }
    this.root.add(this.add.rectangle(WIDTH / 2, HEIGHT / 2 + 10, WIDTH - 72, HEIGHT - 108, theme.backdropColor, 0.46)
      .setStrokeStyle(1, theme.floorTint, 0.2));
    const seed = this.run.state.mapSeed + this.run.state.currentNodeId * 17;
    for (let index = 0; index < 9; index += 1) {
      const x = 80 + ((seed * (index + 3) * 13) % 800);
      const y = 88 + ((seed * (index + 5) * 7) % 360);
      const width = 24 + ((index * 19) % 70);
      this.root.add(this.add.rectangle(x, y, width, 2, theme.boundaryTint, 0.14).setAngle(index % 2 === 0 ? 0 : 90));
    }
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

  private renderEdges(): void {
    const lines = this.add.graphics().setDepth(1);
    for (const node of this.run.map.nodes) {
      const from = this.nodePosition(node);
      for (const nextId of node.next) {
        const target = expeditionNodeById(this.run.map, nextId)!;
        const to = this.nodePosition(target);
        const activeEdge = node.id === this.run.state.currentNodeId
          && selectableNodeIds(this.run).includes(nextId);
        const visible = this.isInsideIntelHorizon(target);
        lines.lineStyle(activeEdge ? 3 : 1.5, activeEdge ? TEAL_HEX : 0x33475e, activeEdge ? 0.95 : visible ? 0.7 : 0.08);
        lines.lineBetween(from.x, from.y, to.x, to.y);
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
      const radius = node.type === "boss" ? 26 : node.type === "mini-boss" || node.type === "elite" ? 21 : 18;
      const medallion = this.add.circle(x, y, radius, fill)
        .setStrokeStyle(focused || armed ? 3 : 2, stroke)
        .setDepth(10)
        .setAlpha(!intelVisible ? 0.1 : presentation === "unreachable" ? 0.35 : presentation === "cleared" ? 0.55 : 1);
      this.root.add(medallion);
      const glyphColor = presentation === "current" || presentation === "reachable" || focused
        ? (node.type === "boss" ? ORANGE : TEAL)
        : MUTED;
      if (intelVisible) {
        this.root.add(createNodeMedallionIcon(this, node.type, x, y, Phaser.Display.Color.HexStringToColor(glyphColor).color)
          .setDepth(11).setAlpha(presentation === "unreachable" ? 0.4 : 1));
      } else {
        this.root.add(this.text(x, y - 1, "?", MUTED, "16px", true).setDepth(11).setAlpha(0.12));
      }
      const objectiveMode = intelVisible
        ? expeditionEncounterForNode(this.run.state.mapSeed, node, this.run.state.threatTier).objectiveMode
        : null;
      if (objectiveMode) {
        this.root.add(createObjectiveBadgeIcon(this, objectiveMode, x + radius - 2, y - radius + 2));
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
        if (armed) this.root.add(this.text(x, y + radius + 14, "READY", ORANGE, "9px", true).setDepth(12));
      }
      if (presentation === "current") {
        const pulse = this.add.circle(x, y, radius + 7).setStrokeStyle(2, TEAL_HEX, 0.85).setDepth(9);
        pulse.setName("current-pulse");
        this.root.add(pulse);
      }
      if (presentation === "reachable") {
        const zone = this.add.zone(x - radius, y - radius, radius * 2, radius * 2).setOrigin(0, 0).setInteractive();
        zone.on("pointerover", () => this.focusNode(node.id));
        zone.on("pointerdown", () => this.selectNode(node.id));
        this.root.add(zone);
      }
    }
  }

  private isInsideIntelHorizon(node: ExpeditionNode): boolean {
    const current = expeditionNodeById(this.run.map, this.run.state.currentNodeId)!;
    return node.column <= current.column + 2 + this.mapRevealBonusColumns;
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
              : node.type === "combat" ? (node.column >= 5 ? "ELEVATED" : "MODERATE") : "NONE";
    this.root.add(this.add.rectangle(WIDTH / 2, HEIGHT - 78, 620, 70, PANEL)
      .setStrokeStyle(1, this.armedNodeId === focusedId ? 0xff9a52 : 0x3b4d63).setDepth(20));
    const objectiveSuffix = objectiveMode ? `  •  OBJECTIVE ${objectiveModeLabel(objectiveMode)}` : "";
    this.root.add(this.text(WIDTH / 2, HEIGHT - 90, `${NODE_LABELS[node.type]}${objectiveSuffix}`, TEAL, "15px", true).setDepth(21));
    this.root.add(this.text(
      WIDTH / 2,
      HEIGHT - 68,
      `${theme?.name ?? "Unknown region"}  •  THREAT ${threat}  •  COLUMN ${node.column + 1}/${this.run.map.columns}`,
      MUTED,
      "12px",
      true,
    ).setDepth(21));
    this.root.add(this.text(
      WIDTH / 2,
      HEIGHT - 48,
      this.armedNodeId === focusedId ? "ROUTE ARMED  •  CONFIRM AGAIN TO DEPLOY" : "PREVIEWING ROUTE  •  CONFIRM TO ARM",
      this.armedNodeId === focusedId ? ORANGE : MUTED,
      "10px",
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
