import type { PixelRect } from '../terrain/art.js';

/** Fine art has two pixels where the rest of the field has one: a tile is 32 by 32. */
export const FINE_DETAIL = 2;
export const FINE_TILE = 32;

export type Ramp = readonly [dark: number, shade: number, base: number, light: number];
/** A solid shape in fine pixels, with the centre and reach its shading is measured from. */
export interface Shape {
  readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number;
  readonly has: (x: number, y: number) => boolean;
}
export interface Layer { readonly shape: Shape; readonly ramp: Ramp }

/** A colour with more or less light on it. */
export function lit(color: number, light: number): number {
  return [16, 8, 0].reduce((mixed, shift) => mixed | Math.min(255, Math.round((color >>> shift & 255) * light)) << shift, 0);
}
export function ellipse(cx: number, cy: number, rx: number, ry: number): Shape {
  return { cx, cy, rx, ry, has: (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 };
}
/** A box, narrower towards its top by `slope` fine pixels a row on each side. */
export function box(left: number, top: number, right: number, bottom: number, slope = 0): Shape {
  return { cx: (left + right) / 2, cy: (top + bottom) / 2, rx: (right - left) / 2 + 0.5, ry: (bottom - top) / 2 + 0.5,
    has: (x, y) => y >= top && y <= bottom && x >= left + slope * (bottom - y) && x <= right - slope * (bottom - y) };
}
/** The part of a shape for which `keep` holds; its light still falls as on the whole. */
export function part(shape: Shape, keep: (x: number, y: number) => boolean): Shape {
  return { ...shape, has: (x, y) => shape.has(x, y) && keep(x, y) };
}

/** Light falls from the top left: how far a pixel is turned away from it picks one of four tones. */
function tone(shape: Shape, x: number, y: number): 0 | 1 | 2 | 3 {
  const turned = (x - shape.cx) / shape.rx * 0.55 + (y - shape.cy) / shape.ry * 0.75;
  return turned > 0.55 ? 0 : turned > 0.1 ? 1 : turned > -0.5 ? 2 : 3;
}

/** A picture in fine pixels. Whatever is drawn outside it is cut off. */
export class FineGrid {
  private readonly cells: (number | undefined)[];

  constructor(readonly width: number, readonly height: number) {
    this.cells = Array.from({ length: width * height });
  }

  at(x: number, y: number): number | undefined {
    return x < 0 || y < 0 || x >= this.width || y >= this.height ? undefined : this.cells[y * this.width + x];
  }

  rect(left: number, top: number, color: number, width = 1, height = 1): void {
    for (let y = Math.max(0, top); y < Math.min(this.height, top + height); y++) {
      for (let x = Math.max(0, left); x < Math.min(this.width, left + width); x++) this.cells[y * this.width + x] = color;
    }
  }

  /** What is drawn there already, darker (below 1) or lighter (above 1). */
  shade(left: number, top: number, light: number, width = 1, height = 1): void {
    for (let y = Math.max(0, top); y < Math.min(this.height, top + height); y++) for (let x = Math.max(0, left); x < Math.min(this.width, left + width); x++) {
      const color = this.at(x, y);
      if (color !== undefined) this.cells[y * this.width + x] = lit(color, light);
    }
  }

  /** Shaded shapes, one over the other, then one ink line around them all. */
  figure(layers: readonly Layer[], ink: number, left = 0, top = 0): void {
    const drawn = new Set<number>();
    for (const { shape, ramp } of layers) for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) {
      if (!shape.has(x - left, y - top)) continue;
      this.cells[y * this.width + x] = ramp[tone(shape, x - left, y - top)];
      drawn.add(y * this.width + x);
    }
    const inside = (x: number, y: number): boolean => x >= 0 && x < this.width && y >= 0 && y < this.height && drawn.has(y * this.width + x);
    for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) {
      if (!inside(x, y) && (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1))) this.rect(x, y, ink);
    }
  }

  /** The window of another picture that starts at `left`, `top` in it, over this one. */
  paste(source: FineGrid, left: number, top: number): void {
    for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) {
      const color = source.at(x + left, y + top);
      if (color !== undefined) this.rect(x, y, color);
    }
  }

  /** One ink line around everything drawn so far. */
  outline(ink: number): void {
    const edge: [number, number][] = [];
    for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) {
      if (this.at(x, y) !== undefined) continue;
      if ([this.at(x - 1, y), this.at(x + 1, y), this.at(x, y - 1), this.at(x, y + 1)].some(color => color !== undefined)) edge.push([x, y]);
    }
    for (const [x, y] of edge) this.rect(x, y, ink);
  }

  /** The same rectangles the rest of the field is drawn with, in field pixels: halves are fine pixels. */
  rects(): readonly PixelRect[] {
    const rects: PixelRect[] = [];
    for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width;) {
      const color = this.at(x, y);
      let end = x + 1;
      while (end < this.width && this.at(end, y) === color) end++;
      if (color !== undefined) rects.push({ x: x / FINE_DETAIL, y: y / FINE_DETAIL, width: (end - x) / FINE_DETAIL, height: 1 / FINE_DETAIL, color, alpha: 1 });
      x = end;
    }
    return rects;
  }
}
