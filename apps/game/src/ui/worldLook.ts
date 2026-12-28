import { useEffect } from 'react';
import type { WorldId } from '@escape/world';
import { FINE_DETAIL, FINE_TILE } from '../scene/fine/grid.js';
import { FIGURE_HEIGHT, FIGURE_WIDTH, figureArt } from '../scene/fine/people.js';
import { PIECE, worldGround, type Placed } from '../scene/fine/worldGround.js';
import { paintPixels } from '../scene/terrain/tableau.js';

/** The colours a menu takes from a world. The names are those of the stylesheet, first given to Lowlands. */
export interface WorldLook {
  /** The ground behind the words, a darker one for buttons, their hover, and a quiet line. */
  readonly night: string; readonly 'night-deep': string; readonly 'night-hover': string; readonly 'night-line': string;
  readonly 'night-soft': string;
  /** The ground under the one thing explained, and its edge. */
  readonly meadow: string; readonly earth: string;
  /** The chosen item, its side, and headings. */
  readonly moss: string; readonly 'moss-side': string; readonly 'moss-light': string;
}
export const WORLD_LOOKS: Readonly<Record<WorldId, WorldLook>> = {
  margin: { night: '#2b4636', 'night-deep': '#203629', 'night-hover': '#182a20', 'night-line': '#4a6a54', 'night-soft': '#b7d0ba', meadow: '#86a35c', earth: '#5c432c', moss: '#d08a6a', 'moss-side': '#94543d', 'moss-light': '#eeb294' },
  lowlands: { night: '#3d435b', 'night-deep': '#30354b', 'night-hover': '#262a3c', 'night-line': '#59617f', 'night-soft': '#bcc5df', meadow: '#86a35c', earth: '#5c432c', moss: '#84b368', 'moss-side': '#4d8656', 'moss-light': '#a9cf80' },
  quarry: { night: '#4a3a2c', 'night-deep': '#382b20', 'night-hover': '#2b2118', 'night-line': '#6d5742', 'night-soft': '#dec8a8', meadow: '#c09a63', earth: '#2f241a', moss: '#dcaa62', 'moss-side': '#946a35', 'moss-light': '#efca92' },
  wordwood: { night: '#23403d', 'night-deep': '#1a312f', 'night-hover': '#132523', 'night-line': '#41625d', 'night-soft': '#a9cbc3', meadow: '#7fa98a', earth: '#4b3a2b', moss: '#b9cf6e', 'moss-side': '#7c9140', 'moss-light': '#cfe08d' },
  'copper-port': { night: '#2c4a5c', 'night-deep': '#213947', 'night-hover': '#192c37', 'night-line': '#4b6d7f', 'night-soft': '#b5cfd8', meadow: '#c79068', earth: '#5a3526', moss: '#e09d72', 'moss-side': '#96583a', 'moss-light': '#f2b896' },
  library: { night: '#472c33', 'night-deep': '#352026', 'night-hover': '#28181c', 'night-line': '#6b4850', 'night-soft': '#e0c3c0', meadow: '#c9a876', earth: '#5a3b2a', moss: '#dfa09a', 'moss-side': '#98534f', 'moss-light': '#f0bdb6' },
  'echo-caves': { night: '#3b3558', 'night-deep': '#2c2745', 'night-hover': '#221e36', 'night-line': '#5d5682', 'night-soft': '#c7c0e4', meadow: '#a29bca', earth: '#221e36', moss: '#7fc4cf', 'moss-side': '#46808c', 'moss-light': '#a5dbe3' },
  'last-page': { night: '#2b2e36', 'night-deep': '#1f2128', 'night-hover': '#16181d', 'night-line': '#4d525e', 'night-soft': '#c0c3c9', meadow: '#e9e6db', earth: '#9a978c', moss: '#e79a90', 'moss-side': '#a4544c', 'moss-light': '#f3bab3' },
};

function painted(width: number, height: number, parts: readonly Placed[]): string {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const brush = canvas.getContext('2d');
  if (!brush) return 'none';
  brush.scale(FINE_DETAIL, FINE_DETAIL);
  for (const { pixels, x, y } of parts) paintPixels(brush, pixels, x / FINE_DETAIL, y / FINE_DETAIL);
  return `url(${canvas.toDataURL()})`;
}
const looks = new Map<WorldId, Readonly<Record<string, string>>>();
function lookOf(world: WorldId): Readonly<Record<string, string>> {
  const known = looks.get(world);
  if (known) return known;
  const ground = (part: 'night' | 'floor'): string => painted(PIECE.cols * FINE_TILE, PIECE.rows * FINE_TILE, worldGround(world, part));
  const look = {
    ...Object.fromEntries(Object.entries(WORLD_LOOKS[world]).map(([name, color]) => [`--${name}`, color])),
    '--art-night': ground('night'), '--art-grass': ground('floor'),
    '--art-tilde': painted(FIGURE_WIDTH, FIGURE_HEIGHT, [{ pixels: figureArt('player', 0), x: 0, y: 0 }]),
  };
  looks.set(world, look);
  return look;
}
/** Every box and menu wears the ground of one world. */
export function useWorldLook(world: WorldId): void {
  useEffect(() => {
    // The tests run the app without a page to dress.
    if (typeof document === 'undefined' || typeof document.createElement !== 'function' || !document.documentElement?.style) return;
    for (const [name, value] of Object.entries(lookOf(world))) document.documentElement.style.setProperty(name, value);
  }, [world]);
}
