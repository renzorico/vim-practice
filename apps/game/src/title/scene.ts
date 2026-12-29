import { box, ellipse, FINE_DETAIL, FineGrid, type Shape } from '../scene/fine/grid.js';
import { chimneys, paintFigure, paintGround, paintLetters, paintNight, paintPaper, paintTops, personArt } from '../scene/fine/picture.js';
import { positionHash } from '../scene/terrain/life.js';
import { paintPixels, TABLEAU_TILE, type Brush } from '../scene/terrain/tableau.js';

/** Field pixels. The canvas has FINE_DETAIL times as many. */
export const TITLE_WIDTH = 384;
export const TITLE_HEIGHT = 240;
export const TITLE_FRAME_MS = 160;
/** The first row of ground; above it is the sky. */
const GROUND_LINE = 5;
export const GROUND_TOP = GROUND_LINE * TABLEAU_TILE;
/** The village at dawn, in the Margin's own letters. The menu stands over its first eight columns. */
export const TITLE_ROWS = [
  'TTTTTTTTTTTTTTTTTTTTTTTT',
  'TT HHH    HHHH  T HHH TT',
  'TT HHH    HHHH    HHH  T',
  'T                      T',
  '........................',
  'T      T   T  O    ~~~~ ',
  'T  T                ~~~T',
  'TT   T  T       S     TT',
  'TTT TTT  T   T     TTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTT',
] as const;
const TILDE_AT = { line: 4, col: 16 };
const SUN = { x: 520, y: 146, radius: 46 };
const LIGHTHOUSE = { x: 446, y: 34 };
/** Dawn, from the top of the sky down. */
const SKY = [0x4b4668, 0x5d4f72, 0x74597a, 0x8f667f, 0xab7680, 0xc78a7e, 0xdda17f, 0xedbb8a, 0xf6d3a0, 0xfbe5bb] as const;
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]] as const;
const GLOW = 0xfff0c4;
const LAMP = '#ffe9a8';
const FAR_HILL = [0xb0808a, 0xc49194] as const;
const NEAR_HILL = [0x5f6b6e, 0x74807a] as const;
const TOWER = { light: 0xe9dccb, base: 0xc9b9b0, shade: 0x96858c, stripe: 0xa9544a, stripeShade: 0x7a3f45, ink: 0x2b2836, lamp: 0x5a5268 } as const;
const TILDE_INK = '#a29b84';

/** How far a cell has been unwritten: 0 whole, 1 its letter shows, 2 blank page. */
export function cellState(line: number, col: number, elapsed: number, reducedMotion: boolean): 0 | 1 | 2 {
  const breath = reducedMotion ? 0 : Math.sin(elapsed / 2600) * 0.9;
  const depth = col + breath + (positionHash(line, col) % 100) / 50 - line * 0.12;
  return depth > 22.2 ? 2 : depth > 20 ? 1 : 0;
}

const CHIMNEYS = chimneys(TITLE_ROWS);

function clouds(grid: FineGrid): void {
  for (const [x, y, size] of [[70, 44, 1], [330, 26, 0.8], [640, 40, 1.1], [566, 78, 0.6], [250, 86, 0.6]] as const) {
    const puffs: readonly Shape[] = [ellipse(x, y, 46 * size, 7 * size), ellipse(x - 14 * size, y - 6 * size, 18 * size, 10 * size), ellipse(x + 12 * size, y - 9 * size, 15 * size, 11 * size), ellipse(x + 30 * size, y - 4 * size, 13 * size, 7 * size)];
    const inside = (px: number, py: number): boolean => py <= y + 4 * size && puffs.some(puff => puff.has(px, py));
    for (let py = Math.floor(y - 24 * size); py <= y + 8 * size; py++) for (let px = Math.floor(x - 48 * size); px <= x + 48 * size; px++) {
      // Lit from below, where the sun comes up.
      if (inside(px, py)) grid.rect(px, py, !inside(px, py + 2) ? 0xf9cf9f : !inside(px, py + 5) ? 0xe0a68c : inside(px, py - 2) ? 0xb98290 : 0xa27288);
    }
  }
}
/** The Lighthouse on its hill, the lamp out until the file is saved. */
function lighthouse(grid: FineGrid): void {
  const { x, y } = LIGHTHOUSE;
  for (let row = 24; row < 118; row++) {
    const half = 9 + Math.floor((row - 24) / 20);
    const stripe = Math.floor((row - 24) / 16) % 2 === 1;
    for (let across = -half; across <= half; across++) {
      const turned = across / half;
      grid.rect(x + across, y + row, Math.abs(across) === half ? TOWER.ink : turned > 0.35 ? TOWER.light : turned > -0.3 ? stripe ? TOWER.stripe : TOWER.base : stripe ? TOWER.stripeShade : TOWER.shade);
      if (stripe && turned > 0.35 && Math.abs(across) !== half) grid.rect(x + across, y + row, 0xc96f5c);
    }
  }
  grid.rect(x - 13, y + 21, TOWER.ink, 27, 4); grid.rect(x - 12, y + 22, TOWER.base, 25, 1);
  grid.rect(x - 8, y + 8, TOWER.ink, 17, 13); grid.rect(x - 7, y + 9, TOWER.lamp, 15, 11);
  grid.rect(x - 1, y + 9, TOWER.ink, 2, 11);
  const cap = box(x - 10, y, x + 10, y + 7, 1.2);
  for (let row = y; row <= y + 7; row++) for (let across = x - 11; across <= x + 11; across++) if (cap.has(across, row)) grid.rect(across, row, across > x + 2 ? TOWER.stripe : TOWER.stripeShade);
  grid.rect(x, y - 5, TOWER.ink, 1, 5);
  for (const row of [40, 72]) { grid.rect(x - 2, y + row, TOWER.ink, 4, 7); grid.rect(x - 1, y + row + 1, 0xfabd2f, 2, 5); }
}
export function paintSky(brush: Brush): void {
  const width = TITLE_WIDTH * FINE_DETAIL; const horizon = GROUND_TOP * FINE_DETAIL + TABLEAU_TILE;
  const grid = new FineGrid(width, horizon);
  const band = horizon / SKY.length;
  for (let y = 0; y < horizon; y++) for (let x = 0; x < width; x++) {
    // An ordered dither between neighbouring bands keeps the gradient in pixel art.
    const threshold = ((BAYER[y % 4]?.[x % 4] ?? 0) + 0.5) / 16;
    const light = Math.max(0, 1 - Math.hypot(x - SUN.x, (y - SUN.y) * 1.3) / 190) * 2.4;
    const index = Math.max(0, Math.min(SKY.length - 1, Math.floor(y / band - 0.5 + light + threshold)));
    grid.rect(x, y, SKY[index] ?? SKY[0]);
  }
  const sun = ellipse(SUN.x, SUN.y, SUN.radius, SUN.radius);
  for (let y = SUN.y - SUN.radius; y < horizon; y++) for (let x = SUN.x - SUN.radius; x <= SUN.x + SUN.radius; x++) {
    if (sun.has(x, y)) grid.rect(x, y, y > SUN.y - 12 && (y - SUN.y) % 9 < 2 ? 0xfbd89c : GLOW);
  }
  clouds(grid);
  for (let x = 0; x < width; x++) {
    const far = Math.round(134 + Math.sin(x / 62) * 11 + Math.sin(x / 26 + 2) * 4);
    grid.rect(x, far, FAR_HILL[0], 1, horizon - far); grid.rect(x, far, FAR_HILL[1], 1, 3);
  }
  lighthouse(grid);
  for (let x = 0; x < width; x++) {
    // Woods on the near hill: every crown a small bump.
    const crown = Math.sqrt(Math.max(0, 1 - ((x % 14 - 7) / 7) ** 2)) * (5 + positionHash(Math.floor(x / 14), 9) % 5);
    const near = Math.round(156 + Math.sin(x / 94 + 1) * 9 - crown);
    grid.rect(x, near, NEAR_HILL[0], 1, horizon - near); grid.rect(x, near, NEAR_HILL[1], 1, 3);
  }
  paintPixels(brush, grid.rects(), 0, 0);
}
/** Once the file is saved: the lamp is lit and its light reaches the page's edge. */
export function paintLamp(brush: Brush): void {
  const lamp = { x: LIGHTHOUSE.x / FINE_DETAIL, y: (LIGHTHOUSE.y + 14) / FINE_DETAIL };
  brush.fillStyle = LAMP;
  for (let distance = 0; distance < 190; distance++) {
    const half = 2 + distance * 0.12;
    brush.globalAlpha = 0.55 * (1 - distance / 190);
    brush.fillRect(lamp.x - distance, lamp.y - half, 1, half * 2);
    brush.fillRect(lamp.x + distance, lamp.y - half, 1, half * 2);
  }
  brush.globalAlpha = 1;
  brush.fillRect(lamp.x - 3.5, lamp.y - 2.5, 7.5, 5.5);
}
/** The sky and every tile, without the crowns and roofs over the row behind. Painted once. */
export function paintBare(brush: Brush, saved = false): void {
  paintSky(brush);
  if (saved) paintLamp(brush);
  paintGround(brush, TITLE_ROWS, GROUND_TOP);
}
/** The whole world, before anything is unwritten. Painted once. */
export function paintWorld(brush: Brush, saved = false): void {
  paintBare(brush, saved);
  paintTops(brush, TITLE_ROWS, GROUND_TOP);
}
/** The same ground as letters. Painted once. */
export function paintText(context: CanvasRenderingContext2D): void {
  paintNight(context, TITLE_WIDTH, TITLE_HEIGHT);
  paintLetters(context, TITLE_ROWS, GROUND_TOP);
}
export interface TitleLayers { readonly world: HTMLCanvasElement; readonly bare: HTMLCanvasElement; readonly letters: HTMLCanvasElement }
/** One frame: composite whole cells, letters and blank page, then what moves. */
export function paintFrame(context: CanvasRenderingContext2D, { world, bare, letters }: TitleLayers, elapsed: number, reducedMotion: boolean, saved = false): void {
  const copy = (source: HTMLCanvasElement, x: number, y: number, width: number, height: number): void =>
    context.drawImage(source, x * FINE_DETAIL, y * FINE_DETAIL, width * FINE_DETAIL, height * FINE_DETAIL, x, y, width, height);
  copy(world, 0, 0, TITLE_WIDTH, TITLE_HEIGHT);
  const tile = TABLEAU_TILE;
  const stateAt = (line: number, col: number): 0 | 1 | 2 => cellState(line, col, elapsed, reducedMotion);
  const gone = saved ? [] : TITLE_ROWS.flatMap((row, line) => [...row].map((_, col) => ({ line, col, state: stateAt(line, col) }))).filter(cell => cell.state > 0);
  // What stood on a cell also stood over the row behind it: that half goes with it.
  for (const { line, col } of gone) if (line === 0 || stateAt(line - 1, col) === 0) copy(bare, col * tile, (GROUND_LINE + line) * tile - tile / 2, tile, tile / 2);
  for (const { line, col, state } of gone) if (state === 1) copy(letters, col * tile, (GROUND_LINE + line) * tile, tile, tile);
  for (const { line, col, state } of gone) if (state === 2) {
    paintPaper(context, col * tile, (GROUND_LINE + line) * tile, tile, tile, { left: stateAt(line, col - 1) !== 2 });
  }
  context.font = "11px 'JetBrains Mono', monospace";
  TITLE_ROWS.forEach((_, line) => {
    const first = gone.find(cell => cell.line === line && cell.state === 2);
    if (first) { context.fillStyle = TILDE_INK; context.fillText('~', first.col * tile + 5, (GROUND_LINE + line) * tile + 12); }
  });
  // Letters lifting off the edge, each on its own loop.
  for (let index = 0; index < 14 && !reducedMotion && !saved; index++) {
    const seed = positionHash(index, 3);
    const life = (elapsed / 5200 + (seed % 100) / 100) % 1;
    context.globalAlpha = Math.sin(life * Math.PI) * 0.85;
    context.fillStyle = '#2b2836';
    context.fillText('THOS.~jkhl'[seed % 10] ?? '~', Math.floor(330 + (seed >> 4) % 46 + Math.sin(life * 5 + index) * 5),
      Math.floor(92 + (seed >> 9) % 132 - life * 46));
  }
  CHIMNEYS.forEach(({ x, y }, chimney) => {
    for (let puff = 0; puff < 4 && !reducedMotion; puff++) {
      const life = (elapsed / 4800 + puff / 4 + chimney * 0.2) % 1;
      context.globalAlpha = Math.sin(life * Math.PI) * 0.55;
      context.fillStyle = '#f7e9d2';
      const size = 2 + Math.floor(life * 9) / FINE_DETAIL;
      const left = Math.round((x + Math.sin(life * 4 + chimney) * 4 - size / 2) * 2) / 2; const top = Math.round((GROUND_TOP + y - life * 26 - size) * 2) / 2;
      context.fillRect(left + 0.5, top, size - 1, size); context.fillRect(left, top + 0.5, size, size - 1);
    }
  });
  context.globalAlpha = 1;
  const x = TILDE_AT.col * tile; const y = (GROUND_LINE + TILDE_AT.line) * tile;
  context.fillStyle = 'rgb(23 27 36 / 30%)'; context.fillRect(x + 2.5, y + 14, 11, 2);
  // The wind takes the scarf now and then.
  paintFigure(context, personArt('player', reducedMotion ? 0 : Math.floor(elapsed / 640) % 2), x, y);
}
