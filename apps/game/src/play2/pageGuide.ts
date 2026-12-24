import type { WorldState } from '@escape/world';
import type { FieldSign } from '../scene/labelLayout.js';
import type { Guide } from './guides.js';

/** The Last Page: three repairs, top to bottom, while the bottom row keeps being torn off. */
const press = (...keys: readonly string[]): Guide => ({ keys });
const times = (count: number, ...keys: readonly string[]): Guide => count === 1 ? press(...keys) : press(...String(count), ...keys);
const UNDO = press('u');

const TITLE = { line: 1, broken: 'E325: ATTENTOIN', lifted: 'E325: ATTENTIN', whole: 'E325: ATTENTION', at: 12 } as const;
const DOUBLE = { line: 2, broken: 'Found the the swap file.', whole: 'Found the swap file.', from: 6, second: 10, to: 12 } as const;
const FIRST = '(1) Another one is open.';
const SECOND = '(2) This session crashed.';
const CROSSED = 3;
const DOORS = '[O]pen  (E)dit  (R)ecover';
const BOTTOM = '(A)bort  (D)elete  (Q)uit';
const RECOVER = { line: 6, col: 17 } as const;

const toRow = (from: number, to: number): Guide => times(Math.abs(to - from), to > from ? 'j' : 'k');
const wordStarts = (text: string): readonly number[] => [...text.matchAll(/\w+|[^\w\s]+/g)].map(match => match.index);

/** Under the two single rows: the crossed pair (or the one row left while the other is held), a blank row and the doors. */
const RESTS = [[SECOND, FIRST], [FIRST], [FIRST, SECOND]].map(rows => [...rows, '', DOORS, BOTTOM].join('\n'));
const WHOLE = [TITLE.whole, DOUBLE.whole, RESTS[2]].join('\n');

/** Every row is as it was drawn, mended, or halfway through its repair. Anything else is a slip, and `u` goes back to before it. */
function recognised(lines: readonly string[]): boolean {
  const [, title = '', double = '', ...rest] = lines;
  return [TITLE.broken, TITLE.lifted, TITLE.whole].some(known => known === title)
    && [DOUBLE.broken, DOUBLE.whole].some(known => known === double) && RESTS.includes(rest.join('\n'));
}

function repair(world: WorldState): Guide {
  const { lines, cursor: { line, col } } = world.engine;
  const held = world.engine.registers['"']?.text ?? '';
  if (!recognised(lines)) return UNDO;
  const title = lines[TITLE.line];
  if (title !== TITLE.whole) {
    if (title === TITLE.lifted) return held === 'O' && line === TITLE.line && col === TITLE.at ? press('p') : UNDO;
    if (line !== TITLE.line) return toRow(line, TITLE.line);
    return col === TITLE.at ? press('x', 'p') : col < TITLE.at ? press('f', 'O') : times(col - TITLE.at, 'h');
  }
  const double = lines[DOUBLE.line] ?? '';
  if (double !== DOUBLE.whole) {
    if (line > DOUBLE.line) return toRow(line, DOUBLE.line);
    if (line < DOUBLE.line || col < DOUBLE.from) return press('/', 'the', '<CR>');
    return col <= DOUBLE.to ? press('d', 'a', 'w') : times(wordStarts(double).filter(start => start >= DOUBLE.second && start < col).length, 'b');
  }
  if (lines[CROSSED] === FIRST && lines[CROSSED + 1] === '') return held === `${SECOND}\n` && line === CROSSED ? press('p') : UNDO;
  return line === CROSSED ? press('d', 'd', 'p') : toRow(line, CROSSED);
}

const isWhole = (lines: readonly string[]): boolean => lines.slice(1).join('\n') === WHOLE;

/** Somebody undid a repair or edited on after the page was whole. `:e!` may hold the damage too, once it was saved; the history never lies. */
function backToWhole(world: WorldState): Guide {
  const { undoStack, redoStack } = world.engine;
  if (undoStack.some(past => isWhole(past.lines))) return UNDO;
  return redoStack.some(undone => isWhole(undone.lines)) ? press('<C-r>') : repair(world);
}

export function pageGuide(step: string, world: WorldState): Guide {
  const { line, col } = world.engine.cursor;
  if (step === 'repair') return repair(world);
  if (!isWhole(world.engine.lines)) return backToWhole(world);
  return line === RECOVER.line && col === RECOVER.col ? press(':w', '<CR>') : press('/', 'R', '<CR>');
}

/** Hung on the last letter of a row, so the label falls on the blank paper beside it and hides no word. */
const rowEnd = (lines: readonly string[], line: number, text: string): readonly FieldSign[] => {
  const last = (lines[line] ?? '').length - 1;
  return [{ line, from: last, to: last, text }];
};

/** What is wrong with the page, one thing at a time, and the door to stand on once nothing is. */
export function pageSigns(step: string | undefined, world: WorldState): readonly FieldSign[] {
  const { lines } = world.engine;
  if (step !== 'repair') return lines[RECOVER.line] === DOORS ? [{ line: RECOVER.line, from: RECOVER.col, to: RECOVER.col, text: 'write here' }] : [];
  if (lines[TITLE.line] === TITLE.broken) return rowEnd(lines, TITLE.line, 'swapped letters');
  if (lines[DOUBLE.line] === DOUBLE.broken) return rowEnd(lines, DOUBLE.line, '"the" twice');
  return lines[CROSSED] === SECOND && lines[CROSSED + 1] === FIRST ? rowEnd(lines, CROSSED + 1, 'swapped rows') : [];
}
