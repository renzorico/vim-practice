import { positionHash } from '../terrain/life.js';
import { drawPerson, INK, personOf, WHITE_HAIR, type Mood } from './cast.js';
import { box, ellipse, FineGrid, lit, part, type Ramp } from './grid.js';
import { BLACK, BRASS, GREY_STONE, IRON, layer, PAPER, TIMBER } from './kit.js';
import { drawTilde } from './people.js';

/** One picture for every stage, seen from the side as on a poster. All sizes are fine pixels. */
export const VIGNETTE = { width: 480, height: 160 } as const;
const { width: W, height: H } = VIGNETTE;
/** Where people's feet stand, unless a scene says otherwise. */
export const FLOOR = 140;
const PERSON_FOOT = 39;

const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]] as const;
const dither = (x: number, y: number): number => ((BAYER[y % 4]?.[x % 4] ?? 0) + 0.5) / 16;

/** Bands of colour from top to bottom, dithered into each other. */
export function sky(grid: FineGrid, bands: readonly number[], bottom: number = H): void {
  for (let y = 0; y < bottom; y++) for (let x = 0; x < W; x++) {
    const index = Math.floor(y / bottom * (bands.length - 1) + dither(x, y));
    grid.rect(x, y, bands[Math.min(bands.length - 1, index)] ?? 0);
  }
}
export function stars(grid: FineGrid, count: number, bottom: number): void {
  for (let star = 0; star < count; star++) grid.rect(positionHash(star, 3) % W, positionHash(star, 8) % bottom, star % 4 ? 0x9fb0dc : 0xfffaea, star % 9 ? 1 : 2);
}
export function disc(grid: FineGrid, x: number, y: number, radius: number, color: number): void {
  const shape = ellipse(x, y, radius, radius);
  for (let row = y - radius; row <= y + radius; row++) for (let col = x - radius; col <= x + radius; col++) if (shape.has(col, row)) grid.rect(col, row, color);
}
/** A line of hills, or of treetops when `crowns` is their width. */
export function hills(grid: FineGrid, top: number, swing: number, wave: number, color: number, edge: number, crowns = 0): void {
  for (let x = 0; x < W; x++) {
    const bump = crowns ? Math.sqrt(Math.max(0, 1 - ((x % crowns - crowns / 2) / (crowns / 2)) ** 2)) * crowns * 0.45 : 0;
    const y = Math.round(top + Math.sin(x / wave + top) * swing + Math.sin(x / wave * 2.7) * swing * 0.3 - bump);
    grid.rect(x, y, color, 1, H - y); grid.rect(x, y, edge, 1, 2);
  }
}
/** Ground from `top` down, with its lit edge and some specks. */
export function ground(grid: FineGrid, top: number, tones: Ramp, left = 0, right: number = W): void {
  grid.rect(left, top, tones[2], right - left, H - top); grid.rect(left, top, tones[3], right - left, 2);
  for (let speck = 0; speck < (right - left) * (H - top) / 90; speck++) {
    const x = left + positionHash(speck, left + 1) % Math.max(1, right - left - 6);
    grid.rect(x, top + 4 + positionHash(speck, 5) % Math.max(1, H - top - 4), speck % 3 ? tones[1] : tones[3], 2 + speck % 4);
  }
}
/** Bricks, blocks or boards behind everything: `tones` from joint to light. */
export function masonry(grid: FineGrid, tones: Ramp, wide: number, high: number, top = 0, bottom: number = H, left = 0, right: number = W): void {
  for (let y = top, course = 0; y < bottom; y += high, course++) for (let x = left - (course % 2 ? wide / 2 : 0); x < right; x += wide) {
    const from = Math.max(left, x); const to = Math.min(right, x + wide); const tall = Math.min(high, bottom - y);
    grid.rect(from, y, tones[positionHash(course, Math.round(x)) % 4 ? 2 : 1], to - from, tall);
    grid.rect(from, y, tones[3], to - from); grid.rect(from, y + tall - 1, tones[0], to - from); if (x + wide <= right) grid.rect(x + wide - 1, y, tones[0], 1, tall);
  }
}
/** Light from one place: what is near grows warmer and brighter, what is far away darker. */
export function light(grid: FineGrid, sources: readonly (readonly [x: number, y: number, reach: number])[], dark: number, bright = 1.25): void {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const near = Math.max(0, ...sources.map(([sx, sy, reach]) => 1 - Math.hypot(x - sx, (y - sy) * 1.1) / reach));
    const step = Math.min(4, Math.floor(near * 5 + dither(x, y))) / 4;
    grid.shade(x, y, dark + (bright - dark) * step);
  }
}
/** A shape drawn on its own small sheet first, so that a large picture stays quick. */
function pasted(grid: FineGrid, left: number, top: number, width: number, height: number, paint: (sheet: FineGrid) => void, flip = false): void {
  const sheet = new FineGrid(width, height);
  paint(sheet);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const color = sheet.at(flip ? width - 1 - x : x, y);
    if (color !== undefined) grid.rect(Math.round(left) + x, Math.round(top) + y, color);
  }
}
export interface Pose { readonly size?: number; readonly foot?: number; readonly mood?: Mood; readonly flip?: boolean; readonly ghost?: number }
/** Somebody of the cast, `x` in the middle, feet on `foot`. A ghost is one flat colour. */
export function person(grid: FineGrid, name: string, x: number, { size = 1.9, foot = FLOOR, mood = 'neutral', flip = false, ghost }: Pose = {}): void {
  const who = personOf(name);
  if (!who) throw new Error(`Nobody is called ${name}`);
  const pad = 6; const width = Math.ceil(40 * size) + pad * 2; const height = Math.ceil(44 * size) + pad * 2;
  pasted(grid, x - 16 * size - pad - (flip ? 8 * size : 0), foot - PERSON_FOOT * size - pad, width, height, sheet => {
    drawPerson(sheet, who, size, pad, pad, 0, mood);
    if (ghost !== undefined) for (let row = 0; row < height; row++) for (let col = 0; col < width; col++) if (sheet.at(col, row) !== undefined) sheet.rect(col, row, sheet.at(col, row) === INK ? lit(ghost, 1.35) : ghost);
  }, flip);
}
export interface TildePose { readonly size?: number; readonly foot?: number; readonly view?: 'down' | 'up' | 'side'; readonly step?: 0 | 1 | 2; readonly right?: boolean }
export function tilde(grid: FineGrid, x: number, { size = 1.9, foot = FLOOR, view = 'side', step = 0, right = false }: TildePose = {}): void {
  const pad = 6; const width = Math.ceil(38 * size) + pad * 2;
  pasted(grid, x - 16 * size - pad - (right ? 5 * size : 0), foot - PERSON_FOOT * size - pad, width, Math.ceil(44 * size) + pad * 2, sheet => drawTilde(sheet, size, pad, pad, view, step), right);
}

const eyes = (grid: FineGrid, x: number, y: number, size: number, color = 0xf6f3ea): void => {
  for (const side of [-1, 1]) { grid.rect(Math.round(x + side * 5 * size - 2 * size), Math.round(y), color, Math.round(4 * size), Math.round(6 * size)); grid.rect(Math.round(x + side * 5 * size - size), Math.round(y + 2 * size), INK, Math.round(2 * size), Math.round(3 * size)); }
};
/** Spilt ink that looks back. */
export function blot(grid: FineGrid, x: number, foot: number, size = 1): void {
  const s = size; const w = Math.ceil(44 * s); const h = Math.ceil(36 * s); const cx = w / 2;
  pasted(grid, x - cx, foot - h + 2, w, h, sheet => sheet.figure([layer(ellipse(cx, 20 * s, 13 * s, 13 * s), BLACK), layer(ellipse(cx - 13 * s, 30 * s, 6 * s, 4 * s), BLACK),
    layer(ellipse(cx + 13 * s, 30 * s, 6 * s, 4 * s), BLACK), layer(ellipse(cx, 31 * s, 8 * s, 3 * s), BLACK), layer(ellipse(cx - 7 * s, 6 * s, 2.4 * s, 4 * s), BLACK)], 0x07080e));
  eyes(grid, x, foot - 21 * s, s);
}
/** Dot is a blot too, but a small round one on the player's side. */
export function dot(grid: FineGrid, x: number, foot: number, size = 1): void {
  const r = 11 * size; const w = Math.ceil(r * 2.6); const h = Math.ceil(r * 3);
  pasted(grid, x - w / 2, foot - h + 2, w, h, sheet => sheet.figure([layer(ellipse(w / 2, h - r - 3, r, r), [0x1b1d2a, 0x282b3b, 0x3a3f56, 0x6a7190]), layer(ellipse(w / 2 + r * 0.6, h - r * 2.3, r * 0.25, r * 0.3), BLACK)], 0x07080e));
  eyes(grid, x, foot - r * 1.4, size * 0.9);
}
/** A rounded solid with an ink line: rocks, crowns, sacks, hills of paper. */
export function lump(grid: FineGrid, x: number, y: number, rx: number, ry: number, ramp: Ramp, flat = false): void {
  pasted(grid, x - rx - 2, y - ry - 2, Math.ceil(rx * 2 + 5), Math.ceil(ry * 2 + 5), sheet => sheet.figure([layer(part(ellipse(rx + 2, ry + 2, rx, ry), (_, row) => !flat || row < ry * 1.55), ramp)], INK));
}
/** A box with an ink line; `slope` narrows it towards the top. */
export function block(grid: FineGrid, left: number, top: number, width: number, height: number, ramp: Ramp, slope = 0): void {
  pasted(grid, left - 2, top - 2, width + 4, height + 4, sheet => sheet.figure([layer(box(2, 2, width + 1, height + 1, slope), ramp)], INK));
}
export function tree(grid: FineGrid, x: number, foot: number, size: number, ramp: Ramp): void {
  block(grid, Math.round(x - 4 * size), Math.round(foot - 22 * size), Math.round(8 * size), Math.round(22 * size), TIMBER);
  const w = Math.ceil(56 * size); const h = Math.ceil(50 * size);
  pasted(grid, x - w / 2, foot - 64 * size, w, h, sheet => sheet.figure([layer(ellipse(w * 0.3, h * 0.6, w * 0.26, h * 0.3), ramp), layer(ellipse(w * 0.7, h * 0.6, w * 0.26, h * 0.3), ramp), layer(ellipse(w * 0.5, h * 0.45, w * 0.33, h * 0.4), ramp)], INK));
}
export function crate(grid: FineGrid, left: number, foot: number, size: number, ramp: Ramp = TIMBER): void {
  block(grid, left, foot - size, size, size, ramp);
  for (const at of [0.32, 0.64]) grid.rect(left + 1, Math.round(foot - size + size * at), ramp[0], size - 2);
  const rim = Math.max(3, Math.round(size / 9));
  for (const x of [left + 1, left + size - rim]) { grid.rect(x, foot - size + 1, ramp[3], rim, size - 2); grid.rect(x, foot - size + 1, ramp[1], 1, size - 2); }
}
export function lamp(grid: FineGrid, x: number, y: number, on = true): void {
  block(grid, x - 8, y, 17, 22, IRON); grid.rect(x - 5, y + 4, on ? 0xffd45e : 0x262a38, 11, 14); if (on) { grid.rect(x - 2, y + 7, 0xfff6de, 5, 9); }
  block(grid, x - 5, y - 5, 11, 5, IRON); grid.rect(x - 1, y - 9, INK, 3, 4);
}
export function candle(grid: FineGrid, x: number, foot: number): void {
  block(grid, x - 7, foot - 3, 15, 3, BRASS); block(grid, x - 3, foot - 16, 7, 13, PAPER);
  grid.rect(x, foot - 21, 0xff9d3c, 2, 5); grid.rect(x, foot - 20, 0xfff2a8, 1, 3);
}
/** A sheet of writing. `holes` are the lines that are missing. */
export function sheet(grid: FineGrid, left: number, top: number, width: number, height: number, holes: readonly number[] = [], step = 8): void {
  block(grid, left, top, width, height, [0xb7a57e, 0xe6dab8, 0xf6efd4, 0xfffbec]);
  for (let y = top + 9, line = 0; y < top + height - 5; y += step, line++) {
    const long = Math.round((width - 18) * (0.55 + (positionHash(line, left) % 45) / 100));
    if (holes.includes(line)) { for (let x = left + 9; x < left + 9 + long; x += 6) grid.rect(x, y + 1, 0xbd5140, 3); } else words(grid, left + 9, y, long, 0x594332);
  }
}
/** Writing too small to read: words of different length. */
export function words(grid: FineGrid, left: number, y: number, long: number, color: number, thick = 2): void {
  for (let x = left, word = 0; x < left + long; word++) { const wide = 5 + positionHash(word, y) % 14; grid.rect(x, y, color, Math.min(wide, left + long - x), thick); x += wide + 4; }
}
/** An open book, seen from its reader's side. */
export function book(grid: FineGrid, x: number, top: number, width: number, height: number, holes: readonly number[] = []): void {
  block(grid, x - width / 2 - 5, top + 5, width + 10, height, [0x4a1e22, 0x702a36, 0x963a45, 0xbf5c5c]);
  sheet(grid, x - width / 2, top, width / 2 - 1, height, holes); sheet(grid, x + 1, top, width / 2 - 1, height, holes.map(line => line + 1));
  grid.shade(x - 7, top, 0.86, 14, height);
}
export function quill(grid: FineGrid, x: number, y: number, size = 1): void {
  const w = Math.ceil(46 * size); const h = Math.ceil(60 * size);
  pasted(grid, x, y - h, w, h, sheetGrid => {
    sheetGrid.figure([layer(part(box(1, 1, w - 2, h - 2), (px, py) => Math.abs(px + py * 0.7 - 43 * size) < 5.4 * size * Math.min(1, (h - py) / (22 * size), (py + 4) / (12 * size))), WHITE_HAIR)], INK);
    for (let py = 5; py < h - 2; py++) sheetGrid.rect(Math.round(43 * size - py * 0.7), py, WHITE_HAIR[0]);
  });
}
/** A shelf of books: every spine its own colour, or all of one. */
export function shelf(grid: FineGrid, left: number, top: number, width: number, height: number, tones?: Ramp, gapAt?: number): void {
  block(grid, left, top, width, height + 6, TIMBER); grid.rect(left + 4, top + 4, 0x2a1a16, width - 8, height - 4);
  const colors = [0x963a45, 0x43809c, 0x6b866b, 0xb07a28, 0x6c5a8e, 0x8e6242];
  for (let x = left + 5, at = 0; x < left + width - 9; at++) {
    const wide = 5 + positionHash(at, top) % 5; const tall = height - 8 - positionHash(at, left) % Math.max(1, Math.round(height / 4));
    const color = tones?.[positionHash(at, 2) % 2 + 1] ?? colors[positionHash(at, top + left) % colors.length] ?? 0;
    if (gapAt === undefined || x < gapAt || x > gapAt + 26) {
      grid.rect(x, top + height - tall, INK, wide + 1, tall); grid.rect(x, top + height - tall + 1, color, wide, tall - 1);
      grid.rect(x, top + height - tall + 1, lit(color, 1.3), 1, tall - 1); grid.rect(x + 1, top + height - tall + 5, lit(color, 1.5), wide - 2, 2);
    }
    x += wide + 1;
  }
}
export function crystal(grid: FineGrid, x: number, foot: number, size: number, on: boolean): void {
  const tones = on ? [0x5a3a9c, 0x8a5ed0, 0xb48cf0, 0xecdcff] as const : [0x2c2744, 0x3a3456, 0x4c4570, 0x655d8e] as const;
  for (const [dx, tall, half] of [[-13, 26, 6], [13, 30, 6], [0, 48, 9]] as const) for (let y = 0; y < tall * size; y++) {
    const reach = Math.round(Math.min(half * size, y * 0.8)); const cx = Math.round(x + dx * size); const row = Math.round(foot - tall * size + y);
    grid.rect(cx - reach - 1, row, INK, reach * 2 + 3); grid.rect(cx - reach, row, tones[2], reach + 1); grid.rect(cx + 1, row, tones[1], reach); grid.rect(cx - reach, row, tones[3], Math.max(1, reach >> 1));
  }
}
/** Five by seven letters, for the few that a picture has to say. */
const LETTERS: Readonly<Record<string, readonly string[]>> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'], B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'], E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'], Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'], '(': ['..#..', '.#...', '#....', '#....', '#....', '.#...', '..#..'], ')': ['..#..', '...#.', '....#', '....#', '....#', '...#.', '..#..'],
};
export function letter(grid: FineGrid, char: string, left: number, top: number, scale: number, color: number, shadow?: number): void {
  LETTERS[char]?.forEach((row, y) => [...row].forEach((cell, x) => {
    if (cell !== '#') return;
    if (shadow !== undefined) grid.rect(left + x * scale + 1, top + y * scale + 1, shadow, scale, scale);
    grid.rect(left + x * scale, top + y * scale, color, scale, scale);
  }));
}
/** Where the page has been wiped: blank paper with a torn edge, from `left` on. */
export function wiped(grid: FineGrid, left: number, right: number = W, top = 0): void {
  for (let y = top; y < H; y++) {
    const edge = left + positionHash(y >> 2, 11) % 9;
    grid.rect(edge, y, y % 14 === 13 ? 0xdfd9c0 : 0xf6efd4, right - edge); grid.rect(edge - 2, y, 0xa9a295, 2);
  }
}
export function rope(grid: FineGrid, fromX: number, fromY: number, toX: number, toY: number, sag = 0, color = 0xcbb68e): void {
  const steps = Math.max(Math.abs(toX - fromX), Math.abs(toY - fromY), 1);
  for (let step = 0; step <= steps; step++) {
    const at = step / steps; const x = Math.round(fromX + (toX - fromX) * at); const y = Math.round(fromY + (toY - fromY) * at + Math.sin(at * Math.PI) * sag);
    grid.rect(x - 1, y - 1, INK, 4, 4); grid.rect(x, y, step % 6 < 3 ? color : lit(color, 0.75), 2, 2);
  }
}
export function column(grid: FineGrid, x: number, top: number, foot: number, wide: number, ramp: Ramp = GREY_STONE): void {
  block(grid, x - wide / 2, top, wide, foot - top, ramp);
  for (let line = x - wide / 2 + 5; line < x + wide / 2 - 3; line += 6) grid.rect(line, top + 8, ramp[1], 2, foot - top - 16);
  block(grid, x - wide / 2 - 4, top, wide + 8, 7, ramp); block(grid, x - wide / 2 - 4, foot - 7, wide + 8, 7, ramp);
}
