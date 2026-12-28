import { afterEach, expect, it, vi } from 'vitest';
import { legend } from '../play2/content.js';
import { FINE_DETAIL } from '../scene/fine/grid.js';
import { isFineStage } from '../scene/fine/stages.js';
import { tileAtCoordinates } from '../scene/terrain/edges.js';
import { COLUMNS, drawPrologue, HEIGHT, placeOf, POSITIONS, VILLAGE, WIDTH } from './art.js';
import { CAPTIONS, WORLDS } from './data.js';

function brush() {
  return { fillStyle: '', globalAlpha: 1, font: '', textAlign: 'left', imageSmoothingEnabled: true,
    fillRect: vi.fn(), fillText: vi.fn(), drawImage: vi.fn(), scale: vi.fn(), setTransform: vi.fn(), translate: vi.fn(),
    save: vi.fn(), restore: vi.fn(), beginPath: vi.fn(), rect: vi.fn(), clip: vi.fn() };
}
afterEach(() => vi.unstubAllGlobals());
it('takes one lit, empty place of every world for its picture', () => {
  for (const world of WORLDS) {
    const { stage, at } = placeOf(world);
    expect(stage.world).toBe(world); expect(stage.entities).toEqual([]);
    expect(stage.map[at.line]?.[at.col], world).toBeDefined();
  }
  expect(isFineStage(placeOf('margin').stage.id)).toBe(true);
});
it('writes the village in letters its legend knows, and moves Tilde one key at a time over open ground', () => {
  for (const row of VILLAGE) { expect(row).toHaveLength(COLUMNS); for (const char of row) expect(legend.tiles.some(tile => tile.char === char), char).toBe(true); }
  for (const { line, col } of POSITIONS) expect(tileAtCoordinates(VILLAGE, line, col, legend)?.walkable).toBe(true);
  const steps = POSITIONS.slice(1).map((at, index) => [at.line - (POSITIONS[index]?.line ?? 0), at.col - (POSITIONS[index]?.col ?? 0)]);
  expect(steps).toEqual([[0, -1], [1, 0], [-1, 0], [0, 1]]);
});
it('paints every still once, and puts frames together from whole fine pixels inside the picture', () => {
  const createElement = vi.fn(() => ({ width: 0, height: 0, getContext: () => brush() }));
  vi.stubGlobal('document', { createElement });
  const context = brush(); const canvas = context as unknown as CanvasRenderingContext2D;
  drawPrologue(canvas, 0, 900, false);
  const prepared = createElement.mock.calls.length;
  expect(prepared).toBe(5);
  for (let beat = 0; beat < CAPTIONS.length; beat++) for (const elapsed of [0, 130, 450, 950, 1799, 2600, 3990, 9000]) {
    drawPrologue(canvas, beat, elapsed, false); drawPrologue(canvas, beat, elapsed, true);
    expect(context.globalAlpha).toBe(1);
  }
  expect(createElement).toHaveBeenCalledTimes(prepared);
  for (const [, fromX, fromY, fromWidth, fromHeight, x, y, width, height] of context.drawImage.mock.calls as number[][]) {
    expect([fromX, fromY, fromWidth, fromHeight].every(Number.isInteger)).toBe(true);
    expect([(x ?? NaN) * FINE_DETAIL, (y ?? NaN) * FINE_DETAIL].every(Number.isInteger)).toBe(true);
    expect((x ?? 0) + (width ?? 0)).toBeLessThanOrEqual(WIDTH); expect((y ?? 0) + (height ?? 0)).toBeLessThanOrEqual(HEIGHT);
  }
  for (const [x, y, width, height] of context.fillRect.mock.calls as number[][]) {
    for (const value of [x, y, width, height]) expect(Number.isInteger((value ?? NaN) * FINE_DETAIL), String([x, y, width, height])).toBe(true);
  }
});
