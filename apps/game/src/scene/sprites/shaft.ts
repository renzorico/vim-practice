import { CHARACTER_FIELDS } from './characters.js';
import { PALETTE, type PixelSprite } from './sprite.js';

const pixels = (pixel: (x: number, y: number) => string): string[] =>
  Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => pixel(x, y)).join(''));

/** Whole walls of it: the edge each block catches is soft, so the loose boards are what stands out. */
export const MORTAR: PixelSprite = { palette: { ...PALETTE, e: '#7f90a8' }, frames: [pixels((x, y) => {
  if (y === 7 || y === 15 || (x + (y < 7 ? 0 : 8)) % 16 === 0) return 'k';
  if (y === 1 && x > 2 && x < 7 || y === 9 && x > 10 && x < 14) return 'e';
  return 'b';
})] };
export const SCAFFOLD: PixelSprite = { palette: PALETTE, frames: [pixels((x, y) => {
  // One long timber, no joints: the loose boards are the ones with gaps between them.
  return y < 2 || y > 13 ? 'k' : y === 2 ? 'T' : (y === 7 || y === 11) && (x + y) % 16 > 3 ? 'k' : 't';
})] };
export const MASON: PixelSprite = CHARACTER_FIELDS.mason;

// Transparent highlights preserve the mortar beneath and mark its slippery diagonal grain.
export const WET_SHEEN: PixelSprite = { palette: { ...PALETTE, m: '#8196a2' }, frames: [pixels((x, y) =>
  (x + y) % 12 === 0 || (x + y) % 12 === 1 ? 'm' : '.') ] };
export const WET_EDGE: PixelSprite = { palette: { ...PALETTE, m: '#bdcbd0' }, frames: [pixels((_, y) =>
  y === 0 ? 'm' : y === 1 ? 'C' : '.') ] };
