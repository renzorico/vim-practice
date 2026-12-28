import { expect, it } from 'vitest';
import { stages } from '../../play2/content.js';
import { createEngine } from '@escape/engine';
import { createWorldSim } from '@escape/world';
import { litSprite } from '../darkness.js';
import { FINE_DETAIL } from '../fine/grid.js';
import { paintStage, pictureWindow, sceneWindow, stageNow } from './stagePicture.js';

const ROWS = 9;
const COLS = 18;
it.each(stages.filter(item => item.stage.type !== 'text').map(item => [item.stage.id, item] as const))(
  'paints the opening view of %s: start inside, no gap, brush reset', (_, { stage, legend }) => {
    const view = pictureWindow(stage, ROWS, COLS);
    // Never past the map on one side only: a smaller map sits in the middle.
    const width = Math.max(...stage.map.map(row => row.length));
    if (width >= COLS) expect(view.col).toBeGreaterThanOrEqual(0);
    else expect(Math.abs(-view.col - (view.col + COLS - width))).toBeLessThanOrEqual(1);
    expect(stage.start.line).toBeGreaterThanOrEqual(view.line); expect(stage.start.line).toBeLessThan(view.line + ROWS);
    expect(stage.start.col).toBeGreaterThanOrEqual(view.col); expect(stage.start.col).toBeLessThan(view.col + COLS);
    // The canvas is scaled, so that a fine pixel is a whole one.
    const height = ROWS * 16 * FINE_DETAIL; const across = COLS * 16 * FINE_DETAIL;
    const covered = new Uint8Array(height * across);
    const brush = { fillStyle: '' as string | CanvasGradient | CanvasPattern, globalAlpha: 1,
      fillRect(...rect: number[]): void {
        const [x = 0, y = 0, wide = 0, tall = 0] = rect.map(value => value * FINE_DETAIL);
        expect([x, y, wide, tall].every(Number.isInteger)).toBe(true);
        expect(String(this.fillStyle)).toMatch(/^#[0-9a-f]{6}$/);
        for (let row = Math.max(0, y); row < Math.min(height, y + tall); row++) {
          for (let col = Math.max(0, x); col < Math.min(across, x + wide); col++) covered[row * across + col] = 1;
        }
      } };
    const colors = new Set<string>();
    const fillRect = brush.fillRect;
    brush.fillRect = function (x, y, width, height) { colors.add(String(this.fillStyle)); fillRect.call(this, x, y, width, height); };
    paintStage(brush, stage, legend, view);
    expect(colors.size).toBeGreaterThan(8);
    expect(brush.globalAlpha).toBe(1);
    expect(covered.every(Boolean)).toBe(true);
  });
it('shows an ending where the player stands: beside the Lamplighter, under a lit lamp', () => {
  const tower = stages.find(item => item.stage.id === 'lighthouse');
  if (!tower) throw new Error('no lighthouse');
  const { stage, legend } = tower;
  const world = createWorldSim(createEngine()).init(stage, legend, { learnedCommands: [], flags: {} });
  const keeper = world.entities.find(entity => entity.id === 'lamplighter');
  if (!keeper) throw new Error('no lamplighter');
  const seen = (view: ReturnType<typeof pictureWindow>): boolean => keeper.at.line >= view.line && keeper.at.line < view.line + ROWS
    && keeper.at.col >= view.col && keeper.at.col < view.col + COLS;
  expect(seen(pictureWindow(stage, ROWS, COLS))).toBe(false);
  const top = { ...world, engine: { ...world.engine, cursor: { line: keeper.at.line, col: keeper.at.col - 1 } } };
  const now = stageNow(stage, top);
  expect(now.start).toEqual(top.engine.cursor); expect(now.map).toBe(top.engine.lines);
  expect(seen(sceneWindow(now, ROWS, COLS))).toBe(true);
  expect(litSprite('lamp', stage, { 'lighthouse.lit': true }, 1, 1)).toBe('lamp-lit');
  expect(litSprite('lamp', stage, {}, 1, 1)).toBe('lamp');
});
it.each(stages.filter(item => item.stage.type !== 'text').map(item => [item.stage.id, item.stage] as const))(
  'keeps a player on the last row of %s above the words', (_, stage) => {
    const line = stage.map.length - 1;
    const view = sceneWindow({ ...stage, start: { line, col: 0 } }, ROWS, COLS);
    expect(line - view.line).toBeGreaterThanOrEqual(0); expect(line - view.line).toBeLessThan(ROWS / 2);
  });
