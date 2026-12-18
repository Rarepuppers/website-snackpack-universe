import Phaser from "phaser";
import type { GameSettings } from "../save/LocalSaveStore";
import { BASE_WIDTH, BASE_HEIGHT, uiTextResolution } from "../rendering/DisplayScaling";
import { buildPages, type BuildOverlayModel } from "./BuildOverlay";

type OverlayMode = "root" | "settings" | "build" | "confirm-restart" | "confirm-abandon";

export interface CombatPauseOverlayCallbacks {
  readonly getSettings: () => GameSettings;
  readonly getBuild: () => BuildOverlayModel;
  readonly onResume: () => void;
  readonly onRestart: () => void;
  readonly onAbandon: () => void;
  readonly onSettingsChanged: (partial: Partial<GameSettings>) => void;
}

interface MenuEntry {
  readonly label: string;
  readonly value?: string;
  readonly activate: () => void;
  readonly adjust?: (direction: -1 | 1) => void;
  readonly danger?: boolean;
}

/** Pointer, keyboard, and gamepad-ready pause UI that never advances combat. */
export class CombatPauseOverlay {
  private readonly container: Phaser.GameObjects.Container;
  private mode: OverlayMode = "root";
  private selection = 0;
  private buildPage = 0;
  private visibilityPage = false;
  private entries: MenuEntry[] = [];
  private inputDevice: "keyboard" | "gamepad" = "keyboard";

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly callbacks: CombatPauseOverlayCallbacks,
  ) {
    this.container = scene.add.container(0, 0).setDepth(4000).setVisible(false);
  }

  get visible(): boolean {
    return this.container.visible;
  }

  open(): void {
    this.visibilityPage=false;
    this.mode = "root";
    this.selection = 0;
    this.container.setVisible(true);
    this.render();
  }

  close(): void {
    this.container.setVisible(false);
  }

  back(): void {
    if(this.visibilityPage && this.mode==="settings"){
      this.visibilityPage=false;
      this.selection=8;
      this.render();
      return;
    }
    if (this.mode === "root") {
      this.callbacks.onResume();
      return;
    }
    this.mode = "root";
    this.selection = 0;
    this.render();
  }

  move(direction: -1 | 1): void {
    if (this.mode === "build") { this.changeBuildPage(direction); return; }
    if (this.entries.length === 0) return;
    this.selection = Phaser.Math.Wrap(this.selection + direction, 0, this.entries.length);
    this.render();
  }

  adjust(direction: -1 | 1): void {
    if (this.mode === "build") { this.changeBuildPage(direction); return; }
    this.entries[this.selection]?.adjust?.(direction);
  }

  activate(): void {
    this.entries[this.selection]?.activate();
  }

  showAbandonConfirmation(): void {
    this.mode = "confirm-abandon";
    this.selection = 1;
    this.render();
  }

  showSettings(): void {
    this.mode = "settings";
    this.selection = 0;
    this.render();
  }

  showBuild(affinity = false): void {
    this.mode = "build";
    this.buildPage = affinity ? Math.max(0, buildPages(this.callbacks.getBuild()).findIndex(page => page.title === "TRANSFORMATION AFFINITY")) : 0;
    this.selection = 0;
    this.render();
  }

  setInputDevice(device: "keyboard" | "gamepad"): void {
    if (device === this.inputDevice) return;
    this.inputDevice = device;
    this.refresh();
  }

  refresh(): void {
    if (this.visible) this.render();
  }

  position(): void {
    this.container.setPosition(this.scene.cameras.main.scrollX, this.scene.cameras.main.scrollY);
  }

  destroy(): void {
    this.container.destroy(true);
  }

  private render(): void {
    (window as unknown as { __combatPauseMode?: string }).__combatPauseMode = this.mode;
    this.position();
    this.container.removeAll(true);
    // The camera already scales simulation coordinates to the display.
    const width = BASE_WIDTH;
    const height = BASE_HEIGHT;
    this.container.add(this.scene.add.rectangle(width / 2, height / 2, width, height, 0x04080d, 0.74));
    this.container.add(this.scene.add.rectangle(width / 2, height / 2, 520, 420, 0x101923, 0.98)
      .setStrokeStyle(2, 0x68e4e8, 0.86));

    const title = this.mode === "settings"
      ? (this.visibilityPage?"PROJECTILES & EFFECTS":"COMBAT SETTINGS")
      : this.mode === "build"
        ? "CURRENT BUILD"
        : this.mode === "confirm-restart"
          ? "RESTART ENCOUNTER?"
          : this.mode === "confirm-abandon"
            ? "ABANDON RUN?"
            : "PAUSED";
    this.container.add(this.text(width / 2, 76, title, "#e8e2d4", 22).setOrigin(0.5));

    if (this.mode === "build") {
      this.renderBuild(width, height);
      return;
    }
    if (this.mode === "root") this.entries = this.rootEntries();
    else if (this.mode === "settings") this.entries = this.settingsEntries();
    else this.entries = this.confirmEntries(this.mode === "confirm-abandon");

    const startY = this.mode === "settings" ? 104 : this.mode === "root" ? 126 : 164;
    const rowHeight = this.mode === "settings"
      ? Math.min(28, (height - 200) / Math.max(1, this.entries.length - 1))
      : this.mode === "root" ? 43 : 50;
    const rowRects: Phaser.GameObjects.Rectangle[] = [];
    this.entries.forEach((entry, index) => {
      const y = startY + index * rowHeight;
      const selected = index === this.selection;
      const color = entry.danger ? 0x5b2630 : selected ? 0x24384f : 0x1d2938;
      const border = entry.danger ? 0xff795f : selected ? 0x68e4e8 : 0x3b4d63;
      const rect = this.scene.add.rectangle(width / 2, y, 430, rowHeight - 6, color, 0.98)
        .setStrokeStyle(selected ? 2 : 1, border);
      rowRects.push(rect);
      const fontSize = this.mode === "settings" && !this.visibilityPage ? 9 : 11;
      const label = this.text(width / 2 - 194, y, entry.label, entry.danger ? "#ffab8d" : "#e8e2d4", fontSize)
        .setOrigin(0, 0.5);
      this.container.add([rect, label]);
      if (entry.value) {
        this.container.add(this.text(width / 2 + 194, y, entry.value, "#68e4e8", fontSize).setOrigin(1, 0.5));
      }
      const zone = this.scene.add.zone(width / 2, y, 430, rowHeight - 6).setInteractive({ useHandCursor: true });
      zone.on("pointerover", () => {
        if (this.selection !== index) {
          this.selection = index;
          rowRects.forEach((row, rowIndex) => {
            const danger = this.entries[rowIndex]?.danger;
            row.setFillStyle(danger ? 0x5b2630 : rowIndex === index ? 0x24384f : 0x1d2938, 0.98);
            row.setStrokeStyle(rowIndex === index ? 2 : 1, danger ? 0xff795f : rowIndex === index ? 0x68e4e8 : 0x3b4d63);
          });
        }
      });
      zone.on("pointerdown", () => {
        this.selection = index;
        this.entries[index]?.activate();
      });
      this.container.add(zone);
    });

    if(this.mode==="settings" && this.visibilityPage){
      const s=this.callbacks.getSettings();
      const tint={red:0xff253e,orange:0xff7900,yellow:0xffed36,magenta:0xff27ea,cyan:0x39faff}[s.dangerHue];
      const alpha={off:0,low:.42,medium:.74,high:1}[s.enemyGlow];
      const preview=this.scene.add.graphics();
      for(let r=24;r>=10;r-=2)preview.fillStyle(tint,.09*alpha).fillCircle(width/2-110,349,r);
      preview.lineStyle(3,tint,alpha).strokeCircle(width/2-110,349,11);
      preview.fillStyle(0xffefcd).fillTriangle(width/2-119,345,width/2-101,349,width/2-119,353);
      preview.fillStyle(0x9deaff,parseInt(s.friendlyOpacity,10)/100).fillRoundedRect(width/2+90,346,40,6,3);
      this.container.add([preview,this.text(width/2-110,382,"HOSTILE", "#ffd9bc",10).setOrigin(.5),
        this.text(width/2+110,382,"FRIENDLY", "#97ecff",10).setOrigin(.5),
        this.text(width/2,420,"For smoother waves, lower combat resolution.", "#b2c7d7",11).setOrigin(.5),
        this.text(width/2,438,"The map and menus keep their original resolution.", "#b2c7d7",10).setOrigin(.5)]);
    }
    const hint = this.inputDevice === "gamepad"
      ? (this.mode === "root"
        ? "STICK SELECT  /  A CONFIRM  /  START RESUME"
        : "LEFT/RIGHT CHANGE  /  A CONFIRM  /  B OR START BACK")
      : (this.mode === "root"
        ? "ARROWS SELECT  /  ENTER CONFIRM  /  ESC RESUME"
        : "LEFT/RIGHT CHANGE  /  ENTER CONFIRM  /  ESC BACK");
    this.container.add(this.text(width / 2, height - 72, hint, "#8fa1b3", 8).setOrigin(0.5));
  }

  private rootEntries(): MenuEntry[] {
    return [
      { label: "RESUME", activate: this.callbacks.onResume },
      {
        label: "VIEW BUILD",
        activate: () => {
          this.mode = "build";
          this.buildPage = 0;
          this.selection = 0;
          this.render();
        },
      },
      {
        label: "COMBAT SETTINGS",
        activate: () => {
          this.mode = "settings";
          this.selection = 0;
          this.render();
        },
      },
      {
        label: "RESTART ENCOUNTER",
        activate: () => {
          this.mode = "confirm-restart";
          this.selection = 1;
          this.render();
        },
      },
      {
        label: "ABANDON RUN",
        danger: true,
        activate: () => {
          this.mode = "confirm-abandon";
          this.selection = 1;
          this.render();
        },
      },
    ];
  }

  private settingsEntries(): MenuEntry[] {
    const settings = this.callbacks.getSettings();
    if(this.visibilityPage) return [
      this.choice("ENEMY GLOW", "enemyGlow", settings.enemyGlow, ["off", "low", "medium", "high"]),
      this.choice("THREAT COLOUR", "dangerHue", settings.dangerHue, ["red", "orange", "yellow", "magenta", "cyan"]),
      this.choice("FRIENDLY SHOTS", "friendlyOpacity", settings.friendlyOpacity, ["25%", "50%", "75%", "100%"]),
      this.choice("ATTACK WARNINGS", "attackWarnings", settings.attackWarnings, ["standard", "enhanced"]),
      this.choice("COMBAT RESOLUTION", "combatResolution", settings.combatResolution, ["native","1080p","540p"]),
      this.choice("COMBAT EFFECTS", "effectQuality", settings.effectQuality, ["auto", "high", "medium", "low"]),
      {label:"BACK",activate:()=>this.back()},
    ];
    return [
      this.toggle("SCREEN SHAKE", "screenShakeEnabled", settings.screenShakeEnabled),
      this.toggle("REDUCED FLASH", "reducedFlashEnabled", settings.reducedFlashEnabled),
      this.toggle("DAMAGE NUMBERS", "damageNumbersEnabled", settings.damageNumbersEnabled),
      this.toggle("AFFINITY INDICATOR", "affinityHudEnabled", settings.affinityHudEnabled),
      this.toggle("SOUND", "soundEnabled", settings.soundEnabled),
      this.choice("MASTER VOLUME", "masterVolume", settings.masterVolume, [0, 0.25, 0.5, 0.75, 1]),
      this.choice("SFX VOLUME", "sfxVolume", settings.sfxVolume, [0, 0.25, 0.5, 0.75, 1]),
      this.choice("CONTROLLER VIBRATION", "gamepadVibrationStrength", settings.gamepadVibrationStrength, [0, 0.5, 0.75, 1]),
      {label:"PROJECTILES & EFFECTS",value:"OPEN",activate:()=>{
        this.visibilityPage=true;
        this.selection=0;
        this.render();
      }},
      this.choice("GAME SPEED", "gameSpeedMultiplier", settings.gameSpeedMultiplier, [0.75, 1, 1.25]),
      this.toggle("HIGH-CONTRAST OUTLINES", "highContrastOutlinesEnabled", settings.highContrastOutlinesEnabled),
      this.choice("COLOUR-VISION MODE", "colorVisionMode", settings.colorVisionMode, ["standard", "deuteranopia", "protanopia", "tritanopia"]),
      this.choice("THREAT INDICATORS", "offscreenThreatIndicators", settings.offscreenThreatIndicators, ["off", "threats", "all"]),
      this.choice("RADAR SIZE", "radarSize", settings.radarSize, [0.75, 1, 1.25]),
      this.choice("HUD SCALE", "uiScale", settings.uiScale, [0.8, 1, 1.2]),
      {
        label: "BACK",
        activate: () => {
          this.mode = "root";
          this.selection = 0;
          this.render();
        },
      },
    ];
  }

  private confirmEntries(abandon: boolean): MenuEntry[] {
    return [
      {
        label: abandon ? "YES - END RUN" : "YES - RESTART",
        danger: abandon,
        activate: abandon ? this.callbacks.onAbandon : this.callbacks.onRestart,
      },
      {
        label: "CANCEL",
        activate: () => {
          this.mode = "root";
          this.selection = 0;
          this.render();
        },
      },
    ];
  }

  private toggle(
    label: string,
    key: "affinityHudEnabled" | "screenShakeEnabled" | "reducedFlashEnabled" | "damageNumbersEnabled" | "soundEnabled" | "highContrastOutlinesEnabled",
    value: boolean,
  ): MenuEntry {
    const activate = () => this.callbacks.onSettingsChanged({ [key]: !this.callbacks.getSettings()[key] });
    return { label, value: value ? "ON" : "OFF", activate, adjust: () => activate() };
  }

  private choice<K extends "combatResolution" | "enemyGlow" | "dangerHue" | "friendlyOpacity" | "attackWarnings" | "offscreenThreatIndicators" | "radarSize" | "uiScale" | "colorVisionMode" | "effectQuality" | "gameSpeedMultiplier" | "masterVolume" | "sfxVolume" | "gamepadVibrationStrength">(
    label: string,
    key: K,
    value: GameSettings[K],
    options: readonly GameSettings[K][],
  ): MenuEntry {
    const adjust = (direction: -1 | 1) => {
      const current = this.callbacks.getSettings()[key];
      const index = Math.max(0, options.indexOf(current));
      const next = options[Phaser.Math.Wrap(index + direction, 0, options.length)]!;
      this.callbacks.onSettingsChanged({ [key]: next } as Partial<GameSettings>);
    };
    return { label, value: String(value).toUpperCase(), activate: () => adjust(1), adjust };
  }

  private changeBuildPage(direction: -1 | 1): void {
    this.buildPage = Phaser.Math.Wrap(this.buildPage + direction, 0, buildPages(this.callbacks.getBuild()).length);
    this.render();
  }

  private renderBuild(width: number, height: number): void {
    const build = this.callbacks.getBuild();
    const pages = buildPages(build);
    this.buildPage = Math.min(this.buildPage, pages.length - 1);
    const page = pages[this.buildPage]!;
    (window as unknown as { __buildInspection?: object }).__buildInspection = { page: this.buildPage, count: pages.length, title: page.title, lines: [...page.lines] };
    this.container.add(this.text(width / 2 - 220, 108, build.heroLine, "#68e4e8", 11));
    this.container.add(this.text(width / 2 - 220, 142, page.title, "#e8e2d4", 12));
    page.lines.forEach((line, index) => {
      this.container.add(this.text(width / 2 - 220, 180 + index * 34, line, "#b9c6d3", 11)
        .setWordWrapWidth(440));
    });
    const button = (x: number, label: string, action: () => void) => {
      const rect = this.scene.add.rectangle(x, 430, 132, 34, 0x24384f).setStrokeStyle(2, 0x68e4e8)
        .setInteractive({ useHandCursor: true }).on("pointerdown", action);
      this.container.add([rect, this.text(x, 430, label, "#68e4e8", 10).setOrigin(0.5)]);
    };
    button(width / 2 - 150, "PREVIOUS", () => this.changeBuildPage(-1));
    button(width / 2, "BACK", () => this.back());
    button(width / 2 + 150, "NEXT", () => this.changeBuildPage(1));
    const hint = this.inputDevice === "gamepad" ? "D-PAD/STICK PAGES / A OR B BACK" : "ARROWS PAGES / ENTER OR ESC BACK";
    this.container.add(this.text(width / 2, height - 72, `${this.buildPage + 1}/${pages.length}  ${hint}`, "#8fa1b3", 9).setOrigin(0.5));
    this.entries = [{ label: "BACK", activate: () => this.back() }];
  }

  private text(x: number, y: number, value: string, color: string, size: number): Phaser.GameObjects.Text {
    return this.scene.add.text(x, y, value, {
      color,
      fontFamily: "ui-monospace, SFMono-Regular, Consolas, monospace",
      fontSize: `${size}px`,
    }).setResolution(uiTextResolution());
  }
}
