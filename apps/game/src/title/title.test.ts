import { describe, expect, it } from 'vitest';
import { legend } from '../play2/content.js';
import { FINE_DETAIL } from '../scene/fine/grid.js';
import { chimneys, paintPaper, paintTops } from '../scene/fine/picture.js';
import { findBuildings } from '../scene/terrain/buildings.js';
import { cellState, paintWorld, TITLE_HEIGHT, TITLE_ROWS, TITLE_WIDTH } from './scene.js';

function recorder() {
  const rects: { x: number; y: number; width: number; height: number; color: string }[] = [];
  const brush = { fillStyle: '' as string | CanvasGradient | CanvasPattern, globalAlpha: 1,
    fillRect(x: number, y: number, width: number, height: number): void { rects.push({ x, y, width, height, color: String(this.fillStyle) }); } };
  return { brush, rects };
}
describe('title scene', () => {
  it('is authored in letters the Margin legend knows, filling the canvas width', () => {
    const known = new Set(legend.tiles.map(tile => tile.char));
    for (const row of TITLE_ROWS) {
      expect(row.length * 16).toBe(TITLE_WIDTH);
      for (const char of row) expect(known.has(char), char).toBe(true);
    }
    expect(findBuildings(TITLE_ROWS, legend)).toHaveLength(3);
  });
  it('unwrites from the right only, and stands still with reduced motion', () => {
    const states = TITLE_ROWS.flatMap((row, line) => [...row].map((_, col) => ({ col, state: cellState(line, col, 0, true) })));
    expect(states.filter(cell => cell.col < 17).every(cell => cell.state === 0)).toBe(true);
    for (let elapsed = 0; elapsed < 20000; elapsed += 160) for (let line = 0; line < TITLE_ROWS.length; line++) {
      for (let col = 0; col < 18; col++) expect(cellState(line, col, elapsed, false)).toBe(0);
    }
    for (const state of [1, 2]) expect(states.some(cell => cell.state === state)).toBe(true);
    expect(TITLE_ROWS.every((row, line) => [...row].every((_, col) => cellState(line, col, 0, true) === cellState(line, col, 9000, true)))).toBe(true);
    expect(TITLE_ROWS.some((row, line) => [...row].some((_, col) => cellState(line, col, 0, false) !== cellState(line, col, 4000, false)))).toBe(true);
  });
  it('paints inside the canvas and resets the brush', () => {
    const { brush, rects } = recorder();
    paintWorld(brush);
    expect(brush.globalAlpha).toBe(1);
    expect(rects.some(rect => rect.y + rect.height >= TITLE_HEIGHT)).toBe(true);
    expect(rects.every(rect => rect.y >= 0)).toBe(true);
  });
  it('raises the crowns of its first row over the horizon, and smoke over every roof', () => {
    const { brush, rects } = recorder();
    paintTops(brush, ['T'], 16);
    expect(rects.length).toBeGreaterThan(0);
    expect(rects.every(rect => rect.y >= 8 && rect.y < 16)).toBe(true);
    expect(chimneys(TITLE_ROWS)).toHaveLength(3);
  });
  it('tears blank page only on the sides asked for, and draws none without a size', () => {
    const { brush, rects } = recorder();
    paintPaper(brush, 32, 16, 16, 16);
    expect(rects).toHaveLength(1);
    paintPaper(brush, 32, 16, 16, 16, { left: true });
    expect(rects.slice(1).every(rect => rect.x <= 48 && rect.y >= 16 && rect.y + rect.height <= 32)).toBe(true);
    const drawn = rects.length;
    paintPaper(brush, 0, 0, 0, 16, { bottom: true });
    expect(rects).toHaveLength(drawn);
    // Every edge falls on a fine pixel: anything between them would blur.
    for (const rect of rects) for (const value of [rect.x, rect.y, rect.width, rect.height]) expect(Number.isInteger(value * FINE_DETAIL)).toBe(true);
  });
});
it('lights the lamp, brighter sky included, only once the file is saved', () => {
  const paint = (saved: boolean): string => { const { brush, rects } = recorder(); paintWorld(brush, saved); return rects.map(rect => rect.color).join(); };
  expect(paint(true)).toContain('#ffe9a8');
  expect(paint(false)).not.toContain('#ffe9a8');
});
