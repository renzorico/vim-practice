import type { Position } from '@escape/engine';
import type { WorldState } from '@escape/world';
import { lastPage } from './content.js';
import type { Guide } from './guides.js';

/** The finale: what to press next, one command at a time. */
const press = (...keys: readonly string[]): Guide => ({ keys });
const times = (count: number, ...keys: readonly string[]): Guide => count === 1 ? press(...keys) : press(...String(count), ...keys);
const UNDO = press('u');
const QUESTION = 'What happens next?';
/** The rows of the battle, top to bottom; a round is won when its rows are gone from the top. */
const FIELD = lastPage.map.slice(1, 10);

const goTo = ({ line, col }: Position, to: Position): Guide => line !== to.line ? times(Math.abs(to.line - line), to.line > line ? 'j' : 'k')
  : to.col === 0 ? press('0') : times(Math.abs(to.col - col), to.col > col ? 'l' : 'h');

/** Who is next on the way up: where they stand, and the command their world taught, from where the last one stood. */
interface Leg { readonly from: Position; readonly keys: readonly string[] }
const at = (line: number, col: number): Position => ({ line, col });
const CLIMB: Readonly<Record<string, { readonly to: Position; readonly legs: readonly Leg[] }>> = {
  'up-echo': { to: at(20, 18), legs: [{ from: at(21, 0), keys: ['?', 'echo', '<CR>'] }] },
  'up-quire': { to: at(18, 18), legs: [{ from: at(20, 18), keys: ['2', 'k'] }] },
  'up-ream': { to: at(16, 0), legs: [{ from: at(18, 18), keys: ['{'] }] },
  'up-fern': { to: at(15, 19), legs: [{ from: at(15, 0), keys: ['f', 'f'] }] },
  'up-ash': { to: at(12, 19), legs: [{ from: at(15, 19), keys: ['3', 'k'] }] },
  'up-lamp': { to: at(10, 0), legs: [] },
};
function climb(step: string, world: WorldState): Guide {
  const { lines, cursor } = world.engine;
  const next = CLIMB[step];
  if (!next) return press('g', 'g');
  // Everything down to the one who is waiting has to be there still.
  if (lastPage.map.slice(0, next.to.line + 1).some((row, line) => lines[line] !== row)) return UNDO;
  const leg = next.legs.find(({ from }) => from.line === cursor.line && from.col === cursor.col);
  return leg ? press(...leg.keys) : goTo(cursor, next.to);
}

/** How many rows of the field the rounds before have used up. */
const USED: Readonly<Record<string, number>> = { lamp: 0, rubble: 1, leap: 3, nets: 4, order: 5, dark: 6 };
const begins = (rows: readonly string[], expected: readonly string[]): boolean => expected.every((row, index) => rows[index] === row);
/** Typing one word where another was. Off the track, `Esc` and then `u`. */
function typing(row: string, before: string, word: string, after = ''): Guide {
  const typed = row.startsWith(before) && row.endsWith(after) ? row.slice(before.length, row.length - after.length) : null;
  return typed !== null && word.startsWith(typed) ? press(...(typed === word ? [] : [word.slice(typed.length)]), '<Esc>') : press('<Esc>');
}
function battle(step: string, world: WorldState): Guide {
  const { lines, cursor, mode, registers } = world.engine;
  const rows = lines.slice(1);
  const top = rows[0] ?? '';
  if (mode === 'insert') {
    if (cursor.line === 1 && step === 'lamp') return typing(top, 'the lamp is ', 'lit');
    return cursor.line === 1 && step === 'order' ? typing(top, 'say "', 'let them go', '"') : press('<Esc>');
  }
  const used = USED[step] ?? 0;
  const expected = FIELD.slice(used);
  // One of the two rubble rows may be gone already.
  const half = step === 'rubble' && begins(rows, FIELD.slice(used + 1));
  if (!half && !begins(rows, expected)) {
    const junk = rows.findIndex((_, index) => index > 0 && begins(rows.slice(index), expected));
    if (junk < 0) return UNDO;
    return cursor.line === 1 ? press('d', 'd') : goTo(cursor, at(1, 0));
  }
  if (step === 'dark') return press('/', 'here', '<CR>');
  if (cursor.line !== 1) return goTo(cursor, at(1, cursor.col));
  switch (step) {
    case 'lamp': return cursor.col < 12 ? press('f', 'o') : cursor.col === 12 ? press('c', 'w', 'lit', '<Esc>') : goTo(cursor, at(1, 12));
    case 'rubble': return half ? press('d', 'd') : press('2', 'd', 'd');
    case 'leap': return press('f', '!');
    case 'nets': return registers['"']?.text === `${top}\n` ? press('p') : press('y', 'y');
    default: return cursor.col === top.length ? press('0') : press('c', 'i', '"', 'let them go', '<Esc>');
  }
}
function ask(world: WorldState): Guide {
  const { lines, mode, cursor } = world.engine;
  const row = lines[1] ?? '';
  // The page has one row to write on; the torn margin above it is not one.
  if (cursor.line === 0) return press(mode === 'insert' ? '<Esc>' : 'j');
  if (mode === 'insert') return typing(row, '', QUESTION);
  return row === '' && lines.length === 2 ? press('i', QUESTION, '<Esc>') : UNDO;
}
export function pageGuide(step: string, world: WorldState): Guide {
  // Once the margin itself is torn off, nothing on the page can answer any more.
  if (!world.entities.some(entity => entity.id === 'margin')) return press(':e!', '<CR>');
  if (step === 'save') return world.engine.mode === 'insert' ? press('<Esc>') : press(':w', '<CR>');
  if (step === 'ask') return ask(world);
  if (!(step in USED)) return world.engine.mode === 'insert' ? press('<Esc>') : climb(step, world);
  return battle(step, world);
}
