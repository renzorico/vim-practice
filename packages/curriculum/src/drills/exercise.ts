import type { DrillRep } from './types.js';

/** What makes two reps the same exercise to the player: the text, the place and the way. */
export function exerciseOf({ setup, level }: DrillRep): string {
  return JSON.stringify([setup, level.startLines, level.startCursor, level.solution]);
}
