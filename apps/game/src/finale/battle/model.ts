import type { WorldEvent, WorldState } from '@escape/world';

/** What a round looks like: whose it is, the row the hand wants, and what is said. The rules are in the stage and its story. */
export interface Round {
  readonly step: string;
  readonly who: string;
  /** The first row, while it is still there for the hand to take. */
  readonly wants: RegExp;
  /** The rows of the moment the round is won, the mended ones first. */
  readonly rows: readonly string[];
  readonly mended: number;
  /** Where Tilde is at that moment. */
  readonly stand: { readonly line: number; readonly col: number };
  readonly calls: string;
  readonly hurry: string;
  readonly strike: string;
  /** What the Unwriter says to it. */
  readonly answer: string;
}
const NEXT = { leap: 'jump over here!', nets: 'the nets are full', order: 'say "take them all"', dark: ['the dark is wide', 'the dark is deep', 'it is here'] } as const;
export const ROUNDS: readonly Round[] = [
  { step: 'lamp', who: 'lamplighter', wants: /^the lamp is/, rows: ['the lamp is lit', 'rubble rubble', 'rubble rubble', NEXT.leap], mended: 1, stand: { line: 1, col: 14 },
    calls: 'My lamp! Light it!', hurry: 'Quick! Quick!', strike: 'Look at the light!', answer: 'A lamp. I have put out hundreds.' },
  { step: 'rubble', who: 'ash', wants: /^rubble/, rows: [NEXT.leap, NEXT.nets, NEXT.order], mended: 0, stand: { line: 1, col: 0 },
    calls: 'Both rows! On its hand!', hurry: 'Drop it! Now!', strike: 'Mind your fingers!', answer: 'That... hurt.' },
  { step: 'leap', who: 'fern', wants: /^jump/, rows: [NEXT.leap, NEXT.nets, NEXT.order, NEXT.dark[0]], mended: 1, stand: { line: 1, col: 14 },
    calls: 'It wants you! Jump here!', hurry: 'Jump! Jump!', strike: 'Got its wrist!', answer: 'Let go of me.' },
  { step: 'nets', who: 'ream', wants: /^the nets/, rows: [NEXT.nets, NEXT.nets, NEXT.order, NEXT.dark[0]], mended: 2, stand: { line: 2, col: 0 },
    calls: 'Make it a copy to grab!', hurry: 'A copy! Any copy!', strike: 'Wrong one! PULL!', answer: 'Which one is real?' },
  { step: 'order', who: 'quire', wants: /^say/, rows: ['say "let them go"', ...NEXT.dark], mended: 1, stand: { line: 1, col: 14 },
    calls: 'It only does what is written.', hurry: 'Rewrite it! Hurry!', strike: 'Read that aloud.', answer: 'No. No. Come back!' },
  { step: 'dark', who: 'echo', wants: /^the dark is wide/, rows: [...NEXT.dark], mended: 0, stand: { line: 3, col: 6 },
    calls: 'I hear it... search for here!', hurry: 'Here! ...here!', strike: 'HERE! ...here!', answer: '' },
];
export const roundOf = (step: string | undefined): Round | undefined => ROUNDS.find(round => round.step === step);
export const roundsWon = (world: WorldState): number => ROUNDS.filter(round => world.flags[`last.${round.step}`]).length;
export const ROW_TAKEN = 'It took the row. Take it back.';
export const TAKEN_CALL = 'Take it back!';

/** The way up: who waits on which row, and what they call. The rows are those of the stage. */
export const CLIMB = [
  { step: 'up-echo', who: 'echo', line: 20, col: 18, calls: 'Up here! ...here!' }, { step: 'up-quire', who: 'quire', line: 18, col: 18, calls: 'Not the books too!' },
  { step: 'up-ream', who: 'ream', line: 16, col: 0, calls: 'Room for one more?' }, { step: 'up-fern', who: 'fern', line: 15, col: 19, calls: 'Grab the rope!' },
  { step: 'up-ash', who: 'ash', line: 12, col: 19, calls: 'Everybody out! Up!' }, { step: 'up-lamp', who: 'lamplighter', line: 10, col: 0, calls: 'Is it that close?' },
] as const;

/** Turns until the hand comes down, counted with the turn it comes down in. Null when it is not after anything. */
export function turnsLeft(world: WorldState): number | null {
  const hand = world.entities.find(entity => entity.def.kind === 'unwriter');
  return hand ? hand.def.every - (world.turn - (hand.bornAt ?? 0)) % hand.def.every : null;
}
export type Phase = 'climb' | 'arena' | 'page';
export const phaseOf = ({ flags }: Pick<WorldState, 'flags'>): Phase => flags['last.gone'] ? 'page' : flags['last.top'] ? 'arena' : 'climb';

export type Beat = { readonly kind: 'strike'; readonly round: Round } | { readonly kind: 'grab'; readonly line: number; readonly text: string }
  | { readonly kind: 'floor' | 'stand' | 'again' | 'hood' | 'home' };
/** The last blow goes on into its answer: the whole page wiped. */
export const STRIKE_MS = 3600;
export const WIPE_MS = 5600;
const BEAT_MS = { floor: 2200, stand: 2600, grab: 1100, again: 1500, hood: 4800, home: 11000 } as const;
export const beatMs = (beat: Beat): number => beat.kind !== 'strike' ? BEAT_MS[beat.kind] : beat.round.step === 'dark' ? STRIKE_MS + WIPE_MS : STRIKE_MS;

/** With reduced motion a beat is a few still pictures: before the blow, the blow, and after it. */
export function stillAt(beat: Beat, at: number): number {
  if (beat.kind === 'grab') return 350;
  if (beat.kind !== 'strike') return beatMs(beat) - 1;
  return at < 900 ? 0 : at < 2800 ? 1700 : at < STRIKE_MS ? STRIKE_MS - 1 : beatMs(beat) - 1;
}

/** The moment the last turn asks for: a friend's blow, a row in the hand, or a turn of the story. */
export function beatFor(events: readonly WorldEvent[], before: WorldState, after: WorldState): Beat | null {
  if (before === after) return null;
  if (after.status === 'cleared' && before.status !== 'cleared') return { kind: 'home' };
  const fresh = (flag: string): boolean => Boolean(after.flags[flag]) && !before.flags[flag];
  const round = ROUNDS.find(({ step }) => fresh(`last.${step}`));
  if (round) return { kind: 'strike', round };
  if (fresh('last.top')) return { kind: 'stand' };
  if (fresh('last.hood')) return { kind: 'hood' };
  if (phaseOf(after) === 'page') return after.engine.lines.length === 2 && events.some(event => event.type === 'trigger-fired' && event.trigger === 'last.again') ? { kind: 'again' } : null;
  const torn = events.find(event => event.type === 'rows-changed' && event.by === 'entity');
  return torn?.type === 'rows-changed' && phaseOf(after) === 'arena' ? { kind: 'grab', line: torn.fromLine, text: before.engine.lines[torn.fromLine] ?? '' } : null;
}
