import type { WorldEvent, WorldState } from '@escape/world';

/** What a round looks like: whose it is, the row the hand wants, and what is said. The rules are in the stage and its story. */
export interface Round {
  readonly step: string;
  readonly who: string;
  readonly row: number;
  /** Any of these is the row the hand is after. */
  readonly wants: RegExp;
  /** The same row once it is mended. */
  readonly mended: string;
  readonly calls: string;
  readonly hurry: string;
  readonly strike: string;
}
export const ROUNDS: readonly Round[] = [
  { step: 'lamp', who: 'lamplighter', row: 1, wants: /^the lamp is/, mended: 'the lamp is lit', calls: 'My lamp! Light it!', hurry: 'Quick! Quick!', strike: 'Look at the light!' },
];
export const roundOf = (step: string | undefined): Round | undefined => ROUNDS.find(round => round.step === step);
/** A row whose round is won stays gold. */
export const mended = (world: WorldState, row: string): boolean => ROUNDS.some(round => round.mended === row && Boolean(world.flags[`last.${round.step}`]));
export const ROW_TAKEN = 'It took the row. Take it back.';
export const TAKEN_CALL = 'Take it back!';

/** Turns until the hand comes down, counted with the turn it comes down in. Null when it is not after anything. */
export function turnsLeft(world: WorldState): number | null {
  const hand = world.entities.find(entity => entity.def.kind === 'unwriter');
  return hand ? hand.def.every - world.turn % hand.def.every : null;
}
export type Beat = { readonly kind: 'strike'; readonly round: Round } | { readonly kind: 'grab'; readonly line: number; readonly text: string } | { readonly kind: 'enter' };
export const BEAT_MS: Readonly<Record<Beat['kind'], number>> = { enter: 2600, strike: 3000, grab: 1100 };
/** The moment the last turn asks for: a friend's blow, or a row in the hand. */
export function beatFor(events: readonly WorldEvent[], linesBefore: readonly string[]): Beat | null {
  const round = ROUNDS.find(({ step }) => events.some(event => event.type === 'trigger-fired' && event.trigger === `last.${step}`));
  if (round) return { kind: 'strike', round };
  const torn = events.find(event => event.type === 'rows-changed' && event.by === 'entity');
  return torn?.type === 'rows-changed' ? { kind: 'grab', line: torn.fromLine, text: linesBefore[torn.fromLine] ?? '' } : null;
}
