import type { CSSProperties } from 'react';
import { FINE_DETAIL, FINE_TILE } from '../scene/fine/grid.js';
import { fineGround } from '../scene/fine/lowlands.js';
import { FIGURE_HEIGHT, FIGURE_WIDTH, figureArt } from '../scene/fine/people.js';
import type { PixelRect } from '../scene/terrain/art.js';
import { positionHash } from '../scene/terrain/life.js';
import { paintPixels } from '../scene/terrain/tableau.js';

/** Tiles in the repeated piece of ground: wide enough that the repeat does not show. */
const PIECE = { cols: 8, rows: 6 } as const;
interface Placed { readonly pixels: readonly PixelRect[]; readonly x: number; readonly y: number }

function painted(width: number, height: number, parts: readonly Placed[]): string {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const brush = canvas.getContext('2d');
  if (!brush) return 'none';
  brush.scale(FINE_DETAIL, FINE_DETAIL);
  for (const { pixels, x, y } of parts) paintPixels(brush, pixels, x / FINE_DETAIL, y / FINE_DETAIL);
  return `url(${canvas.toDataURL()})`;
}
function ground(kind: 'grass' | 'blank'): string {
  const tiles = Array.from({ length: PIECE.cols * PIECE.rows }, (_, index) => {
    const col = index % PIECE.cols; const row = Math.floor(index / PIECE.cols);
    return { pixels: fineGround(kind, positionHash(row, col)), x: col * FINE_TILE, y: row * FINE_TILE };
  });
  return painted(PIECE.cols * FINE_TILE, PIECE.rows * FINE_TILE, tiles);
}

let art: CSSProperties | undefined;
/** The stage's own ground and Tilde, as CSS pictures. The colours under them in the stylesheet serve where nothing can be painted. */
export function menuArt(): CSSProperties {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return {};
  art ??= {
    '--art-night': ground('blank'), '--art-grass': ground('grass'),
    '--art-tilde': painted(FIGURE_WIDTH, FIGURE_HEIGHT, [{ pixels: figureArt('player', 0), x: 0, y: 0 }]),
  } as CSSProperties;
  return art;
}
