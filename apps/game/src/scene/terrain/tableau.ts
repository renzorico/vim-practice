import type { PixelRect } from './art.js';

export const TABLEAU_TILE = 16;
/** The part of a canvas context a tableau needs: filled rectangles. */
export interface Brush { fillStyle: string | CanvasGradient | CanvasPattern; globalAlpha: number; fillRect(x: number, y: number, width: number, height: number): void }
const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

export function paintPixels(brush: Brush, pixels: readonly PixelRect[], x: number, y: number): void {
  for (const pixel of pixels) {
    brush.globalAlpha = pixel.alpha;
    brush.fillStyle = hex(pixel.color);
    brush.fillRect(x + pixel.x, y + pixel.y, pixel.width, pixel.height);
  }
  brush.globalAlpha = 1;
}
