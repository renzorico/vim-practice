import type { WorldId } from '@escape/world';

export const TILE_SIZE = 16;
export const TILE_SCALE = 3;
export const BUFFER_NAME = '.folio.txt.swp';
export const BACKGROUND = '#182523';

/** Letters on a page, wherever one is drawn. */
export const PAGE = { ink: 0x171b24, paper: 0xf6efd4 } as const;
/** The motes in the air of each world. */
export const MOTES: Readonly<Record<WorldId, number>> = {
  margin: 0xffe3a4, lowlands: 0x303b2d, quarry: 0xffe4a8, wordwood: 0xe2f0b4,
  'copper-port': 0xffe6c8, library: 0xffe6b4, 'echo-caves': 0xece2ff, 'last-page': 0x242931,
};
export function contrastRatio(a: number, b: number): number {
  const luminance = (color: number): number => {
    const channels = [color >>> 16 & 255, color >>> 8 & 255, color & 255].map(channel => {
      const value = channel / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return (channels[0] ?? 0) * 0.2126 + (channels[1] ?? 0) * 0.7152 + (channels[2] ?? 0) * 0.0722;
  };
  const first = luminance(a); const second = luminance(b);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}
