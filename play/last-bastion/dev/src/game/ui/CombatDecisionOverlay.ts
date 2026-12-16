import { shopDecisionPages, isShopNavigation } from "./ShopDecisionPages";
import Phaser from "phaser";
import type { PendingDecision } from "../combat/CombatSimulation";
import type { PlayerIntent } from "../input/PlayerIntent";
import { WEAPON_CATALOG } from "../content/weaponCatalog";
import { uiTextResolution } from "../rendering/DisplayScaling";
import { shopWeaponTilePresentation, weaponTilePresentation } from "./WeaponTileFrames";
import { upgradeTilePresentation } from "./UpgradeTilePresentation";
import { decisionHintY, decisionPanelHeight } from "./DecisionOverlayLayout";
import { fitText, phaserTextMeasure } from "./MeasuredText";
import { stepDecisionNavigation } from "../combat/DecisionNavigation";

export interface DecisionMenuKeys {
  readonly up: Phaser.Input.Keyboard.Key;
  readonly down: Phaser.Input.Keyboard.Key;
  readonly w: Phaser.Input.Keyboard.Key;
  readonly s: Phaser.Input.Keyboard.Key;
  readonly confirm: Phaser.Input.Keyboard.Key;
  readonly one: Phaser.Input.Keyboard.Key;
  readonly two: Phaser.Input.Keyboard.Key;
  readonly three: Phaser.Input.Keyboard.Key;
  readonly four: Phaser.Input.Keyboard.Key;
  readonly five: Phaser.Input.Keyboard.Key;
  readonly six: Phaser.Input.Keyboard.Key;
  readonly seven: Phaser.Input.Keyboard.Key;
  readonly eight: Phaser.Input.Keyboard.Key;
  readonly nine: Phaser.Input.Keyboard.Key;
}

interface CombatDecisionOverlayOptions {
  readonly keys: DecisionMenuKeys;
  readonly useMarineArt: boolean;
  readonly chooseOption: (choiceId: string) => boolean;
  readonly onConfirmed: () => void;
  readonly onDecisionChanged: () => void;
}

/** Owns decision presentation and keyboard/gamepad/pointer selection state. */
export class CombatDecisionOverlay {
  private overlay: Phaser.GameObjects.Container | null = null;
  private buttons: { rect: Phaser.GameObjects.Rectangle; choiceId: string; enabled: boolean }[] = [];
  private selectionIndex = 0;
  private menuStickReady = true;
  private visibleDecisionKey = "";
  private sourceDecisionKey = "";
  private sourceDecision: PendingDecision | null = null;
  private pageIndex = 0;
  private activeDecisionKind: PendingDecision["kind"] | null = null;
  private statCardBounds: { id: string; width: number; height: number; fontSize: number; overflowed: boolean }[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: CombatDecisionOverlayOptions,
  ) {}

  handleNavigation(intent: PlayerIntent): void {
    if (this.buttons.length === 0) {
      return;
    }

    // Translation only: read Phaser, hand the pure rule a plain description of
    // what was pressed, apply what it decides. The branching — skipping disabled
    // options, wrapping, re-arming the stick, quick picks — lives in
    // combat/DecisionNavigation.ts, where it has tests. It was inline and
    // untested here, which is the one part of this overlay a renderer cannot
    // check for you.
    const digits = [
      this.options.keys.one, this.options.keys.two, this.options.keys.three,
      this.options.keys.four, this.options.keys.five, this.options.keys.six,
      this.options.keys.seven, this.options.keys.eight, this.options.keys.nine,
    ];
    let digitIndex: number | null = null;
    for (let index = 0; index < this.buttons.length; index += 1) {
      if (digits[index] && Phaser.Input.Keyboard.JustDown(digits[index]!)) {
        digitIndex = index;
        break;
      }
    }

    const up = Phaser.Input.Keyboard.JustDown(this.options.keys.up)
      || Phaser.Input.Keyboard.JustDown(this.options.keys.w);
    const down = Phaser.Input.Keyboard.JustDown(this.options.keys.down)
      || Phaser.Input.Keyboard.JustDown(this.options.keys.s);
    const previousIndex = this.selectionIndex;
    const result = stepDecisionNavigation({
      selectedIndex: this.selectionIndex,
      enabled: this.buttons.map((button) => button.enabled),
      keyboardDelta: down ? 1 : up ? -1 : 0,
      stickY: intent.move.y,
      stickReady: this.menuStickReady,
      digitIndex,
      confirmPressed: Phaser.Input.Keyboard.JustDown(this.options.keys.confirm)
        || intent.restartPressed // The shared Enter edge was already read by combat input.
        || intent.evasiveMovePressed,
    });

    this.menuStickReady = result.stickReady;
    if (result.selectedIndex !== previousIndex) {
      this.selectionIndex = result.selectedIndex;
      this.updateDecisionSelectionHighlight();
    }
    if (result.confirm) {
      this.confirmDecisionSelection();
    }
  }

  private confirmDecisionSelection(): void {
    const selected = this.buttons[this.selectionIndex];
    if (!selected?.enabled) {
      return;
    }
    if (selected.choiceId === "decision-page-next" || selected.choiceId === "decision-page-previous") {
      this.pageIndex += selected.choiceId === "decision-page-next" ? 1 : -1;
      this.sync(this.sourceDecision);
      return;
    }
    if (this.options.chooseOption(selected.choiceId)) {
      this.options.onConfirmed();
    }
  }

  private updateDecisionSelectionHighlight(): void {
    this.buttons.forEach(({ rect, enabled }, index) => {
      if (!enabled) {
        rect.setFillStyle(0x141b24).setStrokeStyle(2, 0x394756).setAlpha(0.72);
        return;
      }
      rect.setAlpha(1);
      if (index === this.selectionIndex) {
        rect.setFillStyle(0x294865).setStrokeStyle(3, 0x68e4e8);
      } else {
        rect.setFillStyle(0x1b2d42).setStrokeStyle(2, 0x5d7892);
      }
    });
    this.publishAudit();
  }

  /**
   * The overlay deliberately does NOT use scrollFactor(0): Phaser hit-tests
   * interactive objects in world space, so a screen-fixed container drifts
   * away from its own hover/click zones once the camera scrolls. Instead the
   * container follows the camera's world-view centre every frame, keeping
   * the drawn panel and its hit areas identical.
   */
  private positionDecisionOverlay(): void {
    if (!this.overlay) {
      return;
    }
    const camera = this.scene.cameras.main;
    this.overlay.setPosition(
      camera.worldView.centerX,
      camera.worldView.centerY,
    );
    this.publishAudit();
  }

  sync(decision: PendingDecision | null): void {
    const sourceKey = decision ? JSON.stringify(decision) : "";
    const selectedId = this.buttons[this.selectionIndex]?.choiceId;
    const sameShop = decision?.kind === "scrap-shop" && this.sourceDecision?.kind === "scrap-shop"
      && decision.shopMode === this.sourceDecision.shopMode;
    const changed = sourceKey !== this.sourceDecisionKey;
    const pages = decision ? shopDecisionPages(decision) : [];
    if (changed) {
      if (!sameShop) this.pageIndex = 0;
      else if (selectedId && !isShopNavigation(selectedId)) {
        const containingPage = pages.findIndex(options => options.some(option => option.id === selectedId));
        if (containingPage >= 0) this.pageIndex = containingPage;
      }
    }
    this.pageIndex = Math.max(0, Math.min(this.pageIndex, pages.length - 1));
    this.sourceDecisionKey = sourceKey;
    this.sourceDecision = decision;
    const nextKey = `${sourceKey}|page:${this.pageIndex}`;
    if (nextKey === this.visibleDecisionKey) {
      this.positionDecisionOverlay();
      return;
    }

    this.overlay?.destroy(true);
    this.overlay = null;
    this.buttons = [];
    this.statCardBounds = [];
    this.selectionIndex = 0;
    this.options.onDecisionChanged();
    this.visibleDecisionKey = nextKey;
    this.activeDecisionKind = decision?.kind ?? null;

    if (!decision) {
      this.publishAudit();
      return;
    }

    // Page controls are presentation-only: never pass them to the transaction resolver.
    if (pages.length > 1) {
      decision = { ...decision, title: `${decision.title} — ${this.pageIndex + 1}/${pages.length}`, options: pages[this.pageIndex]! };
    }
    if (changed && sameShop) {
      const surviving = decision.options.findIndex(option => option.id === selectedId && option.affordable !== false);
      const back = decision.options.findIndex(option => option.id === "shop-back" || option.id === "shop-leave");
      this.selectionIndex = surviving >= 0 ? surviving : back >= 0 ? back : Math.max(0, decision.options.findIndex(option => option.affordable !== false));
    }
    const isShop = decision.kind === "scrap-shop";
    const isPlacement = decision.kind === "weapon-placement";
    const rowStep = Math.min(98, 380 / Math.ceil(decision.options.length / 2));
    const compact = isPlacement && rowStep < 76;
    // Level-up stat cards read as a 2x2 grid of cards rather than a list of
    // rows — closest existing shape is the shop's two-column offer layout.
    const isStatCards = decision.kind === "level-stat";
    const isPlainList = !isShop && !isPlacement && !isStatCards;
    const compactShopFooter = isShop && decision.options.length === 6
      && decision.options.slice(-2).every(choice => isShopNavigation(choice.id));
    const shopColumns = isShop && (decision.options.length > 6 || (decision.options.length === 6 && !compactShopFooter)) ? 2 : 1;
    const panelWidth = isPlacement ? 860 : isStatCards ? 820 : shopColumns === 2 ? 928 : isPlainList ? 860 : 760;
    const panelHeight = decisionPanelHeight(decision.kind, decision.options.length, shopColumns);
    const children: Phaser.GameObjects.GameObject[] = [];
    if (isShop && this.options.useMarineArt) {
      children.push(this.scene.add.image(0, 0, "scrap-shop-panel-v1").setDisplaySize(panelWidth, panelHeight));
    } else if (isPlacement && this.options.useMarineArt) {
      children.push(this.scene.add.image(0, 0, "batch-i-placement-modal-v1").setDisplaySize(panelWidth, panelHeight));
    } else {
      children.push(this.scene.add.rectangle(0, 0, panelWidth, panelHeight, 0x0b121c, 0.985).setStrokeStyle(4, isShop ? 0xdca652 : 0x68e4e8));
      children.push(this.scene.add.rectangle(0, 0, panelWidth - 18, panelHeight - 18, 0x172536, 0.72).setStrokeStyle(1, 0x4d6a83));
    }
    const titleY = isPlacement ? -220 : -panelHeight / 2 + 40;
    if (isShop && this.options.useMarineArt && shopColumns === 1) {
      if (!this.scene.anims.exists("quartermaster-idle-v1")) {
        this.scene.anims.create({
          key: "quartermaster-idle-v1",
          frames: this.scene.anims.generateFrameNumbers("quartermaster-v1", { start: 0, end: 3 }),
          frameRate: 2,
          repeat: -1,
        });
      }
      const keeper = this.scene.add.sprite(270, panelHeight / 2 - 18, "quartermaster-v1", 0)
        .setDisplaySize(128, 256)
        .setOrigin(0.5, 1)
        .play("quartermaster-idle-v1");
      children.push(keeper);
    }
    const title = this.scene.add.text(0, titleY, decision.title, {
      color: "#ffffff",
      fontFamily: "Consolas, Courier New, monospace",
      fontSize: "22px",
      fontStyle: "bold",
      stroke: "#081018",
      strokeThickness: 4,
    }).setOrigin(0.5).setResolution(uiTextResolution());
    children.push(title);
    if (this.options.useMarineArt) {
      if (isShop) {
        children.push(this.scene.add.image(-panelWidth / 2 + 42, titleY, "scrap-shop-hud-v1", 0).setDisplaySize(54, 54));
      } else if (!isPlacement) {
        const decisionFrame = decision.kind === "weapon-chest" ? 1 : decision.kind === "supply-depot" ? 4 : 12;
        children.push(this.scene.add.image(-325, titleY, "batch-c-rewards-v1", decisionFrame).setScale(0.62));
      }
    }

    if (isPlacement && decision.weaponId) {
      const stats = WEAPON_CATALOG[decision.weaponId];
      if (this.options.useMarineArt) children.push(this.scene.add.image(-335, -20, "batch-i-weapon-stat-card-v1").setDisplaySize(206, 270));
      children.push(this.scene.add.text(-335, 72, decision.placementSummary ?? "", {
        color:"#80e2eb", fontFamily:"Consolas, monospace", fontSize:"12px", lineSpacing:6, align:"center",
      }).setOrigin(0.5).setResolution(uiTextResolution()));
      const tile = weaponTilePresentation(decision.weaponId);
      children.push(this.scene.add.image(-335, -90, tile.texture, tile.frame).setDisplaySize(112, 112));
      children.push(this.scene.add.text(-335, 8, `${stats.weaponClass.toUpperCase()} • TIER I\nDMG ${stats.projectileDamage}   CADENCE ${stats.fireIntervalSeconds.toFixed(2)}s`, {
        color: "#dce8f2", fontFamily: "Consolas, Courier New, monospace", fontSize: "11px", align: "center", lineSpacing: 5,
      }).setOrigin(0.5).setResolution(uiTextResolution()));
    }

    decision.options.forEach((choice, index) => {
      const shopColumn = shopColumns === 2 ? index % 2 : 0;
      const shopRow = shopColumns === 2 ? Math.floor(index / 2) : index;
      const x = isPlacement ? -70 + (index % 2) * 330
        : isStatCards ? -190 + (index % 2) * 380
          : isShop && shopColumns === 2 ? -225 + shopColumn * 450 : isShop ? -78 : 0;
      const compactControl = compactShopFooter && index >= 4;
      const y = isPlacement ? -174 + (Math.floor(index / 2) + 0.5) * rowStep
        : isStatCards ? titleY + 96 + Math.floor(index / 2) * 132
          : isShop ? titleY + 78 + (compactControl ? 270 + (index - 4) * 46 : shopRow * 70) : titleY + 70 + index * 92;
      const enabled = choice.affordable !== false;
      const upgradeTile = this.options.useMarineArt ? upgradeTilePresentation(choice.id) : null;
      const shopWeaponTile = isShop && this.options.useMarineArt ? shopWeaponTilePresentation(choice.id) : null;
      const shopButtonWidth = shopColumns === 2 ? 430 : 500;
      const button = this.scene.add.rectangle(
        x, y,
        isPlacement ? 300 : isStatCards ? 344 : isShop ? shopButtonWidth : 770,
        isPlacement ? Math.min(78,rowStep-4) : isStatCards ? 116 : isShop ? (compactControl ? 38 : 62) : 82,
        0x1b2d42, 0.98,
      ).setStrokeStyle(2, isStatCards ? 0x68e4e8 : 0x5d7892).setInteractive({ useHandCursor: enabled });
      const price = choice.cost && choice.cost > 0 ? ` — ${choice.cost} SCRAP${enabled ? "" : " (SHORT)"}` : "";
      children.push(button);
      if (isShop && this.options.useMarineArt && !isShopNavigation(choice.id)) {
        children.push(this.scene.add.image(
          x - shopButtonWidth / 2 + 34,
          y,
          shopWeaponTile?.texture ?? upgradeTile?.texture ?? "scrap-shop-offer-tiles-v1",
          shopWeaponTile?.frame ?? upgradeTile?.frame ?? scrapShopOfferFrame(choice.id),
        )
          .setDisplaySize(48, 48).setAlpha(enabled ? 1 : 0.42));
      }
      if (isPlacement && this.options.useMarineArt) {
        children.push(this.scene.add.image(x - 116, y, "batch-i-slot-tier-ui-v1", placementOptionFrame(choice.id, choice.name))
          .setDisplaySize(Math.min(58,rowStep-8),Math.min(58,rowStep-8)).setAlpha(enabled ? 1 : 0.42));
      }
      if (!isShop && !isPlacement && !isStatCards && upgradeTile) {
        children.push(this.scene.add.image(-345, y, upgradeTile.texture, upgradeTile.frame)
          .setDisplaySize(56, 56).setAlpha(enabled ? 1 : 0.42));
      }
      const quickKey = index < 9 ? `${index + 1}. ` : "";
      // A stat card leads with the grant, not the flavour name — the number is
      // the decision, so it gets the weight and the card is centred around it.
      const statCardText = `${quickKey}${choice.name}\n\n${choice.description.toUpperCase()}`;
      const statCardFit = isStatCards ? fitText({
        content: statCardText,
        maxWidth: 344,
        maxHeight: 116,
        sizesPx: [15, 14, 13, 12, 11, 10],
      }, phaserTextMeasure(this.scene, {
        fontFamily: "Consolas, Courier New, monospace",
        lineSpacing: 4,
        align: "center",
      })) : null;
      const label = isStatCards
        ? this.scene.add.text(x, y, statCardText, {
          color: "#edf4ff",
          fontFamily: "Consolas, Courier New, monospace",
          fontSize: `${statCardFit!.fontSizePx}px`,
          align: "center",
          wordWrap: { width: statCardFit!.wrapWidth },
          lineSpacing: 4,
        }).setOrigin(0.5).setResolution(uiTextResolution())
        : this.scene.add.text(isPlacement ? x - 78 : isShop ? x - shopButtonWidth / 2 + (isShopNavigation(choice.id) ? 18 : 76) : upgradeTile ? -305 : -365, y - (isPlacement ? compact ? 13 : 26 : isShop ? 15 : 26), `${quickKey}${choice.name}${price}\n${compact ? choice.id.startsWith("place:inventory") ? "Reserve • inactive" : choice.id.startsWith("place:rack") ? "Active slot" : choice.id === "place:discard" ? "Skip this tile" : choice.description : choice.description}`, {
          color: enabled ? "#edf4ff" : "#758493",
          fontFamily: "Consolas, Courier New, monospace",
          fontSize: isPlacement ? compact ? "11px" : "13px" : isShop ? "13px" : "15px",
          wordWrap: isPlacement ? { width: 202 } : isShop ? { width: shopButtonWidth - (isShopNavigation(choice.id) ? 36 : 92) } : upgradeTile ? { width: 620 } : { width: 710 },
          lineSpacing: isShop ? 2 : 5,
        }).setResolution(uiTextResolution());
      // Shop descriptions can wrap to four lines. Centre the measured label,
      // rather than assuming every offer is the original two-line height.
      if (isShop) label.setY(y - label.height / 2);
      if (statCardFit) {
        this.statCardBounds.push({
          id: choice.id,
          width: label.width,
          height: label.height,
          fontSize: statCardFit.fontSizePx,
          overflowed: statCardFit.overflowed,
        });
      }
      button.on("pointerover", () => {
        this.selectionIndex = index;
        this.updateDecisionSelectionHighlight();
      });
      button.on("pointerdown", () => {
        this.selectionIndex = index;
        this.confirmDecisionSelection();
      });
      this.buttons.push({ rect: button, choiceId: choice.id, enabled });
      children.push(label);
    });

    const quickPickCount = Math.min(9, decision.options.length);
    const hint = this.scene.add.text(0, decisionHintY(decision.kind, panelHeight, titleY), `ARROWS / D-PAD: ALL CHOICES   •   ENTER / A: CONFIRM   •   1-${quickPickCount}: QUICK PICK`, {
      color: "#9fb3c8",
      fontFamily: "Consolas, Courier New, monospace",
      fontSize: "11px",
    }).setOrigin(0.5).setResolution(uiTextResolution());
    children.push(hint);

    this.overlay = this.scene.add.container(0, 0, children).setSize(panelWidth, panelHeight).setDepth(2200);
    this.updateDecisionSelectionHighlight();
    this.positionDecisionOverlay();
  }


  reset(): void {
    this.visibleDecisionKey = "";
    this.sourceDecisionKey = "";
    this.sourceDecision = null;
    this.pageIndex = 0;
    this.overlay?.destroy(true);
    this.overlay = null;
    this.buttons = [];
    this.statCardBounds = [];
    this.selectionIndex = 0;
    this.menuStickReady = true;
    this.activeDecisionKind = null;
    this.publishAudit();
  }

  destroy(): void {
    this.reset();
  }

  private publishAudit(): void {
    (window as unknown as { __combatDecisionOverlay?: object }).__combatDecisionOverlay = {
      visible: this.overlay !== null,
      kind: this.activeDecisionKind,
      selectedIndex: this.selectionIndex,
      pageIndex: this.pageIndex,
      optionIds: this.buttons.map((button) => button.choiceId),
      statCardBounds: this.statCardBounds,
      panelBounds: this.overlay ? {
        width: this.overlay.width * this.overlay.scaleX,
        height: this.overlay.height * this.overlay.scaleY,
        availableWidth: this.scene.cameras.main.worldView.width,
        availableHeight: this.scene.cameras.main.worldView.height,
      } : null,
    };
  }
}

function scrapShopOfferFrame(optionId: string): number {
  if (optionId === "shop-repair") return 0;
  if (optionId === "shop-uranium-kit") return 1;
  if (optionId === "shop-armour-retrofit") return 2;
  if (optionId.startsWith("shop-upgrade:")) return 3;
  if (optionId.startsWith("shop-weapon:")) return 4;
  if (optionId.startsWith("shop-item:")) return 5;
  return 5;
}

function placementOptionFrame(optionId: string, name: string): number {
  if (optionId.startsWith("place:inventory:")) return 5;
  if (optionId.startsWith("place:merge:")) return 12;
  if (optionId === "place:discard") return 9;
  if (name.includes("LIGHT")) return 0;
  if (name.includes("MEDIUM")) return 1;
  if (name.includes("HEAVY")) return 2;
  if (name.includes("UNIQUE")) return 3;
  if (name.includes("ALL")) return 4;
  return 15;
}
