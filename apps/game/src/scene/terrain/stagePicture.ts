import type { Legend, Stage, WorldState } from '@escape/world';
import { tileGrid } from '../tiles.js';
import { fineSurrounding, fineTile, fineTop } from '../fine/stages.js';
import { FIGURE_OFFSET, figureArt } from '../fine/people.js';
import { DARK_STAGES, entitySprite, litSprite } from '../darkness.js';
import type { PixelRect } from './art.js';
import { stairsAt } from './stairs.js';
import { paintPixels, TABLEAU_TILE, type Brush } from './tableau.js';

/** The stage as the player left it: the rows, the people and the player where they are now. */
export function stageNow(stage: Stage, world: WorldState): Stage {
  return { ...stage, map: world.engine.lines, start: world.engine.cursor,
    entities: world.entities.map(entity => ({ ...entity.def, at: entity.at })) };
}

/** A window of a map, in cells. */
export interface PictureWindow { readonly line: number; readonly col: number; readonly rows: number; readonly cols: number }

/** The window of `rows` by `cols` cells that holds the stage's start: inside the map, or centred on a map smaller than it. */
export function pictureWindow(stage: Stage, rows: number, cols: number): PictureWindow {
  const width = Math.max(...stage.map.map(row => row.length));
  const clamp = (value: number, limit: number): number => limit < 0 ? Math.ceil(limit / 2) : Math.max(0, Math.min(limit, value));
  return { rows, cols, line: clamp(stage.start.line - Math.floor(rows / 2), stage.map.length - rows),
    col: clamp(stage.start.col - Math.floor(cols / 3), width - cols) };
}
/** The window around the player for a story scene. Words cover its foot, so the player is kept in its upper half, past the map's last row if need be. */
export function sceneWindow(stage: Stage, rows: number, cols: number): PictureWindow {
  return { ...pictureWindow(stage, rows, cols), line: Math.max(0, stage.start.line - Math.floor(rows / 2) + 1) };
}
/** A still of a stage, drawn with the field's art, for screens without Phaser. `flags` light its lamps.
 * Fine art falls on half pixels: the brush has to be scaled by a multiple of FINE_DETAIL. */
export function paintStage(brush: Brush, stage: Stage, legend: Legend, view: PictureWindow, flags: WorldState['flags'] = {}): void {
  const { map: rows } = stage;
  // The field's own choice of sprites: a run of dust is one drift, a short row ends in the room's floor.
  const grid = tileGrid(rows, legend);
  const drawn = (line: number, col: number): string | undefined => {
    const sprite = grid[line]?.[col];
    return sprite === undefined ? undefined : stairsAt(stage.id, rows, legend, line, col) ? 'stairs' : litSprite(sprite, stage, flags, line, col);
  };
  const eachCell = (visit: (line: number, col: number, x: number, y: number) => void): void => {
    for (let line = view.line; line < view.line + view.rows; line++) for (let col = view.col; col < view.col + view.cols; col++) {
      visit(line, col, (col - view.col) * TABLEAU_TILE, (line - view.line) * TABLEAU_TILE);
    }
  };
  eachCell((line, col, x, y) => {
    const tile = fineTile(stage.id, rows, line, col, legend, 0, drawn(line, col)) ?? fineSurrounding(stage.world, stage.id, rows, line, col);
    paintPixels(brush, tile.art(), x, y);
  });
  eachCell((line, col, x, y) => {
    const top = fineTop(stage.id, rows, line, col, legend, drawn(line, col) ?? '');
    if (top) paintPixels(brush, top.art(), x, y - TABLEAU_TILE / 2);
  });
  const actor = (name: string, line: number, col: number): void => {
    if (line < view.line || line >= view.line + view.rows || col < view.col || col >= view.col + view.cols) return;
    paintPixels(brush, figureArt(name, 0), (col - view.col) * TABLEAU_TILE + FIGURE_OFFSET.x, (line - view.line) * TABLEAU_TILE + FIGURE_OFFSET.y);
  };
  for (const entity of stage.entities) actor(entitySprite(stage.id, entity.sprite), entity.at.line, entity.at.col);
  actor('player', stage.start.line, stage.start.col);
  // A dark place shows only what its arrival would light: no map given away.
  if (!DARK_STAGES[stage.id]) return;
  eachCell((line, col, x, y) => {
    const distance = Math.hypot(line - stage.start.line, col - stage.start.col);
    const dark: PixelRect = { x: 0, y: 0, width: TABLEAU_TILE, height: TABLEAU_TILE, color: 0x05050a, alpha: Math.min(1, Math.max(0, (distance - 1) / 2.5)) };
    paintPixels(brush, [dark], x, y);
  });
}
