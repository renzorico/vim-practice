import { findBuildings, intactBuildings, type Building } from './buildings.js';
import Phaser from 'phaser';
import type { Position } from '@escape/engine';
import type { FieldFrame } from '../FieldScene.js';
import { bakeFine } from '../fine/bake.js';
import { fineSurrounding, fineTop } from '../fine/stages.js';
import { puff } from '../fine/marks.js';
import { stageZoom } from '../camera.js';
import { darknessAlpha, FIND_LIGHT, ROCK_LIGHT, entitySprite, falloffPattern, FALLOFF_LEVELS, litSprite } from '../darkness.js';
import { tileAt } from './edges.js';
import type { PixelRect } from './art.js';
import { GLOW_SPRITES, glowStrength, mapContains, roomExtent } from './atmosphere.js';
import { EARTH } from '../fine/ground.js';
import { positionHash } from './life.js';

/** How much of a crown is left over someone standing behind it. */
const BEHIND_ALPHA = 0.35;
interface Slot { readonly image: Phaser.GameObjects.Image; at: { line: number; col: number }; active: boolean; coveredAlpha?: number; frames?: readonly [string, string] | undefined }
/** Additive: much more than this bleaches the lamp or stone itself. */
export const GLOW_ALPHA = 0.45;

/** All images and generated art are retained; idle ticks only update glow opacity. */
export class AtmosphereLayer {
  private exterior: Slot[] = [];
  private glows: Slot[] = [];
  private darkness: Slot[] = [];
  private tops: Slot[] = [];
  private paper: Slot[] = [];
  private smoke: Slot[] = [];
  private buildings: readonly Building[] = [];
  private builtRows?: readonly string[];
  private vignette?: Phaser.GameObjects.Image;
  private elapsed = 0;
  private reducedMotion = true;
  private glowAlpha = GLOW_ALPHA;
  private hiddenRows: ReadonlySet<number> = new Set<number>();
  private viewLeft = NaN;
  private viewRight = NaN;
  private viewTop = NaN;
  private viewBottom = NaN;
  private viewWidth = 0;
  private viewHeight = 0;
  private rows?: readonly string[];
  private stage?: FieldFrame['stage'];
  private entities?: FieldFrame['state']['entities'];
  private foamPhase = 0;
  private flags?: FieldFrame['state']['flags'];
  private source?: boolean;
  private sight?: FieldFrame['darkness'];
  private cursor?: Position;
  private fadedAt?: Position;
  private extent: readonly string[] = [];
  private readonly at = { line: 0, col: 0 };
  private readonly exteriorAt = { line: 0, col: 0 };
  private readonly above = { line: 0, col: 0 };
  private readonly pattern = { level: 0, horizontal: 1, vertical: 1 };

  constructor(private readonly scene: Phaser.Scene & { screen(): { readonly width: number; readonly height: number } }, private readonly actors: Phaser.GameObjects.Container) {}

  private texture(key: string, pixels: () => readonly PixelRect[], width = 16, height = 16): string {
    if (!this.scene.textures.exists(key)) {
      const graphics = this.scene.make.graphics({ x: 0, y: 0 });
      for (const pixel of pixels()) graphics.fillStyle(pixel.color, pixel.alpha).fillRect(pixel.x, pixel.y, pixel.width, pixel.height);
      graphics.generateTexture(key, width, height); graphics.destroy();
    }
    return key;
  }

  private place(pool: Slot[], index: number, at: Position, texture: string, depth: number): Phaser.GameObjects.Image {
    let slot = pool[index];
    if (!slot) { slot = { image: this.scene.add.image(0, 0, texture).setDepth(depth), at: { line: at.line, col: at.col }, active: true }; pool.push(slot); }
    slot.at.line = at.line; slot.at.col = at.col; slot.active = true;
    return slot.image.setDepth(depth).setTexture(texture).setPosition(at.col * 16 + 8, at.line * 16 + 8).setVisible(pool === this.exterior || pool === this.darkness || !this.hiddenRows.has(at.line));
  }
  private trim(pool: Slot[], count: number): void {
    for (let index = count; index < pool.length; index++) {
      const slot = pool[index];
      if (slot) { slot.active = false; slot.image.setVisible(false); }
    }
  }

  sync(frame: FieldFrame, x: number, y: number): void {
    const { scene } = this;
    const view = scene.screen();
    const zoom = stageZoom(frame.stage, view);
    const width = view.width / zoom; const height = view.height / zoom;
    const left = Math.floor((x - width / 2) / 16); const right = Math.ceil((x + width / 2) / 16);
    const top = Math.floor((y - height / 2) / 16); const bottom = Math.ceil((y + height / 2) / 16);
    const changed = this.rows !== frame.state.engine.lines || this.stage !== frame.stage;
    const darknessChanged = this.sight !== frame.darkness;
    if (changed) this.extent = roomExtent(frame.stage.id, frame.stage.map, frame.state.engine.lines, frame.legend.emptyRow !== undefined);
    if (changed || darknessChanged || this.viewLeft !== left || this.viewRight !== right || this.viewTop !== top || this.viewBottom !== bottom
      || this.viewWidth !== width || this.viewHeight !== height) {
      let exterior = 0;
      if (!frame.darkness) for (let line = top; line < bottom; line++) for (let col = left; col < right; col++) {
        if (mapContains(this.extent, line, col)) continue;
        const at = this.exteriorAt; at.line = line; at.col = col;
        const index = exterior++;
        const fine = fineSurrounding(frame.stage.world, frame.stage.id, frame.stage.map, line, col);
        const still = bakeFine(scene, `fine:${fine.key}`, fine.art, 16, 16);
        const moved = fine.animated ? fineSurrounding(frame.stage.world, frame.stage.id, frame.stage.map, line, col, 1) : undefined;
        const frames = moved ? [still, bakeFine(scene, `fine:${moved.key}`, moved.art, 16, 16)] as const : undefined;
        this.place(this.exterior, index, at, frames?.[this.foamPhase === 0 ? 0 : 1] ?? still, -3).setAlpha(1);
        const slot = this.exterior[index];
        if (slot) slot.frames = frames;
      }
      this.trim(this.exterior, exterior);
      this.viewLeft = left; this.viewRight = right; this.viewTop = top; this.viewBottom = bottom;
      this.viewWidth = width; this.viewHeight = height;
      this.syncVignette(frame);
    }
    const lightingChanged = changed || this.entities !== frame.state.entities || this.flags !== frame.state.flags || this.source !== frame.showSource
      || this.sight !== frame.darkness || Boolean(frame.darkness && (this.cursor?.line !== frame.state.engine.cursor.line || this.cursor?.col !== frame.state.engine.cursor.col));
    if (lightingChanged) this.syncMap(frame);
    this.entities = frame.state.entities;
    if (lightingChanged || this.fadedAt?.line !== frame.state.engine.cursor.line || this.fadedAt.col !== frame.state.engine.cursor.col) this.fadeTops(frame);
    this.rows = frame.state.engine.lines; this.stage = frame.stage; this.flags = frame.state.flags;
    this.source = frame.showSource; this.sight = frame.darkness; this.cursor = frame.state.engine.cursor;
  }

  /** Whoever stands behind a crown or a capital shows through it. */
  private fadeTops(frame: FieldFrame): void {
    const { cursor } = frame.state.engine;
    this.fadedAt = { line: cursor.line, col: cursor.col };
    const behind = new Set([`${cursor.line}:${cursor.col}`, ...frame.state.entities.map(entity => `${entity.at.line}:${entity.at.col}`)]);
    for (const slot of this.tops) {
      if (!slot.active) continue;
      const alpha = slot.coveredAlpha ?? 0;
      slot.image.setAlpha(behind.has(`${slot.at.line - 1}:${slot.at.col}`) ? alpha * BEHIND_ALPHA : alpha);
    }
  }

  private syncVignette(frame: FieldFrame): void {
    const world = frame.stage.world;
    if (world === 'last-page') { this.vignette?.setVisible(false); return; }
    this.vignette?.setVisible(true);
    const key = this.texture(`vignette:${world}`, () => {
      const pixels: PixelRect[] = [];
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
        const radius = Math.hypot((x - 31.5) / 44, (y - 31.5) / 44);
        pixels.push({ x, y, width: 1, height: 1, color: 0x11151e,
          alpha: Math.max(0, radius - 0.35) ** 2 * 0.4 });
      }
      return pixels;
    }, 64, 64);
    this.vignette ??= this.scene.add.image(0, 0, key).setScrollFactor(0).setDepth(2.6);
    this.vignette.setTexture(key).setPosition(this.scene.scale.width / 2, this.scene.scale.height / 2)
      .setDisplaySize(this.viewWidth, this.viewHeight);
  }

  /** Draws the part of a tall tile over the row behind it, if it has one. Gives back the next free place. */
  private placeTop(frame: FieldFrame, sprite: string, at: Position, index: number): number {
    const { line, col } = at;
    const top = fineTop(frame.stage.id, frame.state.engine.lines, line, col, frame.legend, sprite);
    if (!top) return index;
    const texture = bakeFine(this.scene, `fine:${top.key}`, top.art, 16, 8);
    this.above.line = line - 1; this.above.col = col;
    const alpha = Math.min(darknessAlpha(at, frame.state.engine.cursor, frame.darkness),
      darknessAlpha(this.above, frame.state.engine.cursor, frame.darkness));
    const newSlot = !this.tops[index];
    const image = this.place(this.tops, index, at, texture, line * 16 + 7)
      .setPosition(col * 16 + 8, line * 16 - 4).setAlpha(alpha)
      .setVisible(alpha > 0 && !this.hiddenRows.has(line) && !this.hiddenRows.has(line - 1));
    const slot = this.tops[index];
    if (slot) slot.coveredAlpha = alpha;
    if (newSlot) this.actors.add(image);
    return index + 1;
  }

  private syncMap(frame: FieldFrame): void {
    const rows = frame.state.engine.lines;
    let tops = 0; let darkness = 0; let glows = 0; let paper = 0;
    const liveWidth = Math.max(frame.legend.emptyRow ? 1 : 0, ...rows.map(row => row.length));
    // Gather sources during the map's only pass; emit each bounded halo at its source.
    for (let line = 0; line < this.extent.length; line++) for (let col = 0; col < (this.extent[line]?.length ?? 0); col++) {
      const at = this.at; at.line = line; at.col = col;
      const tile = tileAt(rows, at, frame.legend);
      if (col === (line >= rows.length ? 0 : liveWidth)
        && col < (frame.stage.map[line]?.length ?? 0)) {
        const texture = this.texture('atmosphere:paper', () => [
          { x: 0, y: 0, width: 16, height: 16, color: EARTH.paper, alpha: 1 },
        ]);
        const columns = (frame.stage.map[line]?.length ?? 0) - col;
        this.place(this.paper, paper++, at, texture, -2)
          .setDisplaySize(columns * 16, 16).setPosition(col * 16 + columns * 8, line * 16 + 8);
      }
      const sprite = litSprite(tile?.sprite ?? '', frame.stage, frame.state.flags, line, col);
      if (GLOW_SPRITES.has(sprite) && (sprite !== 'lamp' || frame.stage.id !== 'lighthouse')) glows = this.placeGlow(frame, line, col, glows);
      if (!frame.showSource) tops = this.placeTop(frame, sprite, at, tops);
      if (frame.darkness) {
        falloffPattern(line, col, frame.state.engine.cursor, frame.darkness, this.pattern);
        const { level, horizontal, vertical } = this.pattern;
        const ambient = tile?.kind === 'object' ? FIND_LIGHT : ROCK_LIGHT;
        const texture = this.texture(`darkness:${level}:${horizontal}:${vertical}:${ambient}`, () => {
          const pixels: PixelRect[] = [];
          for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
            const alpha = level === 0 ? 0 : Math.max(0.01, Math.min(1, level / (FALLOFF_LEVELS - 1)
              - (horizontal * (x - 7.5) + vertical * (y - 7.5)) / 160));
            pixels.push({ x, y, width: 1, height: 1, color: 0, alpha: (1 - alpha) * (1 - ambient) });
          }
          return pixels;
        });
        this.place(this.darkness, darkness++, at, texture, 2.4);
      }
    }
    for (const entity of frame.state.entities) {
      if (GLOW_SPRITES.has(entitySprite(frame.stage.id, entity.def.sprite))) glows = this.placeGlow(frame, entity.at.line, entity.at.col, glows);
    }
    this.trim(this.paper, paper); this.trim(this.tops, tops); this.trim(this.glows, glows); this.trim(this.darkness, darkness);
    let smoke = 0;
    if (!frame.showSource && !frame.darkness) {
      if (this.builtRows !== rows || this.stage !== frame.stage) this.buildings = intactBuildings(findBuildings(frame.stage.map, frame.legend), frame.stage.map, rows);
      this.builtRows = rows;
      const buildings = this.buildings;
      if (buildings.length) {
        const texture = bakeFine(this.scene, 'village:smoke', puff, 16, 16);
        for (const building of buildings) for (let puff = 0; puff < 3; puff++) {
          const at = { line: building.line, col: building.col + (building.roof % 2 ? building.width - 1 : 0) };
          this.place(this.smoke, smoke++, at, texture, 1.5).setVisible(!this.reducedMotion);
        }
      }
    }
    this.trim(this.smoke, smoke);
    this.actors.sort('depth');
  }

  private placeGlow(frame: FieldFrame, line: number, col: number, index: number): number {
    // One source visits at most 49 cells, independent of map size.
    const at = this.above;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      at.line = line + dy; at.col = col + dx;
      if (Math.hypot(dx, dy) > 3 || !mapContains(frame.state.engine.lines, at.line, at.col, frame.legend.emptyRow !== undefined)
        || darknessAlpha(at, frame.state.engine.cursor, frame.darkness) === 0) continue;
      const texture = this.texture(`glow:${dx}:${dy}`, () => {
        const pixels: PixelRect[] = [];
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
          const radius = Math.hypot(dx + (x + 0.5) / 16 - 0.5, dy + (y + 0.5) / 16 - 0.5);
          pixels.push({ x, y, width: 1, height: 1, color: 0xffc578, alpha: Math.max(0, 1 - radius / 2.5) ** 2 * 0.22 });
        }
        return pixels;
      });
      this.place(this.glows, index++, at, texture, 1.2).setBlendMode(Phaser.BlendModes.ADD).setAlpha(this.glowAlpha);
    }
    return index;
  }

  setHiddenRows(rows: ReadonlySet<number>): void {
    this.hiddenRows = rows;
    this.hideRows(this.paper); this.hideRows(this.glows);
    for (const slot of this.smoke) slot.image.setVisible(slot.active && !this.reducedMotion && !rows.has(slot.at.line));
    for (const slot of this.tops) slot.image.setVisible(slot.active && (slot.coveredAlpha ?? 0) > 0
      && !rows.has(slot.at.line) && !rows.has(slot.at.line - 1));
  }

  private hideRows(pool: readonly Slot[]): void {
    for (const slot of pool) slot.image.setVisible(slot.active && !this.hiddenRows.has(slot.at.line));
  }

  update(delta: number, reducedMotion: boolean): void {
    this.reducedMotion = reducedMotion;
    this.elapsed += reducedMotion ? 0 : delta;
    for (let index = 0; index < this.smoke.length; index++) {
      const slot = this.smoke[index]; if (!slot) continue;
      const phase = ((this.elapsed + index % 3 * 1200 + positionHash(slot.at.line, slot.at.col) % 500) % 3600) / 3600;
      slot.image.setVisible(slot.active && !reducedMotion && !this.hiddenRows.has(slot.at.line));
      if (slot.active && !reducedMotion) slot.image.setPosition(slot.at.col * 16 + 8 + Math.sin(phase * Math.PI) * 5,
        slot.at.line * 16 - phase * 26).setScale(0.4 + phase * 0.8).setAlpha(Math.sin(phase * Math.PI) * 0.45);
    }
    const phase = reducedMotion ? 0 : Math.floor(this.elapsed / 1800) % 2;
    if (phase !== this.foamPhase) {
      this.foamPhase = phase;
      for (const slot of this.exterior) if (slot.frames && slot.image.visible) slot.image.setTexture(slot.frames[phase === 0 ? 0 : 1]);
    }
    const strength = glowStrength(this.elapsed, reducedMotion);
    this.glowAlpha = GLOW_ALPHA * strength;
    for (const slot of this.glows) if (slot.image.visible) slot.image.setAlpha(this.glowAlpha);
  }
}
