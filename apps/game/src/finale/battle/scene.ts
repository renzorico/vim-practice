import type { WorldState } from '@escape/world';
import { STRIKE_MS, type Beat } from './model.js';

/** Everything one frame of the finale is drawn from. */
export interface Scene {
  readonly world: WorldState; readonly step: string | undefined; readonly talking: boolean;
  readonly beat: Beat | null; /** Milliseconds into the beat. */ readonly at: number;
  readonly now: number; readonly reduced: boolean;
  /** Where Tilde is drawn, in rows and columns: on the way from one cell to the next. */
  readonly line: number; readonly col: number; readonly hop: number;
  /** The row the climb is looking at, and the first row the blank page has reached. Both move smoothly. */
  readonly camera: number; readonly floor: number;
}
export const ease = (value: number): number => { const held = Math.max(0, Math.min(1, value)); return held * held * (3 - 2 * held); };
/** How far `at` is from one moment to another: 0 before, 1 after. */
export const span = (at: number, from: number, to: number): number => Math.max(0, Math.min(1, (at - from) / (to - from)));
export const mix = (from: number, to: number, part: number): number => from + (to - from) * part;
/** Everyone who came back, beside the rows of the battle. */
export const FRIENDS: readonly (readonly [string, number, number])[] = [
  ['elder', 14, 150], ['lamplighter', 74, 147], ['fern', 42, 158], ['ash', 72, 172], ['quire', 12, 186], ['ream', 44, 192], ['echo', 74, 204],
];
/** Whoever's round it is steps up to the road, where their call covers nobody. */
export const FRONT = [46, 126] as const;
/** Where the giant stands, and where its face is. */
export const GIANT = { x: 186, y: 4 } as const;
export const FACE = { x: GIANT.x + 137, y: GIANT.y + 60 } as const;
export const strikeOver = (at: number): number => ease(span(at, STRIKE_MS - 700, STRIKE_MS - 100));
