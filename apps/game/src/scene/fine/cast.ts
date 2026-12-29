import { box, ellipse, part, type FineGrid, type Layer, type Ramp, type Shape } from './grid.js';

/** Everybody, laid out once on a 34 by 40 figure: drawn small on the field and large when they speak. */
export type Breath = 0 | 1;
/** Draws in the figure's own coordinates, at whatever size the figure is drawn. */
export type Pen = (x: number, y: number, color: number, width?: number, height?: number) => void;
export interface Person {
  /** Back to front. `breath` is one pixel, from the shoulders up. */
  readonly layers: (breath: Breath) => readonly Layer[];
  readonly detail?: (pen: Pen, breath: Breath) => void;
  /** Row of the eyes and of the mouth, and whether the eyes are nearly shut. */
  readonly eyes: number;
  readonly mouth: number;
  readonly sleepy?: boolean;
  readonly glasses?: boolean;
  readonly brow: number;
}
export const INK = 0x1b1520;
export const WHITE = 0xffffff;
export const MOUTH = 0x8c4a35;
export const BLUSH = 0xe58a6b;
export const PAPER = 0xf6efd4;
export const SKIN = [0xb8734f, 0xdc9a6c, 0xf0b98a, 0xf9d0a4] as const;
export const HAIR = [0x3a2219, 0x55331f, 0x74482a, 0x96633a] as const;
export const DARK_HAIR = [0x2b1d1a, 0x402a22, 0x5a3b2c, 0x76503a] as const;
export const WHITE_HAIR = [0xa39d8c, 0xcfc8b2, 0xf0e9d2, 0xfffaea] as const;
export const GOLD = [0xb5721c, 0xe09a24, 0xfabd2f, 0xffdf7a] as const;
export const GREEN = [0x20433c, 0x2f6152, 0x418068, 0x62a383] as const;
export const RED = [0x6e2a2a, 0x96392f, 0xbd5140, 0xdc7759] as const;
export const BLUE = [0x23445a, 0x315f7a, 0x43809c, 0x68a5bb] as const;
export const PAPER_RAMP = [0xb7a57e, 0xd9c9a2, 0xf0e4c6, 0xfffaea] as const;
export const LEATHER = [0x2c1c17, 0x452c20, 0x5e3d2a, 0x7a5238] as const;
export const WOOD = [0x4a3021, 0x6b4730, 0x8e6242, 0xb08256] as const;

export const SAGE = [0x35493c, 0x4d6652, 0x6b866b, 0x8fa98a] as const;
export const LINEN = [0x7d8a5a, 0x9fae72, 0xc0cd8f, 0xdce5b2] as const;
export const RED_HAIR = [0x5e2418, 0x8a3a22, 0xb4542e, 0xd67a45] as const;
export const RUST = [0x4f2a22, 0x733c2d, 0x97523a, 0xb8714f] as const;
export const STEEL = [0x59637a, 0x78828f, 0xa2acb3, 0xd3d8d6] as const;
export const CLOAK = [0x2b2d36, 0x444754, 0x646877, 0x858a99] as const;
export const HOLLOW = 0x10121e;


const PINE: Ramp = [0x183329, 0x25493a, 0x35644f, 0x4f866a];
const HELMET: Ramp = [0xa86a14, 0xd8961f, 0xfabd2f, 0xffe48c];
const NIGHT: Ramp = [0x1a1c2c, 0x272b40, 0x383e59, 0x565e80];
const PLUM: Ramp = [0x401a2a, 0x5f2638, 0x81384a, 0xa65765];
const SEA: Ramp = [0x2a5f66, 0x3f8086, 0x5fa3a5, 0x92c9c6];
const HOOD: Ramp = [0x1f3f58, 0x2d5a78, 0x427a9b, 0x6fa4c0];
const LIGHT: Ramp = [0x7ea8d8, 0xb4d8f4, 0xe2f4ff, 0xffffff];
const PALE_SKIN: Ramp = [0xa9846c, 0xcfac90, 0xe8ccb0, 0xf7e2cb];
const BROWN_SKIN: Ramp = [0x6b412c, 0x8e5a3d, 0xb0764f, 0xcb9468];

const L = (shape: Shape, ramp: Ramp): Layer => ({ shape, ramp });
const boots: readonly Layer[] = [L(box(10, 34, 14, 38), LEATHER), L(box(18, 34, 22, 38), LEATHER)];
const hand = (x: number, y: number, skin: Ramp = SKIN): Layer => L(ellipse(x, y, 1.9, 1.7), skin);
/** A coat with both arms hanging, or a robe down to the floor. */
const coat = (ramp: Ramp, skin: Ramp = SKIN): readonly Layer[] => [...boots, L(box(7, 22, 25, 36, 0.2), ramp), L(ellipse(8, 28, 2.6, 4), ramp), L(ellipse(24.5, 28, 2.6, 3.6), ramp), hand(8, 32.6, skin), hand(26, 31, skin)];
const robe = (ramp: Ramp, skin: Ramp = SKIN): readonly Layer[] => [L(box(6, 22, 26, 38, 0.2), ramp), L(ellipse(7.5, 28.5, 2.8, 4.4), ramp), L(ellipse(24.5, 28, 2.8, 4), ramp), hand(8, 33, skin), hand(26, 31.4, skin)];
/** Hair all around, and the face let into it below a fringe that falls to one side. */
const head = (hair: Ramp, breath: Breath, skin: Ramp = SKIN, parting = 14): readonly Layer[] => [L(ellipse(16, 13.5 + breath, 10.3, 9.4), hair),
  L(part(ellipse(16, 16 + breath, 8, 7), (x, y) => y >= 10.6 + breath + Math.abs(x - parting) * 0.28), skin)];
const beard = (hair: Ramp, breath: Breath, long: number): Layer => L(part(ellipse(16, 20 + breath, 7.8, long), (x, y) => y > 18.4 + breath && (y > 20.4 + breath || Math.abs(x - 16) > 3.4)), hair);
/** A hard hat, cap or bonnet: the top of the head, and a brim. */
const hat = (ramp: Ramp, breath: Breath, brim: number, top = 9.4): readonly Layer[] => [L(part(ellipse(16, 11 + breath, 10.6, top), (_, y) => y < 10.4 + breath), ramp), L(box(16 - brim, 9.6 + breath, 16 + brim, 11.6 + breath), ramp)];
const book = (ramp: Ramp): readonly Layer[] => [L(box(22, 26, 31, 34), ramp), L(box(24, 27, 31, 33), PAPER_RAMP)];
const buttons = (pen: Pen, color: number): void => { for (const y of [25.5, 28.5, 31.5]) pen(15.5, y, color); };

export const CAST: Readonly<Record<string, Person>> = {
  /** Old and slow: a long robe, a longer beard, and a stick to lean on. */
  elder: { eyes: 14, mouth: 21, brow: 0xcfc8b2, layers: breath => [
    L(box(30, 14, 31, 38), WOOD), L(part(ellipse(28.5, 14, 3.5, 3.5), (x, y) => y < 15 && ((x - 28.5) / 1.6) ** 2 + ((y - 14) / 1.6) ** 2 > 1), WOOD),
    L(box(6, 22, 26, 38, 0.2), SAGE), L(ellipse(7, 29, 2.6, 4.5), SAGE), L(ellipse(27, 27, 3.4, 2.6), SAGE), hand(7, 33.5), hand(30.5, 26.5),
    L(ellipse(16, 13 + breath, 10, 9), WHITE_HAIR), L(ellipse(16, 14 + breath, 7.6, 7), SKIN),
    L(part(ellipse(16, 21 + breath, 8, 10), (x, y) => y > 18 + breath && (y > 20 + breath || Math.abs(x - 16) > 3)), WHITE_HAIR)],
    detail: (pen, breath) => { pen(15, 25 + breath, WHITE_HAIR[0], 1, 4); pen(18, 24 + breath, WHITE_HAIR[1], 1, 3); } },
  /** At the well since dawn: red hair in a tail, sleeves up, a bucket on her arm. */
  mira: { eyes: 15, mouth: 21, brow: 0x8a3a22, layers: breath => [
    L(ellipse(5.5, 17 + breath, 3, 7), RED_HAIR), ...boots, L(box(7, 23, 25, 36, 0.24), BLUE), L(ellipse(8, 28, 2.4, 3.6), PAPER_RAMP), L(ellipse(25, 28, 2.6, 3.4), PAPER_RAMP), hand(8, 32.5), hand(27.5, 29.5),
    L(box(24, 31, 34, 38, -0.12), WOOD), L(ellipse(16, 13 + breath, 10.6, 9.6), RED_HAIR), L(part(ellipse(16, 16 + breath, 8, 7), (x, y) => y >= 11 + breath + Math.abs(x - 20) * 0.3), SKIN)],
    detail: pen => { pen(12, 27, PAPER_RAMP[2], 8, 9); pen(12, 35, PAPER_RAMP[0], 8); pen(24, 33, STEEL[1], 11); pen(25, 31, 0x5b96ae, 8); } },
  /** Knits a scarf every winter. This one is nearly done. */
  pell: { eyes: 15, mouth: 20, brow: 0xcfc8b2, sleepy: true, glasses: true, layers: breath => [
    L(ellipse(16, 4 + breath, 5, 4), WHITE_HAIR), ...boots, L(box(6, 22, 26, 37, 0.2), LINEN), L(ellipse(8, 28, 3, 3.6), LINEN), L(ellipse(24, 28, 3, 3.6), LINEN),
    L(box(18, 28, 23, 38), GOLD), L(ellipse(16, 28.5, 7, 2.4), GOLD), hand(11, 29.5), hand(21, 29.5),
    L(ellipse(16, 13 + breath, 10, 8.6), WHITE_HAIR), L(part(ellipse(16, 15.5 + breath, 8, 7.4), (x, y) => y >= 10 + breath + Math.abs(x - 16) * 0.35), SKIN)],
    detail: pen => { for (let row = 30; row < 38; row += 3) pen(18, row, GOLD[0], 5); for (let step = 0; step < 7; step++) { pen(9 + step, 29 - step, STEEL[3]); pen(23 - step, 29 - step, STEEL[3]); } } },
  /** The guard, at the end of a long shift: cap down, eyes half shut, a spear to lean on. */
  bram: { eyes: 16, mouth: 21, brow: 0x402a22, sleepy: true, layers: breath => [
    L(box(3, 9, 4, 38), WOOD), L(part(ellipse(3.5, 5, 3, 6), (_, y) => y < 9), STEEL), ...boots, L(box(7, 22, 26, 35, 0.1), RUST), L(ellipse(6.5, 27, 3, 2.8), RUST), L(ellipse(26, 29, 2.8, 4.4), RUST), hand(4, 26.5), hand(26, 34),
    L(ellipse(16, 14.5 + breath, 10, 8.8), DARK_HAIR), L(ellipse(16, 16 + breath, 8, 6.6), SKIN), L(part(ellipse(16, 20 + breath, 7.6, 4.4), (x, y) => y > 20 + breath || Math.abs(x - 16) > 5), DARK_HAIR), ...hat(STEEL, breath, 12)],
    detail: pen => { pen(9, 30, LEATHER[0], 16, 2); pen(15, 29, GOLD[2], 3, 4); } },
  /** One boot on, and one foot without: Wren lost the other in the blank. */
  wren: { eyes: 15, mouth: 20.6, brow: 0x402a22, layers: breath => [
    L(box(10, 34, 14, 38), LEATHER), L(box(18, 34, 22, 37), SKIN), L(box(8, 24, 24, 35, 0.2), RED), L(ellipse(8, 29, 2.4, 4), RED), hand(8, 33), L(ellipse(25, 27, 3, 2.4), RED),
    L(box(28, 18, 31, 27), LEATHER), L(box(28, 24, 34, 28), LEATHER), hand(28, 26), L(ellipse(16, 13.5 + breath, 10.4, 9.5), DARK_HAIR), L(ellipse(12, 4.5 + breath, 3, 2), DARK_HAIR), L(ellipse(19, 4.5 + breath, 3, 2), DARK_HAIR),
    L(part(ellipse(16, 16.5 + breath, 8, 7), (_, y) => y >= 11 + breath), SKIN)], detail: pen => pen(16, 26, RED[0], 1, 9) },
  /** A fisher with a landing net over the shoulder. */
  gull: { eyes: 14.4, mouth: 20.6, brow: 0xcfc8b2, layers: breath => [
    ...boots, L(box(28, 12, 29, 36), WOOD), L(part(ellipse(28.5, 8, 5, 5.5), (x, y) => ((x - 28.5) / 3.6) ** 2 + ((y - 8) / 4.1) ** 2 > 1), WOOD),
    L(box(7, 23, 25, 35, 0.16), BLUE), L(ellipse(8, 29, 2.4, 4), BLUE), L(ellipse(26, 28, 3, 2.6), BLUE), hand(8, 33), hand(28.5, 28),
    L(ellipse(16, 15 + breath, 10, 8.5), WHITE_HAIR), L(ellipse(16, 16 + breath, 7.6, 6), SKIN), L(part(ellipse(16, 21.5 + breath, 7.6, 5), (x, y) => y > 20 + breath && (y > 21.4 + breath || Math.abs(x - 16) > 3)), WHITE_HAIR),
    L(box(9, 4 + breath, 23, 9 + breath, -0.2), WHITE_HAIR), L(box(6, 9 + breath, 26, 11 + breath), BLUE)],
    detail: pen => { for (let mesh = 0; mesh < 3; mesh++) { pen(26, 5 + mesh * 2, PAPER, 5); pen(26 + mesh * 2, 5, PAPER, 1, 5); } pen(16, 27, BLUE[0], 1, 8); } },
  /** Keeper of a lamp that has gone out: a wide pale hat, a moustache, a hand lantern still lit. */
  lamplighter: { eyes: 15, mouth: 21.4, brow: 0xcfc8b2, layers: breath => [
    ...robe(STEEL), L(box(26, 32, 33, 39), GOLD), L(part(ellipse(29.5, 31, 3, 3), (x, y) => Math.hypot(x - 29.5, y - 31) > 1.8), WOOD), ...head(WHITE_HAIR, breath),
    L(part(ellipse(16, 20 + breath, 6, 2.2), (x, y) => y < 20.6 + breath + Math.abs(x - 16) * 0.2), WHITE_HAIR), ...hat(PAPER_RAMP, breath, 13, 11)],
    detail: (pen, breath) => { pen(28, 34, 0xfffbe6, 3, 4); pen(6, 9 + breath, STEEL[1], 20); buttons(pen, STEEL[0]); } },
  /** The foreman: hard hat, broad shoulders, a pick that has nothing to do. */
  ash: { eyes: 15, mouth: 21, brow: 0x55331f, layers: breath => [
    L(box(28, 16, 29, 38), WOOD), L(part(ellipse(28.5, 19, 6.4, 5), (_, y) => y < 17), STEEL), ...boots, L(box(5, 22, 27, 36, 0.14), RUST), L(ellipse(6.5, 28, 3.2, 4.6), RUST), L(ellipse(26, 28, 3.2, 3.6), RUST), hand(7, 33, BROWN_SKIN), hand(28.5, 29, BROWN_SKIN),
    ...head(DARK_HAIR, breath, BROWN_SKIN), beard(DARK_HAIR, breath, 4), ...hat(HELMET, breath, 12.5)],
    detail: (pen, breath) => { pen(15, 2 + breath, HELMET[1], 2, 8); pen(9, 31, LEATHER[0], 15, 2); pen(15, 30.6, GOLD[2], 3, 3); } },
  /** The youngest of the crew, with a hat a size too big. */
  kit: { eyes: 16, mouth: 21, brow: 0x8a3a22, layers: breath => [
    L(box(27, 17, 28, 36), WOOD), L(ellipse(27.5, 15, 3, 4), STEEL), ...coat(SAGE), hand(27.5, 29), ...head(RED_HAIR, breath), ...hat(HELMET, breath, 13.4, 9)],
    detail: (pen, breath) => { pen(15, 3 + breath, HELMET[1], 2, 7); pen(11, 25, PAPER_RAMP[1], 1, 8); pen(20, 25, PAPER_RAMP[1], 1, 8); } },
  /** Builds walls faster than anybody asked for. */
  mason: { eyes: 15, mouth: 20.6, brow: 0x402a22, layers: breath => [
    ...coat(LEATHER), L(box(10, 25, 22, 37, 0.06), PAPER_RAMP), L(box(25, 25, 26, 31), WOOD), L(part(ellipse(25.5, 22, 3.6, 4.4), (x, y) => y < 25 && Math.abs(x - 25.5) < (y - 16) * 0.5), STEEL), hand(26, 30),
    ...head(DARK_HAIR, breath), beard(DARK_HAIR, breath, 5), ...hat(WOOD, breath, 11, 7.6)],
    detail: pen => { pen(12, 30, PAPER_RAMP[0], 7, 4); pen(12, 30, PAPER_RAMP[3], 7); } },
  /** Built every bridge in the Wordwood, and saw each one cut. */
  fern: { eyes: 15, mouth: 20.6, brow: 0x55331f, layers: breath => [
    L(ellipse(8, 20 + breath, 3.4, 9), HAIR), L(ellipse(24, 20 + breath, 3.4, 9), HAIR), ...coat(LINEN, BROWN_SKIN), L(ellipse(28, 26, 2, 5), GREEN), ...head(HAIR, breath, BROWN_SKIN, 19)],
    detail: (pen, breath) => { pen(6.4, 9 + breath, GOLD[2], 19, 1.6); pen(6.4, 9 + breath, GOLD[3], 19, 0.6); pen(9, 30, LEATHER[1], 15, 2); pen(28, 22, 0x84b368, 1, 9); } },
  /** Counts everything that comes down, under a hood of leaves. */
  pilcrow: { eyes: 15.4, mouth: 21, brow: 0x33654a, layers: breath => [
    L(box(29, 12, 30, 38), WOOD), L(part(ellipse(27, 12, 3.6, 4), (x, y) => y < 13 && Math.hypot(x - 27, y - 12) > 1.9), WOOD), ...robe(PINE), hand(29.5, 28),
    L(ellipse(8.5, 3.5 + breath, 2.4, 4.6), SAGE), L(ellipse(23.5, 3.5 + breath, 2.4, 4.6), SAGE), L(ellipse(16, 13.5 + breath, 11, 10.6), SAGE), L(ellipse(16, 16 + breath, 7.6, 6.6), SKIN)],
    detail: (pen, breath) => { for (const [x, y] of [[7, 9], [12, 5], [18, 4], [23, 9]] as const) { pen(x, y + breath, 0x8fa98a, 3); pen(x + 1, y + 1 + breath, 0x35493c, 2); } } },
  /** Opens, and nobody shuts: arms wide, half a bracket on the chest. */
  ope: { eyes: 15, mouth: 20.6, brow: 0xcfc8b2, layers: breath => [
    L(box(7, 22, 25, 38, 0.2), SEA), L(ellipse(4.5, 26, 5, 2.4), SEA), L(ellipse(27.5, 26, 5, 2.4), SEA), hand(0.8, 25.4), hand(31.4, 25.4), ...head(WHITE_HAIR, breath, PALE_SKIN, 12), L(ellipse(16, 4 + breath, 4, 2.6), WHITE_HAIR)],
    detail: pen => { pen(16, 26, GOLD[2], 3, 1.5); pen(14.5, 27, GOLD[2], 1.8, 2); pen(13.5, 28.6, GOLD[2], 1.8, 4); pen(14.5, 32, GOLD[2], 1.8, 2); pen(16, 33.6, GOLD[2], 3, 1.5); } },
  /** Shuts, and nothing opens: arms folded, the other half of the bracket. */
  shut: { eyes: 15, mouth: 20.6, brow: 0xa39d8c, layers: breath => [
    L(box(6, 22, 26, 38, 0.18), NIGHT), L(ellipse(8, 27, 3, 3.6), NIGHT), L(ellipse(24, 27, 3, 3.6), NIGHT), hand(9, 31), hand(23, 31),
    ...head(WHITE_HAIR, breath, PALE_SKIN, 20), beard(WHITE_HAIR, breath, 5.4), L(box(6, 5 + breath, 26, 9 + breath, 0.3), NIGHT)],
    detail: (pen, breath) => { pen(6, 9 + breath, GOLD[2], 20); pen(13, 26, GOLD[2], 3, 1.5); pen(15.6, 27, GOLD[2], 1.8, 2); pen(16.8, 28.6, GOLD[2], 1.8, 4); pen(15.6, 32, GOLD[2], 1.8, 2); pen(13, 33.6, GOLD[2], 3, 1.5); } },
  /** The jetty's only hand, and the ferry has just been. */
  bitt: { eyes: 15.4, mouth: 21, brow: 0x55331f, layers: breath => [
    ...coat(BLUE, BROWN_SKIN), L(part(ellipse(27, 32, 5, 5), (x, y) => Math.hypot(x - 27, y - 32) > 2.2), [0x8a6840, 0xb8925c, 0xdcb97e, 0xf5dfae]), hand(26, 28.4, BROWN_SKIN), ...head(HAIR, breath, BROWN_SKIN), ...hat(SEA, breath, 10.6, 8.6), L(ellipse(16, 2.6 + breath, 2, 1.8), SEA)],
    detail: pen => { for (const y of [25, 28, 31]) pen(9, y, PAPER_RAMP[2], 14, 1.2); } },
  /** Runs the warehouse from a sheaf of papers. */
  ream: { eyes: 15.4, mouth: 21, brow: 0x8a3a22, layers: breath => [
    L(ellipse(21, 3.6 + breath, 4, 3.6), RED_HAIR), ...coat(STEEL), L(box(24, 23, 33, 33), PAPER_RAMP), hand(25, 31), ...head(RED_HAIR, breath, SKIN, 20)],
    detail: (pen, breath) => { for (const y of [25, 27, 29]) pen(26, y, 0x7a6a50, 5); buttons(pen, GOLD[2]); pen(22, 5 + breath, WOOD[3], 5, 0.8); } },
  /** Weighs what comes in, twice. */
  tare: { eyes: 15.4, mouth: 21, brow: 0x402a22, layers: breath => [
    ...coat(PINE), L(box(28, 20, 29, 31), GOLD), L(box(24, 20, 33, 21), GOLD), L(part(ellipse(25, 25, 2.6, 2), (_, y) => y > 24.6), GOLD), L(part(ellipse(32, 25, 2.6, 2), (_, y) => y > 24.6), GOLD), hand(28.5, 31), ...head(DARK_HAIR, breath),
    L(part(ellipse(17, 8 + breath, 12, 6), (_, y) => y < 10.4 + breath), GREEN)], detail: pen => buttons(pen, GOLD[2]) },
  /** Copies faster than you count, under a green eyeshade. */
  clerk: { eyes: 15.6, mouth: 21, brow: 0x2b1d1a, layers: breath => [
    L(box(6, 22, 26, 38, 0.18), NIGHT), L(ellipse(6.6, 27, 2.8, 3.4), PAPER_RAMP), L(ellipse(25.4, 27, 2.8, 3.4), PAPER_RAMP), L(box(3, 21, 4, 29), WOOD), L(box(28, 21, 29, 29), WOOD), hand(4.4, 28.6, PALE_SKIN), hand(27.6, 28.6, PALE_SKIN),
    ...head(DARK_HAIR, breath, PALE_SKIN, 16), L(part(ellipse(16, 12.4 + breath, 11, 4), (_, y) => y > 9 + breath && y < 13 + breath), GREEN)],
    detail: (pen, breath) => { pen(6, 9 + breath, GREEN[0], 20, 1.2); pen(14.6, 23, PLUM[2], 3, 6); pen(3, 19.6, 0x12131c, 1.4, 2); pen(28, 19.6, 0x12131c, 1.4, 2); } },
  /** Shelves what others drop, and always has a book in hand. */
  quire: { eyes: 15.4, mouth: 21, brow: 0x402a22, layers: breath => [
    ...coat(SAGE, BROWN_SKIN), ...book(RED), hand(24, 32, BROWN_SKIN), L(ellipse(9, 6 + breath, 3, 3), DARK_HAIR), L(ellipse(15, 4 + breath, 3.4, 3), DARK_HAIR), L(ellipse(22, 6 + breath, 3.2, 3), DARK_HAIR), ...head(DARK_HAIR, breath, BROWN_SKIN)],
    detail: pen => { pen(11, 24, PAPER_RAMP[2], 3, 2); pen(18, 24, PAPER_RAMP[2], 3, 2); } },
  /** Reads in the Reading Room, until the contract chained it. */
  folio: { eyes: 15, mouth: 20.6, brow: 0xcfc8b2, glasses: true, layers: breath => [
    L(ellipse(16, 3 + breath, 4.4, 3.4), WHITE_HAIR), ...robe(HOOD), ...book(BLUE), hand(24, 32), ...head(WHITE_HAIR, breath, SKIN, 16)],
    detail: pen => { pen(12, 23.4, PAPER_RAMP[2], 9, 2); pen(12, 25, PAPER_RAMP[0], 9, 0.8); } },
  /** Knows where every row belongs, and that this is not it. */
  index: { eyes: 15, mouth: 20.6, brow: 0xa39d8c, glasses: true, layers: breath => [
    ...robe(PLUM), L(box(24, 25, 33, 32), PAPER_RAMP), hand(25, 31.6), ...head(WHITE_HAIR, breath, BROWN_SKIN, 12)],
    detail: pen => { pen(26, 27, 0x7a2f2c, 5); pen(26, 29, 0x7a6a50, 6); buttons(pen, GOLD[2]); } },
  /** Binds the room with clauses: black robe, white bands, a seal always to hand. */
  notary: { eyes: 15, mouth: 21, brow: 0x1b1d2a, layers: breath => [
    ...robe(PLUM, PALE_SKIN), L(box(26, 23, 28, 30), WOOD), L(ellipse(27, 32, 3.4, 2), RED), hand(27, 27.6, PALE_SKIN), ...head([0x12131c, 0x1f2130, 0x303448, 0x4d536e], breath, PALE_SKIN, 16), L(box(6, 5 + breath, 26, 8 + breath, 0.4), [0x12131c, 0x1f2130, 0x303448, 0x4d536e])],
    detail: pen => { pen(12, 23, 0xffffff, 8, 2); pen(13, 25, 0xffffff, 2.6, 5); pen(16.6, 25, 0xe2e4e8, 2.6, 5); } },
  /** Lives by sound. The light is for the others. */
  echo: { eyes: 15.6, mouth: 20.6, brow: 0x2d5a78, layers: breath => [
    ...robe(HOOD), L(part(box(24, 22, 32, 32), (x, y) => Math.abs(x - 28) + Math.abs(y - 27) * 0.7 < 3.6), LIGHT), hand(27, 31.4, PALE_SKIN), L(part(ellipse(16, 12.6 + breath, 11.4, 12.4), (x, y) => y > 1 + breath + Math.abs(x - 16) * 0.3), HOOD), L(ellipse(16, 16 + breath, 7.4, 6.8), PALE_SKIN)],
    detail: (pen, breath) => { pen(15, 23 + breath, LIGHT[2], 3, 3); } },
  /** Sails the ferry, on the right manifest only. */
  semi: { eyes: 15.4, mouth: 21, brow: 0x8a3a22, layers: breath => [
    ...coat(PINE), L(box(24, 25, 33, 28), PAPER_RAMP), hand(25, 28.4), ...head(RED_HAIR, breath), beard(RED_HAIR, breath, 3.6), ...hat(RED, breath, 10, 8.4), L(box(5, 10 + breath, 18, 12 + breath), RED)],
    detail: (pen, breath) => { pen(7, 8 + breath, PAPER_RAMP[2], 18, 1.6); buttons(pen, GOLD[2]); } },
  /** The harbourmaster, whatever the ledger says. */
  cleat: { eyes: 15.4, mouth: 21, brow: 0x55331f, layers: breath => [
    L(box(5, 22, 27, 36, 0.14), NIGHT), ...boots, L(ellipse(7, 28, 3, 4.4), NIGHT), L(ellipse(25.6, 28, 3, 4.4), NIGHT), hand(7, 33), hand(26, 33), ...head(HAIR, breath), beard(HAIR, breath, 5.4), ...hat(PAPER_RAMP, breath, 10.6, 8.6), L(box(6, 9.6 + breath, 26, 12 + breath), NIGHT)],
    detail: (pen, breath) => { pen(14.6, 5 + breath, GOLD[2], 3, 3); for (const y of [25, 28.4, 31.8]) { pen(12, y, GOLD[2], 1.6, 1.6); pen(19, y, GOLD[2], 1.6, 1.6); } } },
  /** The Scribe, with the hood down at last: ink to the wrists, and not much sleep. Seen once, at the end. */
  author: { eyes: 15.6, mouth: 21, brow: 0x402a22, sleepy: true, layers: breath => [
    L(box(5, 22, 27, 38, 0.24), CLOAK), L(box(11, 22, 21, 36), PAPER_RAMP), L(ellipse(7, 28.5, 3, 4.6), CLOAK), L(ellipse(25.6, 28, 3, 4.2), CLOAK),
    L(part(box(26, 15, 34, 33), (x, y) => Math.abs(x + y * 0.4 - 39) < 2 * Math.min(1, (33 - y) / 7)), WHITE_HAIR), hand(8, 33), hand(26.4, 31.6),
    L(ellipse(10, 6 + breath, 3.4, 2.6), DARK_HAIR), L(ellipse(20, 4.6 + breath, 4, 2.6), DARK_HAIR), ...head(DARK_HAIR, breath, SKIN, 19)],
    detail: pen => { pen(12, 29, 0x282b3b, 3, 2); pen(17, 33, 0x282b3b, 2, 2); pen(6.6, 33.4, 0x282b3b, 2.6); pen(25.4, 32, 0x282b3b, 2.6); } },
};
/** Names the legends and the story use for somebody already drawn. */
const ALIASES: Readonly<Record<string, string>> = { counterfeiter: 'clerk', 'scribe, at last': 'author' };
export function personOf(name: string): Person | undefined {
  const own = ALIASES[name] ?? name;
  return Object.hasOwn(CAST, own) ? CAST[own] : undefined;
}

/** A shape at another size. */
export const scaled = ({ cx, cy, rx, ry, has }: Shape, size: number, left: number, top: number): Shape =>
  ({ cx: cx * size + left, cy: cy * size + top, rx: rx * size, ry: ry * size, has: (x, y) => has((x - left) / size, (y - top) / size) });
export type Mood = 'neutral' | 'worried' | 'glad';
/** Draws somebody at a size: 1 on the field, larger in the box they speak from. */
export function drawPerson(grid: FineGrid, person: Person, size: number, left: number, top: number, breath: Breath, mood: Mood = 'neutral'): void {
  const layers = person.layers(breath);
  grid.figure(size === 1 ? layers : layers.map(({ shape, ramp }) => ({ shape: scaled(shape, size, 0, 0), ramp })), INK, left, top);
  const pen: Pen = (x, y, color, width = 1, height = 1) => {
    const x0 = Math.round(x * size); const y0 = Math.round(y * size);
    grid.rect(left + x0, top + y0, color, Math.max(1, Math.round((x + width) * size) - x0), Math.max(1, Math.round((y + height) * size) - y0));
  };
  person.detail?.(pen, breath);
  const eyes = Math.floor(person.eyes) + breath; const mouth = person.mouth + breath;
  if (size === 1) {
    for (const x of [12, 19]) {
      if (person.sleepy) { grid.rect(left + x - 1, top + eyes - 1, SKIN[0], 4); grid.rect(left + x, top + eyes, INK, 2, 2); }
      else { grid.rect(left + x, top + eyes, INK, 2, 3); grid.rect(left + x, top + eyes, WHITE); }
    }
    grid.rect(left + 15, top + Math.floor(mouth), MOUTH, 3);
  } else speak(pen, person, eyes, mouth, mood);
  if (person.glasses) for (const x of [10, 17.4]) {
    const line = size === 1 ? 1 : 0.7;
    pen(x, eyes - 1.8, STEEL[0], 5, line); pen(x, eyes + 3, STEEL[0], 5, line); pen(x, eyes - 1.8, STEEL[0], line, 5); pen(x + 5 - line, eyes - 1.8, STEEL[0], line, 5); if (x < 12) pen(x + 5, eyes, STEEL[0], 2.6, line);
  }
}
/** Up close a face has brows, eyes that look at you, and a mouth for its mood. */
function speak(pen: Pen, person: Person, eyes: number, mouth: number, mood: Mood): void {
  const shut = person.sleepy === true;
  for (const [index, x] of [11.4, 18.4].entries()) {
    pen(x, eyes - 0.6, INK, 2.6, 0.7);
    if (shut) { pen(x, eyes + 0.6, 0xfffaf0, 2.6, 1.4); pen(x + 0.7, eyes + 0.6, INK, 1.3, 1.4); }
    else { pen(x, eyes, 0xfffaf0, 2.6, 2.8); pen(x + 0.7, eyes, INK, 1.5, 2.8); pen(x + 0.7, eyes + 0.2, WHITE, 0.7, 0.8); }
    const inner = index === 0; const lift = mood === 'worried' ? 1.1 : 0;
    const raise = mood === 'glad' ? 0.8 : 0;
    pen(x - 0.3, eyes - 2.4 - raise + (inner ? lift : 0), person.brow, 1.7, 0.8); pen(x + 1.3, eyes - 2.4 - raise + (inner ? 0 : lift), person.brow, 1.7, 0.8);
  }
  pen(10, eyes + 3.8, BLUSH, 2, 0.8); pen(20.4, eyes + 3.8, BLUSH, 2, 0.8);
  pen(15.6, eyes + 2.6, SKIN[0], 1.4, 0.8);
  if (mood === 'glad') { pen(13.6, mouth - 0.6, MOUTH, 5.2, 0.8); pen(14.2, mouth + 0.1, 0xfffaf0, 4, 0.8); pen(14.6, mouth + 0.8, MOUTH, 3.2, 0.8); pen(13, mouth - 1.2, MOUTH, 0.8, 0.8); pen(18.6, mouth - 1.2, MOUTH, 0.8, 0.8); }
  else if (mood === 'worried') { pen(14.8, mouth - 0.6, MOUTH, 2.8, 0.7); pen(14.1, mouth, MOUTH, 0.8, 0.8); pen(17.5, mouth, MOUTH, 0.8, 0.8); }
  else pen(14.2, mouth - 0.2, MOUTH, 4, 0.8);
}
