import type { Position } from '@escape/engine';
import type { WorldState } from '@escape/world';
import type { FieldSign } from '../scene/labelLayout.js';
import type { Guide } from './guides.js';

/** The Wordwood's first two stages. Every jump works from where the player is, so the note names keys and no place. */
const press = (...keys: readonly string[]): Guide => ({ kind: 'do', keys });
const row = (world: WorldState, line: number): string => world.engine.lines[line] ?? '';
const times = (count: number, ...keys: readonly string[]): Guide => count === 1 ? press(...keys) : press(...String(count), ...keys);

// The Canopy: one branch per row, one jump per branch, and a ladder down from where the jump lands.
type Branch =
  | { readonly line: number; readonly kind: 'ladder' | 'thorns'; readonly forward: boolean; readonly ladder: number }
  | { readonly line: number; readonly kind: 'knots'; readonly ladder: number };
const BRANCHES: readonly Branch[] = [
  { line: 1, kind: 'ladder', forward: true, ladder: 24 }, { line: 3, kind: 'ladder', forward: false, ladder: 1 },
  { line: 5, kind: 'thorns', forward: true, ladder: 12 }, { line: 7, kind: 'thorns', forward: true, ladder: 23 },
  { line: 9, kind: 'thorns', forward: false, ladder: 2 }, { line: 11, kind: 'knots', ladder: 19 },
];
const JUMPS = { ladder: { command: 'f', char: 'H' }, thorns: { command: 't', char: '@' } } as const;

function canopy(world: WorldState): Guide | null {
  const { cursor, lastFind } = world.engine;
  const branch = BRANCHES.find(item => item.line === cursor.line);
  // Between two branches there is only the ladder.
  if (!branch) return press('j');
  if (branch.kind === 'knots') {
    const knots = [...row(world, branch.line)].filter((char, col) => char === '*' && col > cursor.col).length;
    return knots === 0 ? press('<CR>') : times(knots, 'f', '*');
  }
  if (cursor.col === branch.ladder) return press('2', 'j');
  const { command, char } = JUMPS[branch.kind];
  const repeats = lastFind?.command === command && lastFind.char === char;
  if (branch.forward) return repeats ? press(';') : press(command, char);
  if (repeats) return press(',');
  // `,` needs a jump to turn round. Without one, take a step back and make it here.
  return row(world, branch.line).charAt(cursor.col + 1) === (branch.kind === 'ladder' ? '#' : '@') ? press('h') : press(command, char);
}

function canopySigns(world: WorldState): readonly FieldSign[] {
  const line = world.engine.cursor.line;
  const branch = BRANCHES.find(item => item.line === line);
  if (!branch) return [];
  if (branch.kind === 'knots') {
    return [...row(world, line)].flatMap((char, col) => char === '*' ? [{ line, from: col, to: col, text: '*' }] : []);
  }
  if (world.engine.cursor.col === branch.ladder) return [];
  if (branch.kind === 'ladder') return [{ line, from: branch.ladder, to: branch.ladder, text: 'ladder: H' }];
  const thorns = branch.ladder + (branch.forward ? 1 : -1);
  return [{ line, from: thorns, to: thorns, text: 'thorns: @' }];
}

// The Glades: an empty row is a glade. The note counts them from wherever the player is.
const LAMP_GLADES: Readonly<Record<string, number>> = { first: 2, skip: 8, low: 11 };
const LOOKOUT = 0;
const FLOOR = 13;
const GATE_COL = 25;
/** Pilcrow and the rope both stand in the second column of their row. */
const BESIDE: readonly number[] = [0, 2];

/** `}` or `{` with the number of empty rows to the target, or to the end of the text when the target is the floor. */
function paragraphs(world: WorldState, target: number): Guide {
  const from = world.engine.cursor.line;
  const empty = world.engine.lines.flatMap((text, line) => text === '' ? [line] : []);
  const [low, high] = target > from ? [from, target] : [target, from];
  const between = empty.filter(line => line > low && line < high).length;
  return times(between + 1, target > from ? '}' : '{');
}

function glades(step: string, world: WorldState): Guide | null {
  const at: Position = world.engine.cursor;
  const lamp = LAMP_GLADES[step];
  if (lamp !== undefined) return paragraphs(world, lamp);
  switch (step) {
    // `G` and `gg` keep the column, so from far along the row the way back is by the glade beside it.
    case 'floor': return at.line !== FLOOR ? press('G') : BESIDE.includes(at.col) ? press('<CR>') : press('{');
    case 'rope': return at.line !== LOOKOUT ? press('gg') : BESIDE.includes(at.col) ? press('<CR>') : press('}');
    case 'gate': return at.line === FLOOR ? press('}') : paragraphs(world, FLOOR);
    default: return null;
  }
}

function gladeSigns(step: string | undefined, world: WorldState): readonly FieldSign[] {
  if (step === 'gate') return [{ line: FLOOR, from: GATE_COL, to: GATE_COL, text: 'the gate' }];
  const lamp = LAMP_GLADES[step ?? ''];
  if (lamp === undefined) return [];
  const blot = step === 'skip' ? world.entities.find(entity => entity.id === 'blot') : undefined;
  return [{ line: lamp, from: 0, to: 0, text: 'an empty row' },
    ...(blot ? [{ line: blot.at.line, from: 0, to: 0, text: 'a blot: jump past it' }] : [])];
}

export function woodGuide(questId: string, step: string, world: WorldState): Guide | null | undefined {
  if (questId === 'wordwood.ferry') return canopy(world);
  return questId === 'wordwood.glades' ? glades(step, world) : undefined;
}
export function woodSigns(step: string | undefined, world: WorldState): readonly FieldSign[] {
  return world.stage === 'canopy' ? canopySigns(world) : gladeSigns(step, world);
}
