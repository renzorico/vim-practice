import type { Position } from '@escape/engine';
import { TILE_SCALE, TILE_SIZE } from './palette.js';

interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Insets { readonly top: number; readonly bottom: number }
const NO_INSETS: Insets = { top: 0, bottom: 0 };
/** Screen pixels the pinned note and the bottom corners take: a map can always scroll clear of them. */
const NOTE_INSETS: Insets = { top: 72, bottom: 40 };
/** On a narrow screen the note sits below the hearts and may take two lines. */
const NARROW_NOTE_INSETS: Insets = { top: 112, bottom: 40 };
const NARROW_VIEW = 900;
const LARGE_VIEW = 1600;
const LARGE_VIEW_SCALE = 4 / 3;
/** A stage with a Vim window shows exactly that many rows: half a window is the lesson there, so nothing
 * shifts it. Its note hangs beside the map instead (`data-window` in play.css). */
export function viewInsets(view: Size, stage: { readonly windowHeight?: number | undefined }): Insets {
  if (stage.windowHeight !== undefined) return NO_INSETS;
  const insets = view.width < NARROW_VIEW ? NARROW_NOTE_INSETS : NOTE_INSETS;
  const scale = view.width >= LARGE_VIEW ? LARGE_VIEW_SCALE : 1;
  // Without room for two rows between them there is nothing left to protect (a hidden pane).
  if ((insets.top + insets.bottom) * scale + 2 * TILE_SIZE * TILE_SCALE > view.height) return NO_INSETS;
  return { top: insets.top * scale, bottom: insets.bottom * scale };
}

/** Map dimensions in cells, including the longest row of a ragged buffer. */
export function bufferSize(lines: readonly string[]): Size {
  return { width: lines.reduce((width, row) => Math.max(width, row.length), 0), height: lines.length };
}

/**
 * World-pixel camera centre; viewSize is in screen pixels, mapSize in cells. With `keepCell` (a
 * castle's keeper), the camera still follows the player, but shifts sideways so the keeper stays on
 * screen whenever both fit in one view with a cell of margin. When they do not fit, the player wins.
 * Only horizontally: vertical scrolling is a lesson (`<C-d>`/`<C-u>` move exactly half a window).
 */
export function cameraTarget(mapSize: Size, viewSize: Size, playerCell: Position, zoom: number, rowOffset = 0,
  keepCell?: Position, insets: Insets = NO_INSETS): {
  readonly x: number;
  readonly y: number;
} {
  const axis = (cells: number, viewport: number, player: number, offset = 0, keep?: number, before = 0, after = 0): number => {
    const extent = cells * TILE_SIZE;
    const halfView = viewport / zoom / 2;
    const low = halfView - before / zoom;
    const high = extent - halfView + after / zoom;
    // It fits: in the middle, moved only as far as it takes to clear the insets.
    if (low >= high) return Math.max(high, Math.min(low, extent / 2));
    const playerCenter = (player + 0.5) * TILE_SIZE - offset;
    let centre = Math.max(low, Math.min(high, playerCenter));
    if (keep !== undefined) {
      const keepCenter = (keep + 0.5) * TILE_SIZE;
      const reach = halfView - TILE_SIZE;
      const from = Math.max(keepCenter, playerCenter) - reach;
      const to = Math.min(keepCenter, playerCenter) + reach;
      if (from <= to) centre = Math.max(low, Math.min(high, Math.max(from, Math.min(to, centre))));
    }
    return centre;
  };
  return {
    x: axis(mapSize.width, viewSize.width, playerCell.col, 0, keepCell?.col),
    y: axis(mapSize.height, viewSize.height, playerCell.line, rowOffset, undefined, insets.top, insets.bottom),
  };
}

/** A map may be drawn this many times larger than its tiles when it all fits; never smaller than TILE_SCALE. */
const LARGEST_SCALE = 5;
/** Room for a row put or a few characters typed, so the view does not have to start scrolling. */
const GROWTH = { rows: 1, cols: 2 } as const;
/** Worlds whose field stages are only walked, never edited: the map keeps its size. The spare column is for the step numbers. */
const WALKED_WORLDS: ReadonlySet<string> = new Set(['margin', 'lowlands', 'echo-caves']);
const NO_GROWTH = { rows: 0, cols: 1 } as const;
/** Asked several times a frame; an authored map never changes. */
const authoredSizes = new WeakMap<readonly string[], Size>();
function authoredSize(map: readonly string[]): Size {
  const known = authoredSizes.get(map);
  if (known) return known;
  const size = bufferSize(map);
  authoredSizes.set(map, size);
  return size;
}

/**
 * Whole-number scale for a stage. Its Vim window, when it has one, and the rendered field always have
 * the same row count. A map small enough to fit is drawn larger, decided by the authored map, so edits
 * during play never change the scale.
 */
export function stageZoom(stage: { readonly map: readonly string[]; readonly windowHeight?: number | undefined; readonly world?: string }, view: Size): number {
  // A view with no height (a hidden pane, the first layout) has no scale of its own yet.
  if (view.height <= 0 || view.width <= 0) return TILE_SCALE;
  if (stage.windowHeight !== undefined) return view.height / (stage.windowHeight * TILE_SIZE);
  const map = authoredSize(stage.map);
  const insets = viewInsets(view, stage);
  const height = view.height - insets.top - insets.bottom;
  const growth = stage.world !== undefined && WALKED_WORLDS.has(stage.world) ? NO_GROWTH : GROWTH;
  for (let scale = LARGEST_SCALE; scale > TILE_SCALE; scale--) {
    if ((map.width + growth.cols) * TILE_SIZE * scale <= view.width
      && (map.height + growth.rows) * TILE_SIZE * scale <= height) return scale;
  }
  return TILE_SCALE;
}
