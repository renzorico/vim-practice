import { box, ellipse, part, type FineGrid, type Ramp } from './grid.js';
import { INK, scatter, T, tear } from './ground.js';
import { bits, BRASS, IRON, ladder, layer, sides, specks, TIMBER, wall, type FloorArt, type ThingArt } from './kit.js';

type Next = (limit: number) => number;
const BARK: Ramp = [0x2f241d, 0x3c2e24, 0x49392c, 0x5b4838];
const FRONT: Ramp = [0x4f3a29, 0x6a4e36, 0x866445, 0xa68259];
const LEAF: Ramp = [0x1f4636, 0x33654a, 0x4d8656, 0x84b368];
const WALK: Ramp = [0x6b4730, 0xa87547, 0xc08c57, 0xe0b27a];
const MIST = [0x9fc9c0, 0x86b5ae, 0x6b9c98, 0x527f7d] as const;
const MOSS = { base: 0x6f8f58, tones: [0x628150, 0x7f9f64, 0x587548], tuft: 0x9dbb72 } as const;
const GLADE = { base: 0x9dbb6a, tones: [0x91af60, 0xacc979, 0x86a457], tuft: 0xc4dd8f } as const;
const HEART: Ramp = [0xa87c4c, 0xc49a66, 0xd9b584, 0xeed3a6];

/** Bark from above and in front: long ridges that meet from tile to tile. */
function bark(tones: Ramp, step: number): (grid: FineGrid, from: number, next: Next) => void {
  return (grid, from, next) => {
    grid.rect(0, from, tones[1], T, T - from);
    for (let x = 0; x < T; x += step) for (let y = from; y < T; y++) {
      const bend = Math.round(Math.sin(y / T * Math.PI * 2 + x) * 1.5);
      grid.rect(x + 2 + bend, y, tones[0], 2); grid.rect(x + 4 + bend, y, tones[2], 2);
    }
    for (let knot = 0; knot < 3; knot++) grid.rect(next(28), from + next(T - from - 3), knot % 2 ? tones[2] : tones[3], 1, 3);
  };
}
const trunk = wall({ rim: 0x8fb164, top: (grid, next) => bark(BARK, 8)(grid, 0, next), face: bark(FRONT, 8) });
/** Between the trunks there is only mist, with crowns far below. */
function air(grid: FineGrid, seed: number): void {
  for (const [index, y] of [0, 7, 15, 23].entries()) grid.rect(0, y, MIST[index] ?? MIST[0], T, 9);
  for (let x = 0; x < T; x++) {
    const far = 20 + Math.round(Math.sin((x + 3) / T * Math.PI * 4) * 2); const close = 26 + Math.round(Math.sin(x / T * Math.PI * 4) * 2);
    grid.rect(x, far, 0x4b8074, 1, T - far); grid.rect(x, close, 0x37675b, 1, T - close);
  }
  const next = scatter(seed + 11);
  grid.rect(next(20), 3 + next(6), 0xb9dad2, 8 + next(6)); grid.rect(next(18), 11 + next(5), 0xa9cec7, 6 + next(8));
}
/** A plank walk along the trunk: a rope to hold behind it, moss under its edge. */
function walk(grid: FineGrid, seed: number, next: Next, ends: { readonly left: boolean; readonly right: boolean }): void {
  air(grid, seed);
  grid.rect(0, 5, 0xd9b77e, T, 2); grid.rect(0, 7, 0x8a6840, T);
  for (const x of [7, 23]) { grid.rect(x, 3, INK, 4, 11); grid.rect(x + 1, 4, WALK[1], 2, 10); grid.rect(x + 1, 4, WALK[3], 1, 10); }
  grid.rect(0, 12, INK, T, 18);
  for (let board = 0; board < 4; board++) {
    const x = board * 8;
    grid.rect(x, 13, WALK[board % 2 ? 2 : 1], 7, 12); grid.rect(x, 13, WALK[3], 7); grid.rect(x + 1 + next(4), 16 + next(5), WALK[0], 1, 4); grid.rect(x + 3, 14, WALK[0]); grid.rect(x + 3, 23, WALK[0]);
  }
  grid.rect(0, 26, WALK[0], T, 3);
  for (let x = 0; x < T; x++) if (tear(x + seed) > 1) grid.rect(x, 28, LEAF[tear(x) > 2 ? 2 : 1], 1, tear(x));
  if (ends.left) grid.rect(0, 12, INK, 1, 18);
  if (ends.right) grid.rect(T - 1, 12, INK, 1, 18);
}
const isDrop = (sprite: string): boolean => sprite === 'air' || sprite === 'thorns';
const walkway = (over?: (grid: FineGrid, seed: number) => void): FloorArt => ({ shaded: false, joins: cell => [isDrop(cell.near(0, -1)), isDrop(cell.near(0, 1))], draw: (grid, cell, next) => {
  walk(grid, cell.seed, next, { left: isDrop(cell.near(0, -1)), right: isDrop(cell.near(0, 1)) }); over?.(grid, cell.seed);
} });
function leaves(grid: FineGrid): void { grid.figure([[8, 17, 7, 5], [23, 16, 7, 5.4], [16, 19, 8, 5]].map(([x = 0, y = 0, rx = 1, ry = 1]) => layer(ellipse(x, y, rx, ry), LEAF)), 0x16302a); grid.rect(12, 13, 0xf2a7a0, 3, 3); grid.rect(13, 14, 0xfff0d0); }
function knot(grid: FineGrid): void { grid.figure([layer(ellipse(15.5, 19, 8, 5), FRONT)], INK); grid.figure([layer(ellipse(15.5, 19, 4.4, 2.6), [0x120d0b, 0x1b1411, 0x241a15, 0x33251c])], INK); }
const thorns: FloorArt = { shaded: false, draw: (grid, { seed }, next) => {
  air(grid, seed);
  for (const phase of [0, 2.1, 4.2]) for (let x = 0; x < T; x++) {
    const y = 16 + Math.round(Math.sin(x / T * Math.PI * 2 + phase) * 10);
    grid.rect(x, y - 1, INK, 1, 4); grid.rect(x, y, 0x8c3b3a); grid.rect(x, y + 1, 0x5e2628);
    if (x % 6 === Math.round(phase)) { grid.rect(x, y - 4, 0xe08a76, 1, 4); grid.rect(x + 1, y - 2, INK, 1, 2); }
  }
  grid.rect(next(26), 4 + next(20), 0xd05a4e, 2, 2);
} };
export function lawn(grid: FineGrid, look: { readonly base: number; readonly tones: readonly number[]; readonly tuft: number }, next: Next): void {
  grid.rect(0, 0, look.base, T, T); specks(grid, look.tones, 24, 2, next);
  for (let tuft = 0; tuft < 3; tuft++) { const x = 2 + next(27); const y = 4 + next(23); grid.rect(x, y, look.tones[2] ?? look.base, 1, 3); grid.rect(x + 2, y + 1, look.tones[2] ?? look.base, 1, 2); grid.rect(x + 1, y - 1, look.tuft, 1, 3); }
}
const bramble = wall({ rim: 0x5f8f57, top: (grid, next) => {
  grid.rect(0, 0, 0x18312a, T, T);
  for (let clump = 0; clump < 30; clump++) { const x = next(29); const y = next(29); grid.rect(x, y, [0x24483a, 0x2f5a45, 0x1f3d32][clump % 3] ?? 0, 4, 3); if (clump % 3 === 1) grid.rect(x, y, 0x47784f, 2); }
  // Two short canes, never a line from tile to tile.
  for (let cane = 0; cane < 2; cane++) { const left = next(16); const top = 4 + next(18); for (let step = 0; step < 14; step++) { const y = top + Math.round(Math.sin(step / 14 * Math.PI) * -5); grid.rect(left + step, y, 0x6e2f33, 1, 2); if (step % 5 === 2) grid.rect(left + step, y - 2, 0xb8665a, 1, 2); } }
}, face: (grid, from, next) => {
  grid.rect(0, from, 0x14271f, T, T - from);
  for (let clump = 0; clump < 22; clump++) { const x = next(29); const y = from + next(T - from - 3); grid.rect(x, y, y < from + 8 ? 0x3d6f49 : 0x274d3b, 4, 3); if (y < from + 8) grid.rect(x, y, 0x6fa257, 2); }
  for (const x of [5, 14, 25]) { grid.rect(x, from + 6, 0x8c3b3a, 1, 9); grid.rect(x + 1, from + 9, 0xd98072, 2); }
} });
function ferns(grid: FineGrid): void {
  for (const [root, lean] of [[16, 0], [14, -1], [18, 1]] as const) for (let step = 0; step < 17; step++) {
    const x = root + Math.round(lean * step * 0.62); const y = 27 - Math.round(step * (lean ? 0.8 : 1.2));
    grid.rect(x, y, LEAF[1]); const reach = Math.max(0, 5 - Math.floor(step / 3));
    if (step % 2) { grid.rect(x - reach, y, LEAF[2], reach); grid.rect(x + 1, y, LEAF[3], reach); }
  }
}
const heartwood: FloorArt = { draw: (grid, _, next) => {
  grid.rect(0, 0, HEART[2], T, T);
  for (let ring = 0; ring < 4; ring++) for (let x = 0; x < T; x++) { const y = ring * 8 + 3 + Math.round(Math.sin(x / T * Math.PI * 2) * 2); grid.rect(x, y, HEART[1]); grid.rect(x, y + 1, HEART[3]); }
  specks(grid, [HEART[1], HEART[3]], 6, 3, next);
} };
const bracket = (open: boolean): FloorArt => ({ draw: (grid, cell, next) => {
  heartwood.draw(grid, cell, next);
  // A leaf of a great gate, carved as the bracket it is.
  const curve = (y: number): number => Math.round(9 * (1 - Math.sqrt(Math.max(0, 1 - ((y - 15.5) / 13) ** 2))));
  for (let y = 3; y < 29; y++) for (let across = 0; across < 6; across++) {
    const x = 9 + curve(y) + across; const color = across === 0 || across === 5 ? INK : across === 1 ? BRASS[3] : across === 4 ? BRASS[0] : BRASS[2];
    grid.rect(open ? x : T - 1 - x, y, color);
  }
  for (const y of [3, 28]) grid.rect(open ? 18 : 8, y, INK, 6);
} });
const hollow: FloorArt = { shaded: false, joins: cell => [cell.near(-1, 0) !== 'hollow', cell.near(1, 0) !== 'hollow'], draw: (grid, cell, next) => {
  grid.rect(0, 0, 0x141c24, T, T);
  for (let line = 0; line < 4; line++) grid.rect(4 + next(24), next(20), 0x22303a, 1, 6 + next(8));
  for (const [x, wide] of [[0, 3], [T - 3, 3]] as const) { grid.rect(x, 0, FRONT[1], wide, T); grid.rect(x ? x : 2, 0, INK, 1, T); }
  if (cell.near(-1, 0) !== 'hollow') { grid.rect(0, 0, FRONT[1], T, 5); grid.rect(0, 5, FRONT[0], T, 3); for (let x = 3; x < T - 3; x++) grid.rect(x, 8, FRONT[0], 1, tear(x)); }
  if (cell.near(1, 0) !== 'hollow') { grid.rect(0, T - 2, HEART[3], T, 2); grid.rect(0, T - 3, INK, T); }
} };
const isMoss = (sprite: string): boolean => sprite === 'moss' || sprite === 'fern' || sprite === '';
export const WORDWOOD_FLOORS: Readonly<Record<string, FloorArt>> = {
  trunk, branch: walkway(), platform: walkway(grid => { for (const y of [15, 21]) { grid.rect(3, y, BRASS[1], 26, 2); grid.rect(3, y, BRASS[3], 26); } }), leaves: walkway(leaves), knot: walkway(knot),
  air: { shaded: false, draw: (grid, { seed }) => air(grid, seed) }, thorns,
  'wood-ladder': ladder((grid, next) => bark(BARK, 8)(grid, 0, next)),
  moss: { draw: (grid, _, next) => lawn(grid, MOSS, next) }, 'fern-fronds': { draw: (grid, _, next) => { lawn(grid, MOSS, next); ferns(grid); } },
  bramble, clearing: { draw: (grid, _, next) => {
    lawn(grid, GLADE, next);
    // A ring of flat stones marks the one place of an empty row there is to stand on.
    grid.figure([layer(ellipse(15.5, 18, 11, 8), [0x9a9d8c, 0xb6b9a6, 0xd0d2c0, 0xeceddc])], 0x5c7047); grid.rect(9, 16, 0xa9ac99, 13); grid.rect(15, 12, 0xa9ac99, 1, 13);
    for (const [x, y] of [[4, 6], [27, 8], [25, 28]] as const) { grid.rect(x, y, 0xfff6de, 3, 3); grid.rect(x + 1, y + 1, 0xfabd2f); }
  } },
  'glade-bare': { draw: (grid, _, next) => { lawn(grid, GLADE, next); grid.shade(0, 0, 0.66, T, T); } },
  road: { joins: cell => bits(sides(cell, isMoss)), draw: (grid, _, next) => { grid.rect(0, 0, 0xb08a5c, T, T); specks(grid, [0x9c784d, 0xc49d6b], 16, 3, next); } },
  heartwood, hollow, 'gate-open': bracket(true), 'gate-close': bracket(false),
};
function hanging(grid: FineGrid, bright: boolean): void {
  grid.figure([layer(box(21, 5, 23, 44), TIMBER), layer(ellipse(22, 44, 5, 2.4), TIMBER), layer(box(9, 4, 24, 6), TIMBER), layer(box(10, 7, 11, 11), IRON), layer(box(5, 11, 16, 24), BRASS)], INK);
  grid.rect(7, 13, bright ? 0xffd257 : 0x2f3950, 8, 9);
  if (bright) grid.rect(9, 15, 0xfffbe6, 4, 5); else grid.rect(8, 14, 0x4a587a, 2, 5);
  grid.rect(21, 14, LEAF[2], 4, 2); grid.rect(20, 30, LEAF[1], 4, 2); grid.rect(22, 28, LEAF[3], 3, 2);
}
export const WORDWOOD_THINGS: Readonly<Record<string, ThingArt>> = {
  'lamp-out': { draw: grid => hanging(grid, false) }, 'glade-lamp-lit': { draw: grid => hanging(grid, true) },
  knothole: { draw: grid => {
    grid.figure([layer(ellipse(15.5, 32, 11, 11), FRONT)], INK); grid.figure([layer(ellipse(15.5, 33, 7, 7), MIST.slice(0).reverse() as unknown as Ramp)], INK);
    grid.rect(11, 37, 0x37675b, 9, 2); grid.rect(12, 28, 0xe2f3ee, 5, 2);
  } },
  lift: { draw: grid => {
    grid.figure([layer(box(15, 0, 16, 20), [0x8a6840, 0xb08a5c, 0xd9b77e, 0xf0d9a8]), layer(part(box(3, 18, 28, 45), (x, y) => y < 22 || y > 40 || x < 6 || x > 25 || (x > 14 && x < 17)), TIMBER)], INK);
    for (const y of [28, 34]) grid.rect(6, y, TIMBER[2], 20, 2);
    grid.rect(4, 41, 0xe0b27a, 24);
  } },
  rope: { draw: grid => {
    const hemp: Ramp = [0x8a6840, 0xb08a5c, 0xd9b77e, 0xf0d9a8];
    grid.figure([layer(box(4, 10, 6, 45), TIMBER), layer(box(25, 10, 27, 45), TIMBER), layer(box(3, 8, 28, 11), TIMBER), layer(ellipse(15.5, 13, 5, 5), IRON), layer(box(12, 16, 13, 40), hemp), layer(box(18, 16, 19, 34), hemp), layer(ellipse(12.5, 41, 3, 3.4), hemp)], INK);
    grid.rect(14, 12, BRASS[2], 3, 3); for (let y = 18; y < 38; y += 4) { grid.rect(12, y, hemp[0], 2); if (y < 34) grid.rect(18, y, hemp[0], 2); }
  } },
  stump: { draw: grid => {
    grid.figure([layer(box(5, 28, 26, 43, -0.08), FRONT), layer(ellipse(15.5, 28, 11.5, 5.6), HEART)], INK);
    for (const [rx, ry] of [[8, 3.6], [4.4, 2]] as const) for (let y = 22; y < 35; y++) for (let x = 4; x < 28; x++) { const reach = ((x - 15.5) / rx) ** 2 + ((y - 28) / ry) ** 2; if (reach < 1 && reach > 0.66) grid.rect(x, y, HEART[0]); }
    grid.rect(9, 36, FRONT[0], 1, 7); grid.rect(18, 37, FRONT[0], 1, 6); grid.rect(3, 41, LEAF[2], 5, 3); grid.rect(4, 40, LEAF[3], 3);
  } },
  'gate-glint': { draw: grid => { for (let y = 16; y < 48; y++) for (let x = 0; x < T; x++) { const reach = Math.hypot(x - 15.5, y - 31.5); if (reach > 12.6 && reach < 15) grid.rect(x, y, reach > 14 ? BRASS[2] : 0xffe9a8); } } },
};
