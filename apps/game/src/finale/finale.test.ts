import { createElement as element } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { HEIGHT, WIDTH } from '../prologue/art.js';
import { FINE_DETAIL } from '../scene/fine/grid.js';
import { drawFinale } from './art.js';
import { FINALE_SCENES, WORLD_PEOPLE, type FinaleSceneId } from './data.js';
import { FinaleScene } from './FinaleScene.js';

const SCENES = Object.keys(FINALE_SCENES) as readonly FinaleSceneId[];
function brush() {
  return { fillStyle: '', globalAlpha: 1, font: '', textAlign: 'left', imageSmoothingEnabled: true,
    fillRect: vi.fn(), fillText: vi.fn(), drawImage: vi.fn(), scale: vi.fn(), setTransform: vi.fn(), translate: vi.fn(),
    save: vi.fn(), restore: vi.fn(), beginPath: vi.fn(), rect: vi.fn(), clip: vi.fn(), measureText: () => ({ width: 40.3 }) };
}
afterEach(() => vi.unstubAllGlobals());
it('says each picture in two short lines, and gives every world one person', () => {
  for (const scene of SCENES) for (const line of FINALE_SCENES[scene].caption.split('\n')) expect(line.length, line).toBeLessThanOrEqual(48);
  expect(SCENES.every(scene => FINALE_SCENES[scene].caption.split('\n').length === 2)).toBe(true);
  expect(new Set(Object.values(WORLD_PEOPLE)).size).toBe(7);
});
it.each(SCENES)('%s paints from start to end on whole fine pixels, and stands still with reduced motion', scene => {
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => brush() }) });
  const paint = (elapsed: number, reduced: boolean) => {
    const context = brush();
    drawFinale(context as unknown as CanvasRenderingContext2D, scene, elapsed, reduced);
    expect(context.globalAlpha).toBe(1);
    for (const [x, y, width, height] of context.fillRect.mock.calls as number[][])
      for (const value of [x, y, width, height]) expect(Number.isInteger((value ?? NaN) * FINE_DETAIL), String([x, y, width, height])).toBe(true);
    return [context.drawImage.mock.calls.map(call => call.slice(1)), context.fillRect.mock.calls, context.fillText.mock.calls];
  };
  for (const elapsed of [0, 130, 990, 2600, 5000, 9000]) paint(elapsed, false);
  expect(paint(0, true)).toEqual(paint(60_000, true));
  expect(paint(0, false)).not.toEqual(paint(FINALE_SCENES[scene].ms, false));
});
it('is one dialog that reads its whole caption at once and says that Enter shows the rest first', () => {
  const html = renderToStaticMarkup(element(FinaleScene, { scene: 'folio-torn', onAdvance: () => {} }));
  expect(html.match(/role="dialog"/g)).toHaveLength(1);
  expect(html).toContain('It takes whole worlds now.');
  expect(html).toContain('show it all');
  expect(html).toContain(`width="${WIDTH * FINE_DETAIL}" height="${HEIGHT * FINE_DETAIL}"`);
});
