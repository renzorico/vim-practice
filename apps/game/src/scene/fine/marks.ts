import type { PixelRect } from '../terrain/art.js';
import { ellipse, FineGrid, type Shape } from './grid.js';
import { T } from './ground.js';

/** What the game draws over a map to guide the eye: where to stand, what to go to, what a command will touch. */
export type Mark = 'normal' | 'insert' | 'operator-pending' | 'stand' | 'stand-ready' | 'range' | 'arrow' | 'person';
const EDGE = 0x20252b;
const BUBBLE = 0xfffbec;
const whole = (color: number, alpha: number, x: number, y: number, width: number, height: number): PixelRect =>
  ({ x: x / 2, y: y / 2, width: width / 2, height: height / 2, color, alpha });

/** `joins`: which sides go on into the next marked cell. Five places on one word are one place to stand, not five. */
export function markArt(mark: string, color: number, joins = ''): readonly PixelRect[] {
  const grid = new FineGrid(T, T); const wash: PixelRect[] = [];
  if (mark === 'range') return [whole(color, 1, 2, 2, T - 4, T - 4)];
  if (mark === 'stand' || mark === 'stand-ready') {
    const left = joins.includes('l') ? 0 : 2; const right = joins.includes('r') ? T : T - 2;
    wash.push(whole(color, 0.2, left, 3, right - left, T - 6));
    // Two tones along the line: it reads on grass, on pale stone and on paper.
    const tone = (at: number): number => mark === 'stand' && at % 8 >= 4 ? EDGE : color;
    for (let x = left; x < right; x++) { grid.rect(x, 2, tone(x), 1, 2); grid.rect(x, T - 4, tone(x), 1, 2); }
    for (let y = 2; y < T - 2; y++) { if (left) grid.rect(2, y, tone(y), 2); if (right < T) grid.rect(T - 4, y, tone(y), 2); }
  } else if (mark === 'insert') { grid.rect(0, 0, color, 4, T); grid.rect(4, 0, EDGE, 1, T); }
  else if (mark === 'operator-pending') { grid.rect(2, T - 5, color, T - 4, 3); grid.rect(2, T - 2, EDGE, T - 4, 1); }
  else if (mark === 'person') {
    grid.figure([{ shape: ellipse(15.5, 10, 12, 9.4), ramp: [BUBBLE, BUBBLE, BUBBLE, BUBBLE] }, { shape: tip(14, 18, 6), ramp: [BUBBLE, BUBBLE, BUBBLE, BUBBLE] }], EDGE);
    grid.rect(14, 4, EDGE, 4, 8); grid.rect(14, 14, EDGE, 4, 3);
  } else if (mark === 'arrow') {
    grid.figure([{ shape: tip(15.5, 8, 11), ramp: [color, color, color, color] }], EDGE);
    for (let step = 0; step < 9; step++) grid.rect(6 + step, 9 + step, 0xffffff, 2);
  } else { // The block cursor of normal mode: four corners, joined by a thin line.
    for (const at of [0, T - 1]) { grid.rect(0, at, EDGE, T); grid.rect(at, 0, EDGE, 1, T); }
    for (const at of [1, T - 3]) { grid.rect(1, at, color, T - 2, 2); grid.rect(at, 1, color, 2, T - 2); }
  }
  return [...wash, ...grid.rects()];
}
/** A triangle that points down. */
const tip = (cx: number, top: number, half: number): Shape => ({ cx, cy: top + half / 2, rx: half, ry: half / 2 + 1, has: (x, y) => y >= top && Math.abs(x - cx) <= half - (y - top) });

/** The soft shade under whoever stands on a tile. */
export function footShade(): readonly PixelRect[] {
  const pixels: PixelRect[] = [];
  for (const [half, high, alpha] of [[13, 5, 0.12], [11, 4, 0.12], [8, 3, 0.14]] as const) for (let y = -high; y <= high; y++) {
    const reach = Math.round(half * Math.sqrt(1 - (y / (high + 0.5)) ** 2)); pixels.push(whole(0x10141d, alpha, 16 - reach, 26 + y, reach * 2, 1));
  }
  return pixels;
}
/** One puff over a chimney. */
export function puff(): readonly PixelRect[] {
  const pixels: PixelRect[] = [];
  for (const [cx, cy, radius, alpha] of [[12, 18, 7, 0.3], [20, 17, 6, 0.3], [16, 13, 7, 0.35]] as const) for (let y = -radius; y <= radius; y++) {
    const reach = Math.round(Math.sqrt(radius * radius - y * y)); if (reach) pixels.push(whole(0xe4dbc3, alpha, cx - reach, cy + y, reach * 2, 1));
  }
  return pixels;
}
