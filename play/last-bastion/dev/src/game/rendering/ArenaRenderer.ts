import Phaser from "phaser";
import type { ArenaDefinition, ArenaObstacleKind } from "../arena/ArenaDefinition";
import { worldDepth } from "./WorldDepth";
import { ARENA_THEMES, type ArenaTheme } from "./arenaThemes";
import { obstacleFrameIndex, worldObjectArtAssetId } from "./TerrainVisualState";
import { authoredDecalFrame, authoredFloorFrame, authoredFloorTransform } from "./ArenaFrameSelection";

const OBSTACLE_COLORS: Readonly<Record<ArenaObstacleKind, { body: number; edge: number }>> = {
  barricade: { body: 0x52677c, edge: 0xb8cad8 },
  "cargo-crate": { body: 0x785a35, edge: 0xd6a75c },
  "power-conduit": { body: 0x315c68, edge: 0x63d9df },
  biomass: { body: 0x65395f, edge: 0xd367b8 },
  fence: { body: 0x56745f, edge: 0xcdea72 },
  boulder: { body: 0x58616a, edge: 0xb8cad8 },
  "reinforced-cover": { body: 0x4d5263, edge: 0xd696ff },
};

export function renderArena(
  scene: Phaser.Scene,
  arena: ArenaDefinition,
  pixelsPerMetre: number,
  debugCollision = false,
  productionArt = true,
  theme: ArenaTheme = ARENA_THEMES[0]!,
  cacheFloor = false,
  modular = false,
): void {
  const columns = Math.ceil(arena.widthMetres / arena.tileSizeMetres);
  const rows = Math.ceil(arena.heightMetres / arena.tileSizeMetres);
  const tilePixels = arena.tileSizeMetres * pixelsPerMetre;
  const widthPixels = arena.widthMetres * pixelsPerMetre;
  const heightPixels = arena.heightMetres * pixelsPerMetre;

  const cached = !modular && productionArt && cacheFloor && !theme.floorTileSpan
    && drawStaticFloor(scene, columns, rows, tilePixels, theme);
  const composited = cached && theme.floorTint === 0xffffff;
  if (!composited) {
    scene.add.rectangle(widthPixels / 2, heightPixels / 2, widthPixels, heightPixels, theme.backdropColor)
      .setDepth(-30);
  }

  if (productionArt) {
    if (!cached && !modular) {
      renderAuthoredFloor(scene, columns, rows, tilePixels, theme);
    }
    if (theme.floorTexture === "vanguard-deck" || theme.floorTexture === "hangar-deck" || theme.floorTexture === "convoy-deck") renderLandingBay(scene, widthPixels, heightPixels, tilePixels);
    if (!composited) renderAmbientDecals(scene, columns, rows, tilePixels, theme);
    // Subdue the high-frequency seams of legacy floor sets below hazards.
    if (!modular && !composited && !theme.floorTileSpan) {
      scene.add.rectangle(widthPixels / 2, heightPixels / 2, widthPixels, heightPixels, theme.backdropColor, 0.48).setDepth(-17);
    }
    if (!composited && theme.readabilityWashAlpha > 0) {
      scene.add.rectangle(widthPixels / 2, heightPixels / 2, widthPixels, heightPixels, 0x071019, theme.readabilityWashAlpha)
        .setDepth(-16);
    }
    renderAuthoredBoundaries(scene, columns, rows, tilePixels, widthPixels, heightPixels, theme);
    renderSectorArchitecture(scene, widthPixels, heightPixels, tilePixels, theme);
    renderHazards(scene, arena, pixelsPerMetre);
    renderAuthoredObstacles(scene, arena, pixelsPerMetre, debugCollision, theme);
    return;
  }

  renderPlaceholderArena(scene, arena, pixelsPerMetre, debugCollision, columns, rows, tilePixels);
  renderHazards(scene, arena, pixelsPerMetre);
}

/**
 * Persistent floor hazards (26 July 2026). Code-drawn until Object Batch O2's
 * loop sheets land and bind, because a hazard that damages you invisibly is
 * strictly worse than no hazard at all.
 *
 * Deliberately readable without colour: each family gets its own hatch density
 * and a dashed border whose thickness tracks severity, so slime, toxic, fire and
 * lava stay distinguishable in greyscale and in common colour-vision modes —
 * the requirement stated in `world-object-production-plan.md`. Drawn under
 * actors and pickups so it never masks a body or a drop.
 */
function renderHazards(scene: Phaser.Scene, arena: ArenaDefinition, pixelsPerMetre: number): void {
  const hazards = arena.hazards ?? [];
  if (hazards.length === 0) return;

  for (const hazard of hazards) {
    const style = HAZARD_STYLES[hazardStyleKey(hazard)];
    const x = hazard.x * pixelsPerMetre;
    const y = hazard.y * pixelsPerMetre;
    const width = hazard.width * pixelsPerMetre;
    const height = hazard.height * pixelsPerMetre;

    const graphics = scene.add.graphics().setDepth(-14);
    graphics.fillStyle(style.fill, style.fillAlpha);
    graphics.fillRect(x, y, width, height);

    // Hatching: the shape cue that survives greyscale. Tighter spacing reads as
    // more dangerous, independently of the fill colour.
    graphics.lineStyle(2, style.hatch, 0.5);
    for (let offset = -height; offset < width; offset += style.hatchSpacingPixels) {
      graphics.beginPath();
      graphics.moveTo(x + offset, y + height);
      graphics.lineTo(x + offset + height, y);
      graphics.strokePath();
    }

    graphics.lineStyle(style.borderPixels, style.hatch, 0.9);
    graphics.strokeRect(x, y, width, height);
  }
}

function hazardStyleKey(hazard: NonNullable<ArenaDefinition["hazards"]>[number]): keyof typeof HAZARD_STYLES {
  if (hazard.effect.type === "slow") return "slow";
  return hazard.effect.damageType;
}

const HAZARD_STYLES = {
  // Slow: widest hatching, thinnest border — an inconvenience, not a threat.
  slow: { fill: 0x4d7a3a, fillAlpha: 0.3, hatch: 0x9ede6a, hatchSpacingPixels: 26, borderPixels: 2 },
  toxic: { fill: 0x2f5a20, fillAlpha: 0.36, hatch: 0x7ed957, hatchSpacingPixels: 18, borderPixels: 3 },
  fire: { fill: 0x5b2415, fillAlpha: 0.4, hatch: 0xff9a52, hatchSpacingPixels: 12, borderPixels: 4 },
  // Lava: tightest hatching and heaviest border, the strongest non-colour cue.
  lava: { fill: 0x6b1c08, fillAlpha: 0.46, hatch: 0xffb23f, hatchSpacingPixels: 8, borderPixels: 6 },
} as const;

/** Flatten only the immutable terrain layer. Keep tinting on the GPU and
 * leave decals, hazards, walls and destructible cover at their original depths. */
function drawStaticFloor(scene: Phaser.Scene, columns: number, rows: number, size: number, theme: ArenaTheme): boolean {
  const key = "quick-drop-ground-" + theme.id;
  if (scene.textures.exists(key) || Math.max(columns, rows) * size > 2048) return false;
  const canvas = document.createElement("canvas");
  canvas.width = columns * size;
  canvas.height = rows * size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  const backdrop = "#" + theme.backdropColor.toString(16).padStart(6, "0");
  if (theme.floorTint === 0xffffff) {
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const atlas = scene.textures.get(theme.floorTexture);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const frame = atlas.get(authoredFloorFrame(theme, col, row));
      const source = frame.source.image;
      if (!(source instanceof HTMLImageElement || source instanceof HTMLCanvasElement ||
        (typeof ImageBitmap !== "undefined" && source instanceof ImageBitmap)) || frame.trimmed || frame.rotated) return false;
      ctx.setTransform(1, 0, 0, 1, (col + .5) * size, (row + .5) * size);
      if (theme.floorTransformMode === "rotate-mirror") {
        const transform = authoredFloorTransform(col, row);
        ctx.rotate(transform.angle * Math.PI / 180);
        if (transform.flipX) ctx.scale(-1, 1);
      }
      ctx.drawImage(source, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight,
        -size / 2, -size / 2, size, size);
    }
  }
  // Untinted decks can also flatten their decals and two full-screen washes.
  if (theme.floorTint === 0xffffff) {
    ctx.resetTransform();
    if (theme.decalTexture) {
      const decals = scene.textures.get(theme.decalTexture);
      ctx.globalAlpha = .34;
      const span = size * 1.35;
      for (let y = 1; y < rows - 1; y++) {
        for (let x = 1; x < columns - 1; x++) {
          const index = authoredDecalFrame(theme, x, y);
          if (index === null) continue;
          const frame = decals.get(index);
          if (frame.trimmed || frame.rotated) return false;
          ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY,
            frame.cutWidth, frame.cutHeight, (x+.5)*size-span/2, (y+.5)*size-span/2, span, span);
        }
      }
    }
    ctx.globalAlpha = .48;
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = theme.readabilityWashAlpha;
    ctx.fillStyle = "#071019";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
  }
  if (!scene.textures.addCanvas(key, canvas)) return false;
  const ground = scene.add.image(0, 0, key).setOrigin(0).setDepth(-20).setTint(theme.floorTint);
  ground.once(Phaser.GameObjects.Events.DESTROY, () => scene.textures.remove(key));
  return true;
}

function renderAuthoredFloor(
  scene: Phaser.Scene,
  columns: number,
  rows: number,
  tilePixels: number,
  theme: ArenaTheme,
): void {
  if (theme.floorTileSpan && (theme.floorFrameCount ?? 1) > 1) {
    const span = theme.floorTileSpan;
    for (let row = 0; row < rows; row += span) for (let column = 0; column < columns; column += span) {
      const hash = ((column * 73856093) ^ (row * 19349663)) >>> 0;
      const frames = theme.floorTexture === 'convoy-deck' ? [0,0,0,1,1,2,3,4,5,6,7,0,0] : [0,0,0,1,1,2,3,4,5,6,7];
      const frame = frames[hash % frames.length]!;
      const sprite = scene.add.sprite(column * tilePixels, row * tilePixels, theme.floorTexture, frame)
        .setOrigin(0).setDisplaySize(span * tilePixels, span * tilePixels).setDepth(-20).setTint(theme.floorTint);
      sprite.setCrop(0, 0, sprite.width * Math.min(span, columns - column) / span,
        sprite.height * Math.min(span, rows - row) / span);
    }
    return;
  }
  if (theme.floorTileSpan) {
    const textureWidth = scene.textures.get(theme.floorTexture).get(0).width;
    scene.add.tileSprite(columns * tilePixels / 2, rows * tilePixels / 2,
      columns * tilePixels, rows * tilePixels, theme.floorTexture, 0)
      .setTileScale(tilePixels * theme.floorTileSpan / textureWidth)
      .setDepth(-20).setTint(theme.floorTint);
    return;
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const frame = authoredFloorFrame(theme, column, row);
      const transform = theme.floorTransformMode === "rotate-mirror"
        ? authoredFloorTransform(column, row)
        : { angle: 0 as const, flipX: false };
      scene.add.sprite((column + 0.5) * tilePixels, (row + 0.5) * tilePixels, theme.floorTexture, frame)
        .setDisplaySize(tilePixels, tilePixels)
        .setAngle(transform.angle)
        .setFlipX(transform.flipX)
        .setDepth(-20)
        .setTint(theme.floorTint);
    }
  }
}

function renderAmbientDecals(
  scene: Phaser.Scene,
  columns: number,
  rows: number,
  tilePixels: number,
  theme: ArenaTheme,
): void {
  if (!theme.decalTexture) return;
  for (let row = 1; row < rows - 1; row += 1) {
    for (let column = 1; column < columns - 1; column += 1) {
      const frame = authoredDecalFrame(theme, column, row);
      if (frame === null) continue;
      scene.add.sprite(
        (column + 0.5) * tilePixels,
        (row + 0.5) * tilePixels,
        theme.decalTexture,
        frame,
      ).setDisplaySize(tilePixels * 1.35, tilePixels * 1.35)
        .setAlpha(0.34)
        .setDepth(-18);
    }
  }
}

function renderAuthoredBoundaries(
  scene: Phaser.Scene,
  columns: number,
  rows: number,
  tilePixels: number,
  widthPixels: number,
  heightPixels: number,
  theme: ArenaTheme,
): void {
  for (let column = 0; column < columns; column += 1) {
    const x = (column + 0.5) * tilePixels;
    const topFrame = column === Math.floor(columns / 2) ? 6 : 0;
    const bottomFrame = column === Math.floor(columns * 0.72) ? 7 : 1;
    scene.add.sprite(x, tilePixels * 0.32, theme.boundaryTexture, topFrame)
      .setDisplaySize(tilePixels, tilePixels).setDepth(80).setTint(theme.boundaryTint);
    scene.add.sprite(x, heightPixels - tilePixels * 0.32, theme.boundaryTexture, bottomFrame)
      .setDisplaySize(tilePixels, tilePixels).setDepth(worldDepth(heightPixels / tilePixels) + 20)
      .setTint(theme.boundaryTint);
  }
  for (let row = 1; row < rows - 1; row += 1) {
    const y = (row + 0.5) * tilePixels;
    scene.add.sprite(tilePixels * 0.32, y, theme.boundaryTexture, 2)
      .setDisplaySize(tilePixels, tilePixels).setDepth(worldDepth(y / tilePixels) + 10)
      .setTint(theme.boundaryTint);
    scene.add.sprite(widthPixels - tilePixels * 0.32, y, theme.boundaryTexture, 3)
      .setDisplaySize(tilePixels, tilePixels).setDepth(worldDepth(y / tilePixels) + 10)
      .setTint(theme.boundaryTint);
  }
}

function renderAuthoredObstacles(
  scene: Phaser.Scene,
  arena: ArenaDefinition,
  pixelsPerMetre: number,
  debugCollision: boolean,
  theme: ArenaTheme,
): void {
  for (const obstacle of arena.obstacles) {
    const x = (obstacle.x + obstacle.width / 2) * pixelsPerMetre;
    const collisionY = (obstacle.y + obstacle.height / 2) * pixelsPerMetre;
    const y = (obstacle.y + obstacle.height) * pixelsPerMetre;
    const width = obstacle.width * pixelsPerMetre;
    const height = obstacle.height * pixelsPerMetre;
    const assetId = worldObjectArtAssetId(obstacle) ?? "destructible-terrain-v1";
    const view = scene.add.sprite(x, y, assetId, obstacleFrameIndex(obstacle, 1, 1))
      .setName(`arena-obstacle:${obstacle.id}`)
      .setDisplaySize(width, height)
      .setDepth(worldDepth(obstacle.y + obstacle.height))
      .setTint(theme.obstacleTint)
      .setOrigin(0.5, 0.92);
    // Ground scars remain when the cover breaks.
    const scars=scene.add.graphics().setDepth(-8);
    scars.fillStyle(0x050914,.43).fillEllipse(x,collisionY+height*.32,width*1.28,height*.71);
    for(let i=0;i<8;i++){
      const dx=x+Math.cos(i*2.4)*width*.64,dy=collisionY+Math.sin(i*2.4)*height*.58;
      scars.fillStyle(i%2?0x49515a:0x12161f,.8).fillTriangle(dx,dy,dx+3+i,dy-3,dx+3,dy+4);
    }
    if (debugCollision) {
      scene.add.rectangle(x, collisionY, width, height, 0x000000, 0)
        .setStrokeStyle(3, 0xff3d55).setDepth(view.depth + 1);
      scene.add.text(x, collisionY, obstacle.id, {
        color: "#ffffff", fontFamily: "monospace", fontSize: "9px", backgroundColor: "#111722",
      }).setOrigin(0.5).setDepth(view.depth + 2);
    }
  }
}

function renderPlaceholderArena(
  scene: Phaser.Scene,
  arena: ArenaDefinition,
  pixelsPerMetre: number,
  debugCollision: boolean,
  columns: number,
  rows: number,
  tilePixels: number,
): void {
  const graphics = scene.add.graphics().setDepth(-20);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const variant = (column * 17 + row * 31) % 7;
      graphics.fillStyle(variant === 0 ? 0x1d2d3d : variant === 1 ? 0x1a2938 : 0x192534, 1);
      graphics.fillRect(column * tilePixels, row * tilePixels, tilePixels, tilePixels);
      graphics.lineStyle(1, 0x2a4053, 0.42);
      graphics.strokeRect(column * tilePixels, row * tilePixels, tilePixels, tilePixels);
    }
  }
  for (const obstacle of arena.obstacles) {
    const colors = OBSTACLE_COLORS[obstacle.kind];
    const x = (obstacle.x + obstacle.width / 2) * pixelsPerMetre;
    const y = (obstacle.y + obstacle.height / 2) * pixelsPerMetre;
    const width = obstacle.width * pixelsPerMetre;
    const height = obstacle.height * pixelsPerMetre;
    scene.add.rectangle(x, y, width, height, colors.body)
      .setName(`arena-obstacle:${obstacle.id}`)
      .setStrokeStyle(debugCollision ? 3 : 2, debugCollision ? 0xff3d55 : colors.edge)
      .setDepth(worldDepth(obstacle.y + obstacle.height));
  }
}

// Painted markings stay below pickups, attacks and interactive objects.
function renderLandingBay(scene: Phaser.Scene, width: number, height: number, tile: number): void {
  const deck = scene.add.graphics().setDepth(-19);
  const cx = width / 2, cy = height / 2;
  for (const side of [-1,1]) {
    const rail = cx + side * tile * 6;
    deck.fillStyle(0x071420,.6).fillRect(rail - 15,0,30,height);
    for (let y=0; y<height; y+=tile*2) {
      deck.fillStyle(0x598392,.28).fillRect(rail-12,y,24,4);
      deck.fillStyle(0x58dded,.46).fillRect(rail-3,y+10,6,20);
      deck.fillStyle(0x58dded,.08).fillRect(rail-8,y+7,16,26);
    }
  }
  deck.lineStyle(3, 0x90c7d6, .18).strokeCircle(cx, cy, tile * 3);
  deck.lineStyle(1, 0x90c7d6, .24).strokeCircle(cx, cy, tile * 3.25);
  for (const side of [-1, 1]) {
    const x = cx + side * tile * 5;
    deck.fillStyle(0x80aabb, .14).fillRect(x, 0, 3, height);
    for (let y = tile; y < height; y += tile * 4) {
      deck.fillStyle(0xe2a352, .23);
      for (let i = 0; i < 5; i++) {
        const sy = y + i * 12;
        deck.beginPath().moveTo(x, sy).lineTo(x+14, sy-7).lineTo(x+14, sy-1).lineTo(x, sy+6).closePath().fillPath();
      }
    }
  }
  for (let i=0; i<12; i++) {
    const angle = i * Math.PI / 6;
    const x = Math.cos(angle) * tile, y = Math.sin(angle) * tile;
    deck.lineStyle(5, 0x9ab5c0, .22).lineBetween(cx + x*2.8, cy + y*2.8, cx + x*3, cy + y*3);
  }
}

/** Signs stay inside the existing wall footprint. Shadows are below pickups and hazards. */
function renderSectorArchitecture(scene: Phaser.Scene, w: number, h: number, tile: number, theme: ArenaTheme): void {
  const hive = ["alien-hive","toxic-bloom","surface-frontier"].includes(theme.id);
  const foundry = ["machine-foundry","emberfall","bastion-logistics"].includes(theme.id);
  const vault = ["containment-underworld","science-wing"].includes(theme.id);
  const accent = hive ? 0xb8e186 : foundry ? 0xffad62 : vault ? 0xc5a3f4 : 0x71cbd4;
  if(scene.textures.exists("vanguard-bays")){
    const sector = ({"bastion-standard":0,"bastion-logistics":1,emberfall:2,"science-wing":3,
      "arctic-relay":4,"alien-hive":5,"toxic-bloom":5,"void-approach":6,
      "machine-foundry":7,"containment-underworld":7} as Record<string,number>)[theme.id]??0;
    for(let side=0;side<2;side++) {
      const dir=side? -1:1;
      for(let y=tile*1.5;y<h-tile;y+=tile*2.5) {
        scene.add.image(side*w+dir*tile*.26,y,"vanguard-bays",sector)
          .setDisplaySize(tile*1.8,tile*.56).setRotation(Math.PI/2).setDepth(83);
      }
      for(let x=tile*2;x<w-tile;x+=tile*4){
        scene.add.image(x,side*h+dir*tile*.36,"vanguard-bays",sector+8)
          .setDisplaySize(tile*.75,tile*.75).setDepth(83);
      }
    }
  }
  const floor = scene.add.graphics().setDepth(-15);
  const trim = scene.add.graphics().setDepth(82);
  for (const side of [0,1]) {
    const y = side*h, dir = side ? -1 : 1;
    for (let i=0;i<6;i++) {
      const d = tile*(.8+i*.14);
      floor.fillStyle(0x030918,.055).fillRect(0,side ? h-d : 0,w,d);
      floor.fillRect(side ? w-d : 0,0,d,h);
    }
    // Recessed ribs, copper fasteners and orientation lights at corners.
    for (let x=tile; x<w-tile/2; x+=tile*3) {
      const cy = y+dir*tile*.27;
      if (hive) {
        for (let j=0;j<4;j++) {
          const r=tile*(.13+.042*j);
          trim.fillStyle(0x182b2b,.94).fillEllipse(x+j*tile*.21,cy,2*r,r*1.55);
          trim.lineStyle(1,accent,.39).strokeEllipse(x+j*tile*.21,cy,2*r,r*1.55);
        }
      } else {
        trim.fillStyle(0x081621,.97).fillRoundedRect(x-tile*.44,cy-tile*.21,tile*.88,tile*.42,3);
        trim.lineStyle(1,0x7c9499,.85).lineBetween(x-tile*.4,cy+dir*tile*.17,x+tile*.4,cy+dir*tile*.17);
        for(let j=-2;j<=2;j++) trim.fillStyle(j===0 ? accent : 0x426070,.9).fillRect(x+j*tile*.14,cy-tile*.13,tile*.065,tile*.26);
      }
    }
    const cx=w/2, cy=y+dir*tile*.32;
    trim.fillStyle(0x071422,.96).fillRoundedRect(cx-2.35*tile,cy-tile*.32,4.7*tile,.64*tile,5);
    for(const sign of [-1,1]) {
      for(let j=0;j<6;j++) {
        const x=cx+sign*(.56+j*.29)*tile;
        trim.lineStyle(2,accent,1-j*.12).lineBetween(x,cy-tile*.17,x+sign*dir*tile*.12,cy+tile*.17);
      }
      // Lighting is inked on the walkable surface, with no simulated collision.
      floor.lineStyle(2,accent,.16).lineBetween(cx+sign*tile*2,y,cx+sign*tile*2,y+dir*tile*2.6);
    }
    if (vault) trim.lineStyle(2,accent,.95).strokeRect(cx-tile*.18,cy-tile*.18,tile*.36,tile*.36);
    else if (foundry) for(const d of [-1,0,1]) trim.fillStyle(accent,.95).fillRect(cx+d*tile*.16,cy-tile*.18,3,tile*.36);
    else trim.lineStyle(2,accent,.95).strokeEllipse(cx,cy,tile*.57,tile*(hive ? .26 : .46));
  }
}
