import { useEffect, useRef, useState } from 'react';
import type { EngineState } from '@escape/engine';
import { stages } from '../content.js';
import { FINE_DETAIL } from '../../scene/fine/grid.js';
import { FIGURE_OFFSET, figureArt } from '../../scene/fine/people.js';
import { fineTile, fineTop } from '../../scene/fine/stages.js';
import { PAGE, TILE_SIZE } from '../../scene/palette.js';
import { paintPixels } from '../../scene/terrain/tableau.js';
import { tileGrid } from '../../scene/tiles.js';
import type { Lesson } from './lessons.js';

const MAX_ROWS = 3;
const SCALE = 3;
/** Room above the first row: a figure stands taller than its tile. */
export const HEADROOM = -FIGURE_OFFSET.y;
const CURSOR_GOLD = '#fabd2f';
const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

/** Whole pixels, ground right to both edges, and enough space to follow the cursor. */
export function stripLayout(width: number) {
  const columns = Math.ceil(width / (TILE_SIZE * SCALE));
  return { columns, width: columns * TILE_SIZE * SCALE, tileHeight: TILE_SIZE * SCALE };
}
export function TileStrip({ state, lesson, typed }: {
  readonly state: EngineState; readonly lesson: Lesson; readonly typed: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const measure = (): void => setWidth(node.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const { columns, width: drawnWidth, tileHeight } = stripLayout(width);
  const firstRow = Math.max(0, Math.min(state.cursor.line - 1, state.lines.length - MAX_ROWS));
  const rows = state.lines.slice(firstRow, firstRow + MAX_ROWS);
  const contentWidth = Math.max(1, ...rows.map(row => row.length));
  const leftPad = Math.max(0, Math.floor((columns - contentWidth) / 2));
  const headroom = lesson.terrain ? HEADROOM : 0;
  const height = rows.length * tileHeight + headroom * SCALE;
  const firstCol = Math.max(0, state.cursor.col - columns + 2);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const legend = stages.find(item => item.stage.id === lesson.stageId)?.legend;
    if (!legend) return;
    ctx.setTransform(FINE_DETAIL, 0, 0, FINE_DETAIL, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, columns * TILE_SIZE, headroom + rows.length * TILE_SIZE);
    ctx.translate(0, headroom);
    // The field's own choice of sprites: a run of dust is one drift.
    const grid = lesson.terrain ? tileGrid(state.lines, legend) : [];
    const ground = [lesson.ground.repeat(columns)];
    const figure = (name: string, x: number, y: number): void => paintPixels(ctx, figureArt(name, 0), x + FIGURE_OFFSET.x, y + FIGURE_OFFSET.y);
    /** A page of words has a block cursor, as the page itself does: Tilde would hide the letter. */
    const letterCell = (char: string, px: number, py: number, here: boolean): void => {
      ctx.fillStyle = here ? CURSOR_GOLD : hex(PAGE.ink); ctx.fillRect(px + 1, py + 2, 14, 13);
      ctx.fillStyle = hex(here ? PAGE.ink : PAGE.paper); ctx.font = '11px monospace'; ctx.textAlign = 'center'; ctx.fillText(char, px + 8, py + 12);
    };
    const eachCell = (visit: (line: number, col: number, px: number, py: number) => void): void => rows.forEach((_, y) => {
      for (let x = 0; x < columns; x++) visit(y + firstRow, x - leftPad + firstCol, x * TILE_SIZE, y * TILE_SIZE);
    });
    const isHere = (line: number, col: number): boolean => line === state.cursor.line && col === state.cursor.col;
    eachCell((line, col, px, py) => {
      const char = state.lines[line]?.[col];
      const tile = (lesson.terrain && col >= 0 ? fineTile(lesson.stageId, state.lines, line, col, legend, 0, grid[line]?.[col]) : undefined)
        ?? fineTile(lesson.stageId, ground, 0, (px / TILE_SIZE) % columns, legend);
      if (tile) paintPixels(ctx, tile.art(), px, py);
      if (!lesson.terrain && (isHere(line, col) || (char !== undefined && char !== ' '))) letterCell(char ?? ' ', px, py, isHere(line, col));
    });
    // The part of a tall thing that stands over the row behind it.
    if (lesson.terrain) eachCell((line, col, px, py) => {
      const top = fineTop(lesson.stageId, state.lines, line, col, legend, grid[line]?.[col] ?? '');
      if (top) paintPixels(ctx, top.art(), px, py - TILE_SIZE / 2);
    });
    // Whoever stands on a tile may be taller than it.
    eachCell((line, col, px, py) => {
      if (typed < (lesson.blotsUntil ?? Infinity) && lesson.blots.some(at => at.line === line && at.col === col)) figure('blot', px, py);
      if (isHere(line, col) && lesson.terrain) figure('player', px, py);
    });
  }, [state, lesson, typed, firstRow, firstCol, columns, leftPad, headroom]);
  return <div ref={container} className="notebook__strip" style={{ height }}>
    <canvas ref={canvas} width={columns * TILE_SIZE * FINE_DETAIL} height={(headroom + rows.length * TILE_SIZE) * FINE_DETAIL}
      style={{ left: Math.floor((width - drawnWidth) / 2), width: drawnWidth, height }}
      className="notebook__tiles" role="img" aria-label={`Tiles: ${state.lines.join(' / ')}. ${lesson.terrain ? 'Tilde' : 'The cursor'} is at row ${state.cursor.line + 1}, column ${state.cursor.col + 1}.`} />
  </div>;
}
