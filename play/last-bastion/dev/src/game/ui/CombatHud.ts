import {kitLabel} from "../equipment/FieldArmoury";
import Phaser from "phaser";
import { affinityHudModel } from "./AffinityHudModel";
import type { CombatScenario, CombatSnapshot, PowerupType } from "../combat/CombatSimulation";
import { DAMAGE_TYPE_COLOURS } from "../combat/damageTypes";
import {
  armourLabel,
  bonusHealthLabel,
  formatRunClock,
  healthBarView,
  waveCountdownView,
} from "../stats/formatStat";
import { WEAPON_CATALOG, type WeaponId } from "../content/weaponCatalog";
import {
  cadenceWeapons,
  cooldownRemainingFraction,
  formatCooldownSeconds,
  weaponTileAbbreviation,
} from "./CooldownPresentation";
import { uiSafeArea, uiTextResolution } from "../rendering/DisplayScaling";
import {
  DEFAULT_CONTROL_BINDINGS,
  gamepadBindingLabel,
  keyboardBindingLabel,
  type ControlBindings,
} from "../input/ControlBindings";
import { weaponTilePresentation } from "./WeaponTileFrames";
import { powerupStatusPresentation } from "./PowerupTileFrames";
import { combatPalette, type CombatPalette, type ColorVisionMode } from "./CombatPalette";
import {
  bossHudPresentation,
  statusAbbreviation,
  statusHudTiming,
} from "./CombatReadability";

interface CooldownTileView {
  readonly background: Phaser.GameObjects.Rectangle;
  readonly label: Phaser.GameObjects.Text;
  readonly binding: Phaser.GameObjects.Text;
  readonly timer: Phaser.GameObjects.Text;
  readonly overlay: Phaser.GameObjects.Graphics;
  readonly icon: Phaser.GameObjects.Image | null;
  centreX: number;
  centreY: number;
  readonly size: number;
}

interface StatusTrayView {
  readonly background: Phaser.GameObjects.Arc;
  readonly iconText: Phaser.GameObjects.Text;
  readonly image: Phaser.GameObjects.Image | null;
  readonly timer: Phaser.GameObjects.Text;
  readonly ring: Phaser.GameObjects.Graphics;
  readonly radius: number;
  type: PowerupType | null;
}


export class CombatHud {
  private readonly scene: Phaser.Scene;
  private readonly affinityText: Phaser.GameObjects.Text;
  private readonly affinityPanel: Phaser.GameObjects.Rectangle;
  private readonly healthFill: Phaser.GameObjects.Rectangle;
  private readonly bonusHealthFill: Phaser.GameObjects.Rectangle;
  private readonly shieldFill: Phaser.GameObjects.Rectangle;
  private readonly shieldTrack: Phaser.GameObjects.Rectangle;
  private readonly healthText: Phaser.GameObjects.Text;
  private readonly xpFill: Phaser.GameObjects.Rectangle;
  private readonly xpText: Phaser.GameObjects.Text;
  private readonly waveText: Phaser.GameObjects.Text;
  private readonly countdownText: Phaser.GameObjects.Text;
  private readonly countdownTrack: Phaser.GameObjects.Rectangle;
  private readonly countdownFill: Phaser.GameObjects.Rectangle;
  private readonly runClockText: Phaser.GameObjects.Text;
  private readonly statsText: Phaser.GameObjects.Text;
  private readonly scrapIcon: Phaser.GameObjects.Image;
  private readonly scrapText: Phaser.GameObjects.Text;
  private readonly weaponPips: Phaser.GameObjects.Rectangle[] = [];
  private readonly radarDot: Phaser.GameObjects.Arc;
  private readonly radarContacts: Phaser.GameObjects.Arc[] = [];
  private readonly radarRadius: number;
  private readonly fireModePanel: Phaser.GameObjects.Rectangle;
  private readonly fireModeText: Phaser.GameObjects.Text;
  private readonly statePanel: Phaser.GameObjects.Container;
  private readonly stateText: Phaser.GameObjects.Text;
  private readonly debugText: Phaser.GameObjects.Text;
  private readonly bossPanel: Phaser.GameObjects.Container;
  private readonly bossFill: Phaser.GameObjects.Rectangle;
  private readonly bossNumberText: Phaser.GameObjects.Text;
  private readonly bossNameText: Phaser.GameObjects.Text;
  private readonly bossPhaseText: Phaser.GameObjects.Text;
  private readonly productionArt: boolean;
  private readonly cooldownTimersEnabled: boolean;
  private readonly statusTray: StatusTrayView[] = [];
  private readonly actionTiles: CooldownTileView[] = [];
  private readonly cadenceTiles: CooldownTileView[] = [];
  private readonly radarCentre: Readonly<{ x: number; y: number }>;
  private fireModeBindingLabel: string;
  private readonly bindings: ControlBindings;
  private inputDevice: "keyboard" | "gamepad" = "keyboard";
  private readonly uiScale: 0.8 | 1 | 1.2;
  private readonly ownedObjects: Phaser.GameObjects.GameObject[];
  private readonly palette: CombatPalette;
  private previousEvadeReady: boolean | null = null;
  private previousUltimateReady: boolean | null = null;
  private previousKitReady: boolean | null = null;

  constructor(
    scene: Phaser.Scene,
    showDebug: boolean,
    productionArt = true,
    cooldownTimersEnabled = true,
    bindings: ControlBindings = DEFAULT_CONTROL_BINDINGS,
    radarSize: 0.75 | 1 | 1.25 = 1,
    uiScale: 0.8 | 1 | 1.2 = 1,
    colorVisionMode: ColorVisionMode = "standard",
    onPowerupInspect: (type: PowerupType | null) => void = () => {},
    private readonly affinityHudEnabled = true,
    onAffinityInspect: () => void = () => {},
  ) {
    const hudChildrenStart = scene.children.list.length;
    this.scene = scene;
    this.productionArt = productionArt;
    this.cooldownTimersEnabled = cooldownTimersEnabled;
    this.bindings = bindings;
    this.uiScale = uiScale;
    this.palette = combatPalette(colorVisionMode);
    const s = uiScale;
    const safe = uiSafeArea();
    this.radarRadius = 24 * radarSize * s;
    this.radarCentre = { x: safe.right - this.radarRadius, y: safe.top + this.radarRadius };
    this.fireModeBindingLabel = keyboardBindingLabel(bindings.keyboard.toggleFireMode);

    // Slim top-left dock: identity, HP, XP, Scrap. Code-drawn flat panel by
    // creator direction (18 Jul review) — minimal chrome, maximum play space.
    const dockWidth = 246 * s;
    scene.add.rectangle(safe.left, safe.top, dockWidth, 54 * s, 0x0b121c, 0.82).setOrigin(0)
      .setStrokeStyle(1, 0x334a60).setDepth(2000);
    this.statsText = scene.add.text(safe.left + 10 * s, safe.top + 5 * s, "", hudText("#c7d6e4", "10px")).setDepth(2001);
    scene.add.rectangle(safe.left + 10 * s, safe.top + 22 * s, 148 * s, 7 * s, 0x24131a).setOrigin(0, 0.5)
      .setStrokeStyle(1, 0x6e3442).setDepth(2001);
    this.healthFill = scene.add.rectangle(safe.left + 11 * s, safe.top + 22 * s, 146 * s, 5 * s, 0xe55a67).setOrigin(0, 0.5).setDepth(2002);
    this.healthText = scene.add.text(safe.left + 164 * s, safe.top + 17 * s, "", hudText("#e8929a", "10px")).setDepth(2001);
    // Overheal overlay: a lighter band inset from the right end of the health
    // track, on the health bar's own scale. Anchored right and drawn over the
    // full bar because bonus health is only obtainable at full health, so it
    // reads as "extra on top" without needing space the dock does not have.
    this.bonusHealthFill = scene.add.rectangle(safe.left + 157 * s, safe.top + 22 * s, 146 * s, 5 * s, 0xffd9a0)
      .setOrigin(1, 0.5).setDepth(2003).setVisible(false);
    // Shield rides directly under the health bar on the SAME pixel-per-point
    // scale (146px = maxHealth), not as its own full-width bar. Shield totals
    // are small — Shield Capacitor grants 1.5 a level against a health pool in
    // the tens — so a full-width bar would imply a second health pool.
    this.shieldTrack = scene.add.rectangle(safe.left + 10 * s, safe.top + 28 * s, 148 * s, 3 * s, 0x10202f)
      .setOrigin(0, 0.5).setDepth(2001).setVisible(false);
    this.shieldFill = scene.add.rectangle(safe.left + 11 * s, safe.top + 28 * s, 146 * s, 2 * s, 0x4f9dff)
      .setOrigin(0, 0.5).setDepth(2002).setVisible(false);
    scene.add.rectangle(safe.left + 10 * s, safe.top + 34 * s, 148 * s, 6 * s, 0x102b31).setOrigin(0, 0.5)
      .setStrokeStyle(1, 0x346d76).setDepth(2001);
    this.xpFill = scene.add.rectangle(safe.left + 11 * s, safe.top + 34 * s, 146 * s, 4 * s, 0x5de2e7).setOrigin(0, 0.5).setDepth(2002);
    this.xpText = scene.add.text(safe.left + 164 * s, safe.top + 29 * s, "", hudText("#7fd6da", "10px")).setDepth(2001);
    this.scrapIcon = scene.add.image(safe.left + 11 * s, safe.top + 42 * s, "scrap-shop-hud-v1", 0)
      .setDisplaySize(16 * s, 16 * s).setOrigin(0, 0.5).setDepth(2002).setVisible(false);
    this.scrapText = scene.add.text(safe.left + 24 * s, safe.top + 37 * s, "", hudText("#ffd36b", "10px"))
      .setDepth(2002).setVisible(false);
    for (let index = 0; index < 12; index += 1) {
      this.weaponPips.push(scene.add.rectangle(safe.left + (140 + index * 9) * s, safe.top + 42 * s, 7 * s, 5 * s, 0x273747)
        .setStrokeStyle(1, 0x4f6e8d).setDepth(2001));
    }
    for (let index = 0; index < 6; index += 1) {
      const view = createStatusTrayView(scene, safe.left + (22 + index * 44) * s, safe.top + 82 * s, productionArt, s);
      view.background.setInteractive({ useHandCursor: true })
        .on("pointerover", () => onPowerupInspect(view.type))
        .on("pointerout", () => onPowerupInspect(null));
      this.statusTray.push(view);
    }

    // Top-centre: wave and timer only. Roll/ultimate readiness already lives
    // on the bottom action bar, so the old dedicated panel is redundant.
    scene.add.rectangle(480, safe.top, 190 * s, 26 * s, 0x0b121c, 0.82).setOrigin(0.5, 0)
      .setStrokeStyle(1, 0x334a60).setDepth(2000);
    this.waveText = scene.add.text(480, safe.top + 5 * s, "", hudText("#ffffff", "13px"))
      .setOrigin(0.5, 0).setDepth(2001);
    // The countdown was a four-character suffix on the wave label and was easy
    // to miss (§11.6). Promoted to a draining bar with the numeric moved to the
    // left slot, mirrored by the run clock on the right. Both flank the wave
    // label rather than sitting under the panel: `bossPanel`'s name text sits at
    // y=42 and the panel ends at y=37, so there is no free row below it.
    this.countdownText = scene.add.text(480 - 88 * s, safe.top + 7 * s, "", hudText("#ffd36b", "9px"))
      .setOrigin(0, 0).setDepth(2001).setVisible(false);
    this.runClockText = scene.add.text(480 + 88 * s, safe.top + 7 * s, "", hudText("#8fb2c9", "9px"))
      .setOrigin(1, 0).setDepth(2001);
    this.countdownTrack = scene.add.rectangle(480, safe.top + 21 * s, 150 * s, 3 * s, 0x2a2418)
      .setOrigin(0.5).setDepth(2001).setVisible(false);
    this.countdownFill = scene.add.rectangle(480 - 75 * s, safe.top + 21 * s, 150 * s, 3 * s, 0xffd36b)
      .setOrigin(0, 0.5).setDepth(2002).setVisible(false);

    scene.add.circle(this.radarCentre.x, this.radarCentre.y, this.radarRadius, 0x0b121c, 0.82)
      .setStrokeStyle(1, 0x334a60).setDepth(2000);
    this.radarDot = scene.add.circle(this.radarCentre.x, this.radarCentre.y, 3 * s, 0x68e4e8).setDepth(2002);
    for (let index = 0; index < 64; index += 1) {
      this.radarContacts.push(scene.add.circle(this.radarCentre.x, this.radarCentre.y, 1.5 * s, 0xe55a67)
        .setDepth(2001).setVisible(false));
    }
    const fireModeY = safe.top + this.radarRadius * 2 + 12 * s;
    this.fireModePanel = scene.add.rectangle(safe.right - 40 * s, fireModeY, 80 * s, 18 * s, 0x0b121c, 0.88)
      .setStrokeStyle(1, 0x68e4e8).setDepth(2000);
    this.fireModeText = scene.add.text(safe.right - 40 * s, fireModeY, "", hudText("#68e4e8", "9px"))
      .setOrigin(0.5).setDepth(2001);

    this.affinityPanel = scene.add.rectangle(safe.right - 123 * s, fireModeY + 38 * s, 246 * s, 40 * s, 0x0b121c, 0.88).setStrokeStyle(1, 0x52677b).setDepth(2000).setVisible(false)
      .setInteractive({ useHandCursor: true }).on("pointerdown", onAffinityInspect);
    this.affinityText = scene.add.text(safe.right - 6 * s, fireModeY + 22 * s, "", {
      ...hudText("#c7d6e4", "9px"), align: "right", lineSpacing: 4,
    }).setOrigin(1, 0).setDepth(2001).setVisible(false);

    const actionDefinitions = [
      { label: "ROLL", binding: keyboardBindingLabel(bindings.keyboard.evade), color: 0x68e4e8, frame: 0 },
      { label: "ULT", binding: keyboardBindingLabel(bindings.keyboard.ultimate), color: 0xffa31a, frame: 1 },
      { label: "KIT", binding: keyboardBindingLabel(bindings.keyboard.kit), color: 0x9f7aea, frame: 2 },
      { label: "ACT", binding: keyboardBindingLabel(bindings.keyboard.interact), color: 0xb9ef62, frame: 7 },
    ] as const;
    actionDefinitions.forEach((definition, index) => {
      this.actionTiles.push(createCooldownTile(
        scene,
        480 + (378 + index * 68 - 480) * s,
        safe.bottom - 26 * s,
        54 * s,
        definition.label,
        definition.binding,
        definition.color,
        productionArt ? definition.frame : undefined,
      ));
    });
    for (let index = 0; index < 7; index += 1) {
      const tile = createCooldownTile(scene, 480, safe.bottom - 79 * s, 34 * s, "", "AUTO", 0xffb982, productionArt ? 2 : undefined);
      setCooldownTileVisible(tile, false);
      this.cadenceTiles.push(tile);
    }

    const stateBackground = productionArt
      ? scene.add.image(0, 0, "hud-panels-v1", 4).setDisplaySize(440 * s, 138 * s)
      : scene.add.rectangle(0, 0, 440 * s, 138 * s, 0x0b121c, 0.96).setStrokeStyle(3, 0x68e4e8);
    this.stateText = scene.add.text(0, 0, "", {
      ...hudText("#ffffff", "24px"),
      align: "center",
      stroke: "#101720",
      strokeThickness: 5,
    }).setOrigin(0.5);
    this.statePanel = scene.add.container(480, 270, [stateBackground, this.stateText])
      .setDepth(2100).setVisible(false);

    this.debugText = scene.add.text(safe.left, safe.bottom - 23 * s, "", {
      ...hudText("#8fb2c9", "10px"),
      backgroundColor: "#0b121ccc",
      padding: { x: 5, y: 3 },
    }).setDepth(2000).setVisible(showDebug);

    // Minimal boss readout (18 Jul creator direction): name above a single
    // horizontal bar, with the health number set inside the bar itself. No
    // portrait — the name and phase already identify the threat.
    this.bossNameText = scene.add.text(0, -18, "", hudText("#ffb15c", "13px")).setOrigin(0.5);
    const bossBar = scene.add.rectangle(0, 2, 460, 16, 0x2b1714)
      .setOrigin(0.5).setStrokeStyle(1, 0x75382d);
    this.bossFill = scene.add.rectangle(-228, 2, 456, 12, 0xe5493a)
      .setOrigin(0, 0.5);
    this.bossNumberText = scene.add.text(0, 2, "", {
      ...hudText("#fff1dc", "11px"),
      stroke: "#2b1714",
      strokeThickness: 3,
    }).setOrigin(0.5);
    this.bossPhaseText = scene.add.text(0, 16, "", hudText("#c48f6c", "9px")).setOrigin(0.5);
    this.bossPanel = scene.add.container(480, 60, [bossBar, this.bossFill, this.bossNameText, this.bossNumberText, this.bossPhaseText])
      .setScale(s).setDepth(2050).setVisible(false);

    this.ownedObjects = scene.children.list.slice(hudChildrenStart);
    for (const child of this.ownedObjects) {
      if (
        child instanceof Phaser.GameObjects.Text
        || child instanceof Phaser.GameObjects.Rectangle
        || child instanceof Phaser.GameObjects.Image
        || child instanceof Phaser.GameObjects.Container
        || child instanceof Phaser.GameObjects.Graphics
        || child instanceof Phaser.GameObjects.Arc
      ) {
        if (child.depth < 2000) continue;
        child.setScrollFactor(0);
      }
      if (child instanceof Phaser.GameObjects.Text) {
        const baseFontSize = Number.parseFloat(String(child.style.fontSize));
        if (Number.isFinite(baseFontSize)) child.setFontSize(Math.round(baseFontSize * this.uiScale));
        child.setResolution(uiTextResolution());
      }
    }
  }

  destroy(): void {
    for (const child of this.ownedObjects) {
      if (child.active) child.destroy();
    }
  }

  setInputDevice(device: "keyboard" | "gamepad"): void {
    if (this.inputDevice === device) return;
    this.inputDevice = device;
    this.fireModeBindingLabel = device === "gamepad"
      ? gamepadBindingLabel(this.bindings.gamepad.toggleFireMode)
      : keyboardBindingLabel(this.bindings.keyboard.toggleFireMode);
    (["evade", "ultimate", "kit", "interact"] as const).forEach((action, index) => {
      this.actionTiles[index]?.binding.setText(device === "gamepad"
        ? gamepadBindingLabel(this.bindings.gamepad[action])
        : keyboardBindingLabel(this.bindings.keyboard[action]));
    });
  }

  update(
    snapshot: CombatSnapshot,
    paused: boolean,
    activeEffectCount: number,
    performanceLabel = "",
  ): void {
    const affinity = this.affinityHudEnabled ? affinityHudModel(snapshot.transformation) : null;
    this.affinityPanel.setVisible(affinity !== null);
    this.affinityText.setVisible(affinity !== null);
    if (affinity) {
      this.affinityText.setText(`${affinity.title}\n${affinity.detail}`);
      this.affinityText.setScale(Math.min(1, 234 * this.uiScale / Math.max(1, this.affinityText.width)));
    }
    // Clamped: without this the fill scales past 1 and overflows its frame the
    // moment health can exceed maximum (see the overheal note in the plan).
    const bars = healthBarView(
      snapshot.playerHealth,
      snapshot.playerMaxHealth,
      snapshot.playerShield,
      snapshot.playerMaxShield,
      snapshot.playerBonusHealth,
    );
    this.healthFill.setScale(Math.max(bars.healthFraction, 0.001), 1);
    this.bonusHealthFill.setVisible(bars.bonusVisible)
      .setScale(Math.max(bars.bonusFraction, 0.001), 1);
    this.shieldTrack.setVisible(bars.shieldTrackVisible);
    this.shieldFill.setVisible(bars.shieldFillVisible)
      .setScale(Math.max(bars.shieldFraction, 0.001), 1);
    this.xpFill.setScale(Math.max(snapshot.experience / snapshot.experienceForNextLevel, 0.001), 1);
    const evasiveCooldownDuration = snapshot.heroPresentation.evasiveDurationSeconds
      + snapshot.heroPresentation.evasiveRecoverySeconds;
    this.waveText.setText(snapshot.denyObjective?.status === "active"
      ? `DENY  CORRUPTION ${Math.round(snapshot.denyObjective.corruption * 100)}%`
      : snapshot.collectObjective?.status === "active"
        ? `RECOVER ${snapshot.collectObjective.collected}/${snapshot.collectObjective.total}  ${Math.ceil(snapshot.collectObjective.remainingSeconds)}s`
      : snapshot.escortObjective?.status === "active"
        ? `ESCORT ${Math.round(snapshot.escortObjective.progress * 100)}%`
      : snapshot.scenario
      ? SCENARIO_LABELS[snapshot.scenario]
      : snapshot.stressProfile
        ? `STRESS ${snapshot.stressProfile}`
        : snapshot.operation?.opening && snapshot.density.waveElapsedSeconds<5 ? "SOUTH OPEN"
        : snapshot.operation ? `OP ${snapshot.operation.wave} · ${snapshot.operation.title.toUpperCase()}` : `WAVE ${snapshot.waveNumber}/${snapshot.totalWaves}`);
    const countdown = waveCountdownView(
      snapshot.density.waveElapsedSeconds,
      snapshot.density.waveDurationSeconds,
      snapshot.density.timerEndsWave,
      snapshot.status === "combat",
    );
    this.countdownText.setVisible(countdown.visible);
    this.countdownTrack.setVisible(countdown.visible);
    this.countdownFill.setVisible(countdown.visible);
    if (countdown.visible) {
      const urgentColour = countdown.urgent ? "#ff8f6b" : "#ffd36b";
      this.countdownText.setText(`${countdown.remainingSeconds}s`);
      setHudColor(this.countdownText, urgentColour);
      // Scale, not resize: the fill is left-origin so scaling drains it from the
      // right. Guarded above zero because a zero scale can leave a stray pixel.
      this.countdownFill
        .setScale(Math.max(countdown.remainingFraction, 0.001), 1)
        .setFillStyle(countdown.urgent ? 0xff8f6b : 0xffd36b, 1);
    }
    this.runClockText.setText(formatRunClock(snapshot.runMetrics.elapsedSeconds));
    const shieldLabel = snapshot.operation?.scoutShield
      ? (snapshot.playerShield<=0?"  SH ×":snapshot.playerShield<snapshot.playerMaxShield?"  SH ◇":"  SH ◆")
      : snapshot.playerShield > 0 ? `  +SH${Math.ceil(snapshot.playerShield)}` : "";
    const bonusLabel = bonusHealthLabel(snapshot.playerBonusHealth);
    const passiveState = snapshot.heroPresentation.id === "marine"
      ? snapshot.playerEntrenched ? "  ENTRENCHED" : ""
      : snapshot.heroPresentation.id === "medic"
        ? `  TRIAGE ${snapshot.medicTriageHits}/6`
        : snapshot.heroPresentation.id === "assault"
          ? `  MOMENTUM ${snapshot.assaultMomentumStacks}/5`
          : snapshot.heroPresentation.id === "tactician"
            ? `  DESIGNATED ${snapshot.tacticianDesignatedTargetCount}`
            : snapshot.scoutSlipstreamSeconds ? `  SLIPSTREAM ${snapshot.scoutSlipstreamSeconds.toFixed(1)}s` : "";
    const flags = `${snapshot.playerSlowed ? "  SLOWED" : ""}${snapshot.playerTethered ? "  TETHERED" : ""}${passiveState}`;
    this.statsText.setText(
      `${snapshot.heroPresentation.displayName.toUpperCase()}  •  LV ${snapshot.level}`
      + `${armourLabel(snapshot.playerArmour, snapshot.playerFlatDamageReduction)}${flags}`,
    );
    this.healthText.setText(`${Math.ceil(snapshot.playerHealth)}/${Math.ceil(snapshot.playerMaxHealth)}${bonusLabel}${shieldLabel}`);
    this.xpText.setText(`XP ${snapshot.experience}/${snapshot.experienceForNextLevel}${snapshot.fieldRecord?.points?"  +"+snapshot.fieldRecord.points+" SP":""}`);
    const scrapVisible = snapshot.securedScrap > 0 || snapshot.scenario === "scrap-shop";
    const secured = snapshot.events.some((event) => event.type === "scrap-secured");
    const spent = snapshot.events.some((event) => event.type === "scrap-spent");
    const scrapFrame = spent ? 2 : secured ? 1 : 0;
    this.scrapIcon.setVisible(scrapVisible && this.scrapIcon.texture.key !== "__MISSING");
    if (this.scrapIcon.texture.key !== "__MISSING" && this.scrapIcon.texture.has(String(scrapFrame))) {
      this.scrapIcon.setFrame(scrapFrame);
    }
    this.scrapText.setVisible(scrapVisible).setText(`${snapshot.securedScrap}`);
    const playerRadar = radarPosition(snapshot.playerPosition, snapshot.arena, this.radarCentre, this.radarRadius);
    this.radarDot.setPosition(playerRadar.x, playerRadar.y);
    this.radarContacts.forEach((contact, index) => {
      const enemy = snapshot.enemies[index];
      if (!enemy) {
        contact.setVisible(false);
        return;
      }
      const point = radarPosition(enemy.position, snapshot.arena, this.radarCentre, this.radarRadius);
      const major = enemy.rank === "boss" || enemy.rank === "mini-boss";
      contact.setPosition(point.x, point.y)
        .setRadius(major ? 2.5 : enemy.rank === "elite" ? 2 : 1.5)
        .setFillStyle(major
          ? this.palette.bossThreat
          : enemy.rank === "elite" ? this.palette.eliteThreat : this.palette.standardThreat)
        .setVisible(true);
    });
    this.fireModePanel.setStrokeStyle(1, snapshot.autoFireEnabled ? 0x68e4e8 : 0xffb15c);
    this.fireModeText
      .setText(snapshot.autoFireEnabled ? `${this.fireModeBindingLabel} AUTO` : `${this.fireModeBindingLabel} MANUAL`);
    setHudColor(this.fireModeText, snapshot.autoFireEnabled ? "#68e4e8" : "#ffb15c");
    this.statusTray.forEach((view, index) => {
      const buff = snapshot.activeBuffs[index];
      if (!buff) {
        view.type = null;
        setStatusTrayVisible(view, false);
        return;
      }
      view.type = buff.type;
      setStatusTrayVisible(view, true);
      updateStatusTrayView(view, buff.type, buff.remainingSeconds, buff.durationSeconds);
    });
    updateCooldownTile(
      this.actionTiles[0]!, snapshot.evasiveCooldownRemainingSeconds,
      evasiveCooldownDuration, snapshot.evasiveReady, false,
      this.cooldownTimersEnabled,
    );
    this.actionTiles[0]!.label.setText(this.actionTiles[0]!.icon ? "" : snapshot.heroPresentation.evasiveName.toUpperCase());
    if (snapshot.evasiveReady && this.previousEvadeReady === false) this.flashActionTile(this.actionTiles[0]!);
    this.previousEvadeReady = snapshot.evasiveReady;
    updateCooldownTile(
      this.actionTiles[1]!, snapshot.ultimateCooldownRemainingSeconds,
      snapshot.heroPresentation.ultimateCooldownSeconds, snapshot.ultimateReady, false,
      this.cooldownTimersEnabled,
    );
    this.actionTiles[1]!.label.setText(this.actionTiles[1]!.icon ? "" : snapshot.heroPresentation.ultimateName.toUpperCase());
    if (snapshot.ultimateReady && this.previousUltimateReady === false) this.flashActionTile(this.actionTiles[1]!);
    this.previousUltimateReady = snapshot.ultimateReady;
    const kitReady = !!snapshot.fieldRecord?.primary || snapshot.uraniumKitAvailable || Boolean(snapshot.fieldKit);
    this.actionTiles[2]!.label.setText(
      snapshot.fieldRecord?.primary ? kitLabel(snapshot.fieldRecord.primary).slice(0,5).toUpperCase() : snapshot.fieldKit ? (snapshot.fieldKit === "medkit" ? "HEAL" : "EMP") : this.actionTiles[2]!.icon ? "" : snapshot.uraniumKitAvailable ? "U-25" : "KIT",
    );
    this.actionTiles[2]!.icon?.setVisible(!snapshot.fieldKit&&!snapshot.fieldRecord?.primary).setFrame(snapshot.uraniumKitAvailable ? 3 : 4);
    updateCooldownTile(
      this.actionTiles[2]!, 0, 1, kitReady, !kitReady,
      this.cooldownTimersEnabled,
    );
    if (kitReady && this.previousKitReady === false) this.flashActionTile(this.actionTiles[2]!);
    this.previousKitReady = kitReady;
    const nearbyChest = snapshot.supplyChests.find((chest) => chest.variant === "sealed" && chest.playerInRange);
    const fenceReady = Boolean(snapshot.fence?.playerNearSwitch && snapshot.fence.ready);
    const canInteract = Boolean(nearbyChest) || fenceReady;
    updateCooldownTile(this.actionTiles[3]!, 0, 1, canInteract, !canInteract, this.cooldownTimersEnabled,
      nearbyChest ? "OPEN" : "FENCE");

    // The quiet identity lab deliberately exposes every requested tile at the
    // real 34 px cadence-row size. Campaign HUD behavior remains cadence-only.
    const mounts=snapshot.fieldRecord?snapshot.weaponInventory.rack:null;
    const slowWeapons = mounts?mounts.map(r=>snapshot.equippedWeapons.find(w=>w.instanceId===r.tile?.instanceId)):(snapshot.scenario === "weapon-review"
      ? snapshot.equippedWeapons
      : cadenceWeapons(snapshot.equippedWeapons)).slice(0, this.cadenceTiles.length);
    this.cadenceTiles.forEach((tile, index) => {
      const weapon = slowWeapons[index];
      if(!weapon&&mounts?.[index]){
        moveCooldownTile(tile,480+(index-(mounts.length-1)/2)*42*this.uiScale,uiSafeArea().bottom-79*this.uiScale);
        setCooldownTileVisible(tile,true);
        tile.icon?.setVisible(false);
        tile.label.setText("+");
        tile.binding.setColor("#cad6e0").setText(mounts[index]!.weaponClass.toUpperCase());
        updateCooldownTile(tile,0,1,false,false,false);
        return;
      }
      if (!weapon) {
        setCooldownTileVisible(tile, false);
        return;
      }
      moveCooldownTile(
        tile,
        480 + (index - (slowWeapons.length - 1) / 2) * 42 * this.uiScale,
        uiSafeArea().bottom - 79 * this.uiScale,
      );
      setCooldownTileVisible(tile, true);
      tile.label.setText(tile.icon ? "" : weaponTileAbbreviation(weapon.weaponId));
      if (tile.icon) {
        const presentation = weaponTilePresentation(weapon.weaponId);
        tile.icon.setTexture(presentation.texture, presentation.frame)
          .setVisible(true);
      }
      tile.binding.setColor(mounts?["#cad6e0","#85f8b1","#80c8ff","#d49aff","#ffae54"][(mounts[index]?.tile?.tier??1)-1]!:"#d3e2ec");
      tile.binding.setText(mounts?"T"+mounts[index]?.tile?.tier:weapon.stats.firesAutomatically ? "SYNC" : snapshot.autoFireEnabled ? "AUTO" : "FIRE");
      updateCooldownTile(
        tile,
        mounts&&weapon.cooldownDurationSeconds<.8?0:weapon.cooldownRemainingSeconds,
        weapon.cooldownDurationSeconds,
        !!mounts&&weapon.cooldownDurationSeconds<.8||weapon.cooldownRemainingSeconds <= 0,
        false,
        !mounts&&this.cooldownTimersEnabled,
      );
    });
    this.weaponPips.forEach((pip, index) => {
      const weapon = snapshot.equippedWeapons[index];
      pip.setFillStyle(weapon ? weaponPipColor(weapon.weaponId) : 0x273747);
    });
    this.debugText.setText(
      `state=${snapshot.heroState} enemies=${snapshot.enemies.length}/${snapshot.density.liveCap || "-"} peak=${snapshot.density.peakLiveEnemies} threat=${snapshot.density.threatSpawned}/${snapshot.density.threatBudget} queue=${snapshot.density.queuedSpawns} hostile=${snapshot.enemyProjectiles.length}/${snapshot.density.projectileBudget} pPeak=${snapshot.density.peakEnemyProjectiles} blocked=${snapshot.density.spawnCapBlockedSeconds.toFixed(1)}s effects=${activeEffectCount}${performanceLabel ? ` perf=${performanceLabel}` : ""}`,
    );
    const boss = snapshot.enemies.find((enemy) => enemy.rank === "boss" || enemy.rank === "mini-boss");
    const bossModel = bossHudPresentation(snapshot.enemies);
    this.bossPanel.setVisible(Boolean(boss));
    if (boss) {
      const healthRatio = boss.health / boss.maxHealth;
      this.bossFill.setScale(Math.max(healthRatio, 0.001), 1)
        .setFillStyle(healthRatio <= 0.2 ? 0xff8a3d : 0xe5493a);
      const enrage = healthRatio <= 0.2 ? "FRENZY" : healthRatio <= 0.5 ? "ENRAGED" : "";
      const isBrood = boss.miniBossKind === "brood-warden";
      const isRift = boss.miniBossKind === "rift-stalker";
      const isSynapse = boss.miniBossKind === "synapse-herald";
      const isAssembly = boss.miniBossKind === "assembly-prime";
      const isRegent = boss.miniBossKind === "storm-regent";
      const isAbominationPrime = boss.miniBossKind === "abomination-prime";
      const isFinalBoss = boss.type === "bastion-eater";
      const name = isFinalBoss ? "THE BASTION EATER" : isBrood ? "BROOD WARDEN" : isRift ? "RIFT STALKER" : isSynapse ? "SYNAPSE HERALD" : isAssembly ? "ASSEMBLY PRIME" : isRegent ? "STORM REGENT" : isAbominationPrime ? "ABOMINATION PRIME" : "SIEGE CRUSHER";
      const phase = isFinalBoss ? boss.bastionEaterPhase : isBrood ? boss.broodWardenPhase : isRift ? boss.riftStalkerPhase : isSynapse ? boss.synapseHeraldPhase : isAssembly ? boss.assemblyPrimePhase : isRegent ? boss.stormRegentPhase : isAbominationPrime ? boss.abominationPrimePhase : boss.siegeCrusherPhase;
      this.bossNameText.setText(snapshot.operation?.plague?"PLAGUE MOTHER":bossModel?.name ?? name);
      this.bossNumberText.setText(bossModel?.healthLabel ?? `${Math.ceil(boss.health)} / ${boss.maxHealth}`);
      this.bossPhaseText.setText(`${(phase ?? "stalk").toUpperCase()}${enrage ? `  •  ${enrage}` : ""}`);
    }
    if (bossModel) this.bossPhaseText.setText(bossModel.phaseLabel);

    let message = "";
    if (paused) message = "PAUSED\nESC  RESUME   •   X  ABANDON RUN";
    else if (snapshot.status === "intermission") message = "WAVE CLEARED";
    else if (snapshot.status === "victory") message = "BASTION SECURED\nPress Enter to restart";
    else if (snapshot.status === "defeat") message = `${snapshot.heroPresentation.displayName.toUpperCase()} DOWN\nPress Enter to restart`;
    this.stateText.setText(message);
    const size = Math.round((paused ? 16 : 24) * this.uiScale);
    if (this.stateText.style.fontSize !== size + "px") this.stateText.setFontSize(size);
    this.statePanel.setVisible(message.length > 0);
  }

  private flashActionTile(tile: CooldownTileView): void {
    this.scene.tweens.killTweensOf([tile.background, tile.icon].filter(Boolean));
    tile.background.setAlpha(1);
    tile.icon?.setAlpha(1);
    this.scene.tweens.add({
      targets: [tile.background, ...(tile.icon ? [tile.icon] : [])],
      alpha: 0.42,
      duration: 100,
      yoyo: true,
      repeat: 1,
    });
  }
}

function createStatusTrayView(
  scene: Phaser.Scene,
  x: number,
  y: number,
  productionArt: boolean,
  scale = 1,
): StatusTrayView {
  const radius = 19 * scale;
  const background = scene.add.circle(x, y, radius, 0x101923, 0.98)
    .setStrokeStyle(2, 0x52677b).setDepth(2020).setVisible(false);
  const iconText = scene.add.text(x, y - 3 * scale, "", hudText("#ffffff", "10px"))
    .setOrigin(0.5).setDepth(2021).setVisible(false);
  const image = productionArt
    ? scene.add.image(x, y - 2 * scale, "uranium-status-v1").setDisplaySize(30 * scale, 30 * scale).setDepth(2021).setVisible(false)
    : null;
  const timer = scene.add.text(x, y + 11 * scale, "", hudText("#ffffff", "8px"))
    .setOrigin(0.5).setDepth(2023).setVisible(false);
  const ring = scene.add.graphics().setDepth(2022).setVisible(false);
  return { background, iconText, image, timer, ring, radius, type: null };
}

function setStatusTrayVisible(view: StatusTrayView, visible: boolean): void {
  view.background.setVisible(visible);
  view.iconText.setVisible(visible && view.image === null);
  view.image?.setVisible(visible);
  view.timer.setVisible(visible);
  view.ring.setVisible(visible);
  if (!visible) view.ring.clear();
}

function updateStatusTrayView(
  view: StatusTrayView,
  type: PowerupType,
  remainingSeconds: number,
  durationSeconds: number,
): void {
  const x = view.background.x;
  const y = view.background.y;
  const timing = statusHudTiming(remainingSeconds, durationSeconds);
  view.background.setFillStyle(statusColor(type), 0.3)
    .setStrokeStyle(2, timing.urgent ? 0xffc35a : statusColor(type), 0.95);
  view.iconText.setText(statusAbbreviation(type));
  if (view.image) {
    const presentation = powerupStatusPresentation(type);
    view.image.setTexture(presentation.texture, presentation.frame);
  }
  view.timer.setText(timing.timerLabel);
  setHudColor(view.timer, timing.urgent ? "#ffd36b" : "#ffffff");
  view.ring.clear();
  view.ring.lineStyle(Math.max(2, view.radius * 4 / 19), 0x071018, 0.88).beginPath()
    .arc(x, y, view.radius + 2, -Math.PI / 2, Math.PI * 1.5, false).strokePath();
  if (timing.fraction > 0) {
    view.ring.lineStyle(Math.max(2, view.radius * 3 / 19), timing.urgent ? 0xffc35a : statusColor(type), 1).beginPath()
      .arc(x, y, view.radius + 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * timing.fraction, false).strokePath();
  }
}

function statusColor(type: PowerupType): number {
  switch (type) {
    case "overcharge": return 0xffa347;
    case "adrenaline": return 0xff6a70;
    case "magnet-pulse": return 0x70dce8;
    case "uranium-core-rounds": return 0xb9ef62;
    case "siege-loader": return 0xc9862f;
    case "phase-jacket": return 0x5adfe0;
    case "hunter-optics": return 0xe8b24a;
    case "breakout": return 0x6ce9df;
    case "lifeline": return 0x6ce9df;
    case "hunter-rush": return 0x6ce9df;
    case "scrap-run": return 0x6ce9df;
    case "holdfast": return 0x6ce9df;
    case "shock-trooper": return 0x6ce9df;
    case "last-orders": return 0x6ce9df;
    case "fire-mission": return 0x6ce9df;
    case "last-stand-stimulant": return 0xff4d5e;
    default: return 0x9f7aea;
  }
}

function weaponPipColor(weaponId: string): number {
  if (weaponId === "scattergun") return 0xff9a72;
  if (weaponId === "arc-carbine") return 0x68e4e8;
  if (weaponId === "patrol-blade") return 0xffd08a;
  if (weaponId === "bolt-carbine") return 0x94efff;
  if (weaponId === "bulwark-rotary-cannon") return 0xff9b42;
  if (weaponId === "grenade-tube") return 0xffb23f;
  // Weapons without an authored pip colour fall back to their damage type
  // rather than one shared amber, so the thirteen released on 26 July 2026
  // separate into fire/shock/cryo/toxic families at a glance.
  const stats = WEAPON_CATALOG[weaponId as WeaponId];
  return stats ? DAMAGE_TYPE_COLOURS[stats.damageType] : 0xffa31a;
}

function createCooldownTile(
  scene: Phaser.Scene,
  centreX: number,
  centreY: number,
  size: number,
  label: string,
  binding: string,
  color: number,
  iconFrame?: number,
): CooldownTileView {
  const background = scene.add.rectangle(centreX, centreY, size, size, 0x111a25, 0.96)
    .setStrokeStyle(2, color, 0.95).setDepth(2020);
  const labelText = scene.add.text(centreX, centreY - 5, iconFrame === undefined ? label : "", hudText("#edf4ff", size >= 50 ? "11px" : "9px"))
    .setOrigin(0.5).setDepth(2022);
  const icon = iconFrame === undefined
    ? null
    : scene.add.image(centreX, centreY, "batch-i-hotkey-tiles-v1", iconFrame)
      .setDisplaySize(size - 6, size - 6).setDepth(2021);
  const bindingText = scene.add.text(centreX, centreY - size / 2 - 8, binding, hudText("#e1f7ff", "11px")).setBackgroundColor("#081321").setPadding(4,1,4,1)
    .setOrigin(0.5).setDepth(2022);
  const timer = scene.add.text(centreX, centreY + size * 0.24, "", hudText("#ffffff", size >= 50 ? "11px" : "9px"))
    .setOrigin(0.5).setDepth(2023);
  const overlay = scene.add.graphics().setDepth(2021);
  return { background, label: labelText, binding: bindingText, timer, overlay, icon, centreX, centreY, size };
}

// Phaser's setColor repaints the text canvas even for identical colours.
function setHudColor(text: Phaser.GameObjects.Text, color: string): void {
  if (text.style.color !== color) text.setColor(color);
}

function updateCooldownTile(
  tile: CooldownTileView,
  remainingSeconds: number,
  durationSeconds: number,
  ready: boolean,
  disabled: boolean,
  cooldownTimersEnabled: boolean,
  interaction?: string,
): void {
  tile.overlay.clear();
  if (disabled) {
    tile.background.setFillStyle(0x10151c, 0.92).setStrokeStyle(2, 0x394754, 0.72);
    setHudColor(tile.label, "#657482");
    tile.icon?.setAlpha(0.34);
    tile.timer.setText("—");
    setHudColor(tile.timer, "#657482");
    return;
  }
  tile.background.setFillStyle(0x111a25, 0.96)
    .setStrokeStyle(ready ? 3 : 2, ready ? 0xeaf8ff : 0x587087, ready ? 1 : 0.9);
  setHudColor(tile.label, ready ? "#ffffff" : "#c8d4df");
  tile.icon?.setAlpha(ready ? 1 : 0.68);
  if (interaction) {
    tile.timer.setVisible(true).setText(interaction);
    setHudColor(tile.timer, "#b9ef62");
    return;
  }
  tile.timer.setVisible(cooldownTimersEnabled);
  setHudColor(tile.timer, remainingSeconds <= 1 && remainingSeconds > 0 ? "#ffd36b" : "#ffffff");
  tile.timer.setText(formatCooldownSeconds(remainingSeconds));
  const fraction = cooldownRemainingFraction(remainingSeconds, durationSeconds);
  if (fraction > 0) {
    drawCooldownWedge(tile.overlay, tile.centreX, tile.centreY, tile.size * 0.47, fraction);
  }
}

function drawCooldownWedge(
  graphics: Phaser.GameObjects.Graphics,
  centreX: number,
  centreY: number,
  radius: number,
  fraction: number,
): void {
  const start = -Math.PI / 2;
  const segments = Math.max(4, Math.ceil(28 * fraction));
  graphics.fillStyle(0x02070c, 0.7).beginPath().moveTo(centreX, centreY);
  for (let index = 0; index <= segments; index += 1) {
    const angle = start + Math.PI * 2 * fraction * index / segments;
    graphics.lineTo(centreX + Math.cos(angle) * radius, centreY + Math.sin(angle) * radius);
  }
  graphics.closePath().fillPath();
}

function moveCooldownTile(tile: CooldownTileView, x: number, y: number): void {
  const dx = x - tile.centreX;
  const dy = y - tile.centreY;
  tile.centreX = x;
  tile.centreY = y;
  tile.background.setPosition(x, y);
  tile.label.setPosition(tile.label.x + dx, tile.label.y + dy);
  tile.binding.setPosition(tile.binding.x + dx, tile.binding.y + dy);
  tile.timer.setPosition(tile.timer.x + dx, tile.timer.y + dy);
  tile.icon?.setPosition(tile.icon.x + dx, tile.icon.y + dy);
}

function setCooldownTileVisible(tile: CooldownTileView, visible: boolean): void {
  tile.background.setVisible(visible);
  tile.label.setVisible(visible);
  tile.binding.setVisible(visible);
  tile.timer.setVisible(visible);
  tile.overlay.setVisible(visible);
  tile.icon?.setVisible(visible);
  if (!visible) tile.overlay.clear();
}

/**
 * Exhaustive by construction (`Record<CombatScenario, string>`): a new
 * scenario id that forgets a label fails to compile instead of silently
 * falling through to a stale name, as `rift-stalker` briefly did.
 */
const SCENARIO_LABELS: Readonly<Record<CombatScenario, string>> = Object.freeze({
  "slime-spitter": "SPITTER LAB",
  "carapace-elite": "ELITE LAB",
  "ironhide-abomination": "IRONHIDE ELITE LAB",
  "splitcaller-weaver": "SPLITCALLER ELITE LAB",
  "voltaic-warden": "VOLTAIC ELITE LAB",
  "siege-crusher": "CRUSHER LAB",
  "brood-warden": "BROOD LAB",
  "rift-stalker": "RIFT LAB",
  "synapse-herald": "SYNAPSE HERALD LAB",
  "assembly-prime": "ASSEMBLY PRIME LAB",
  "storm-regent": "STORM REGENT LAB",
  "abomination-prime": "ABOMINATION PRIME LAB",
  "the-choir": "THE CHOIR BOSS LAB",
  // Keep the long proper name in the boss bar immediately below. The compact
  // Lab heading leaves a guaranteed clock gutter at the 960 px logical HUD.
  "foundry-sovereign": "SOVEREIGN LAB",
  "infected-survivor": "SURVIVOR LAB",
  "corrupted-marine": "MARINE LAB",
  abomination: "ABOMINATION LAB",
  "corrupted-human": "OUTBREAK LAB",
  "nest-weaver": "NEST WEAVER LAB",
  "storm-savant": "STORM SAVANT LAB",
  "scrap-skitterer": "SCRAP SKITTERER LAB",
  "arc-warden": "ARC WARDEN LAB",
  "cyborg-reclaimer": "CYBORG RECLAIMER LAB",
  "foundry-fabricator": "FOUNDRY FABRICATOR LAB",
  ripper: "RIPPER LAB",
  "razor-scuttler": "RAZOR LAB",
  quillback: "QUILLBACK LAB",
  spinewheel: "SPINEWHEEL LAB",
  "tether-bloom": "TETHER LAB",
  "escort-objective": "ESCORT OBJECTIVE LAB",
  "deny-objective": "DENY OBJECTIVE LAB",
  "collect-objective": "COLLECT OBJECTIVE LAB",
  "bastion-eater": "FINAL BOSS LAB",
  "density-capacity": "DENSITY 56 LAB",
  "aurum-hoarder": "AURUM LAB",
  "scrap-shop": "SCRAP SHOP LAB",
  "weapon-gate": "WEAPON GATE LAB",
  "weapon-review": "WEAPON REVIEW",
  "powerup-identity": "POWER-UP LAB",
  "level-up-review": "LEVEL-UP LAB",
  "stat-card-review": "STAT CARD LAB",
  "batch-j": "BATCH J LAB",
});

function radarPosition(
  position: Readonly<{ x: number; y: number }>,
  arena: Readonly<{ widthMetres: number; heightMetres: number }>,
  centre: Readonly<{ x: number; y: number }>,
  radius: number,
): Readonly<{ x: number; y: number }> {
  const offsetX = (position.x / arena.widthMetres - 0.5) * 2;
  const offsetY = (position.y / arena.heightMetres - 0.5) * 2;
  const distance = Math.hypot(offsetX, offsetY);
  const scale = distance > 1 ? 1 / distance : 1;
  const usableRadius = Math.max(2, radius - 4);
  return {
    x: centre.x + offsetX * scale * usableRadius,
    y: centre.y + offsetY * scale * usableRadius,
  };
}

function hudText(color: string, fontSize: string): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    color,
    fontFamily: "Consolas, Courier New, monospace",
    fontSize,
    stroke: "#081018",
    strokeThickness: 1,
  };
}
