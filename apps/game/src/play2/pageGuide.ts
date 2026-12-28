import type { WorldState } from '@escape/world';
import type { FieldSign } from '../scene/labelLayout.js';
import type { Guide } from './guides.js';

/** The Last Page: one row from every world, mended top to bottom with the key its people taught, while the last row keeps being torn off. */
const press = (...keys: readonly string[]): Guide => ({ keys });
const times = (count: number, ...keys: readonly string[]): Guide => count === 1 ? press(...keys) : press(...String(count), ...keys);
const UNDO = press('u');

const ONCE = 'Once someone wrote a world';
const LAMP = { broken: 'The lamp is ', whole: 'The lamp is lit', missing: 'lit' } as const;
const RUBBLE = 'rubble rubble rubble';
const ROAD = 'The road is open';
const FERRY = { broken: 'The ferry sails att dawn', whole: 'The ferry sails at dawn', at: 16, extra: [16, 17] } as const;
const BOATS = 'The boats go out early';
const NETS = 'The nets come back full';
const NAME = { broken: 'Every name is is in a book', whole: 'Every name is in a book', from: 11, to: 16 } as const;
const DARK = { broken: 'The dark answers if you c@ll', whole: 'The dark answers if you call', at: 25 } as const;
const QUESTION = 'What happens next?';
/** Every fifth turn the last row is torn off. */
const TEAR_EVERY = 5;

const toRow = (from: number, to: number): Guide => times(Math.abs(to - from), to > from ? 'j' : 'k');
/** The two port rows: in the wrong order, one of them held, in the right order. */
const PORT = [[NETS, BOATS], [BOATS], [BOATS, NETS]] as const;

interface Page { readonly port: number; readonly rows: readonly string[]; readonly rubble: boolean }
/** Every row is as it was carried here or mended, and the end may be torn off. Null: a slip, and `u` goes back to before it. */
function read(lines: readonly string[]): Page | null {
  const [, once, lamp = '', ...rest] = lines;
  if (!/^~+$/.test(lines[0] ?? '') || once !== ONCE || (lamp !== LAMP.broken && lamp !== LAMP.whole)) return null;
  const rubble = rest[0] === RUBBLE;
  const [road, ferry = '', ...after] = rubble ? rest.slice(1) : rest;
  if (road !== ROAD || (ferry !== FERRY.broken && ferry !== FERRY.whole)) return null;
  const port = PORT.findIndex(order => order.every((row, index) => after[index] === row) && after[order.length] !== undefined
    && [NAME.broken, NAME.whole].some(known => known === after[order.length]));
  if (port < 0) return null;
  const [name = '', dark = '', ...more] = after.slice(PORT[port]?.length);
  if (more.length > 0 || (name !== NAME.broken && name !== NAME.whole) || (dark !== DARK.broken && dark !== DARK.whole)) return null;
  return { port, rubble, rows: [lamp, ferry, name, dark] };
}

function hold(world: WorldState): Guide {
  const { lines, cursor: { line, col } } = world.engine;
  // Once the margin itself is torn off, nothing on the page can answer any more.
  if (!world.entities.some(entity => entity.id === 'margin')) return press(':e!', '<CR>');
  if (world.engine.mode === 'insert') {
    const row = lines[line] ?? '';
    const typing = row.startsWith(LAMP.broken) && LAMP.whole.startsWith(row) && row !== LAMP.whole;
    return press(...(typing ? [LAMP.whole.slice(row.length)] : []), '<Esc>');
  }
  const page = read(lines);
  if (page === null) return UNDO;
  const [lamp, ferry, name] = page.rows;
  if (lamp === LAMP.broken) return line === 2 ? press('A', LAMP.missing, '<Esc>') : toRow(line, 2);
  if (page.rubble) return line === 3 ? press('d', 'd') : toRow(line, 3);
  if (ferry === FERRY.broken) {
    if (line !== 4) return toRow(line, 4);
    if (FERRY.extra.some(at => at === col)) return press('x');
    return col < FERRY.at ? press('f', 't') : times(col - FERRY.extra[1], 'h');
  }
  const held = world.engine.registers['"']?.text ?? '';
  if (page.port === 1) return held !== `${NETS}\n` ? UNDO : line === 5 ? press('p') : toRow(line, 5);
  if (page.port === 0) return line === 5 ? press('d', 'd') : toRow(line, 5);
  if (name === NAME.broken) {
    if (line !== 7) return toRow(line, 7);
    return col >= NAME.from && col < NAME.to ? press('d', 'a', 'w') : col < NAME.from ? press('f', 'i') : times(col - NAME.to + 1, 'h');
  }
  return line === 8 && col === DARK.at ? press('r', 'a') : press('/', '@', '<CR>');
}

function ask(world: WorldState): Guide {
  const { lines, mode, cursor } = world.engine;
  const row = lines[1] ?? '';
  // The page has one row to write on; the torn margin above it is not one.
  const margin = /^~+$/.test(lines[0] ?? '');
  if (cursor.line === 0 && (margin || mode === 'insert')) return mode === 'insert' ? press('<Esc>') : press('j');
  if (mode === 'insert') return QUESTION.startsWith(row) ? press(...(row === QUESTION ? [] : [QUESTION.slice(row.length)]), '<Esc>') : press('<Esc>');
  return margin && row === '' && lines.length === 2 ? press('i', QUESTION, '<Esc>') : UNDO;
}

export function pageGuide(step: string, world: WorldState): Guide {
  if (step === 'hold') return hold(world);
  return step === 'ask' ? ask(world) : press(':w', '<CR>');
}

/** Hung on the last letter of a row, so the label falls on the blank paper beside it and hides no word. */
const rowEnd = (lines: readonly string[], line: number, text: string): readonly FieldSign[] => {
  const last = Math.max(0, (lines[line] ?? '').length - 1);
  return [{ line, from: last, to: last, text }];
};

/** What is wrong with the next row, one thing at a time, and the last row in the turn before it is torn off. */
export function pageSigns(step: string | undefined, world: WorldState): readonly FieldSign[] {
  const { lines } = world.engine;
  if (step === 'ask') return (lines[1] ?? '') !== '' ? [] : [{ line: 1, from: 0, to: 0, text: 'your row' }];
  if (step !== 'hold') return [];
  const at = (row: string): number => lines.indexOf(row);
  const wrong: readonly (readonly [number, string])[] = [
    [at(LAMP.broken), 'write: lit'], [at(RUBBLE), 'rubble: delete the row'], [at(FERRY.broken), 'one t too many'],
    [at(NETS) >= 0 && at(BOATS) === at(NETS) + 1 ? at(BOATS) : -1, 'swapped rows'], [at(NAME.broken), '"is" twice'], [at(DARK.broken), '@ should be a']];
  const next = wrong.find(([line]) => line >= 0);
  const last = lines.length - 1;
  const tears = world.turn % TEAR_EVERY === TEAR_EVERY - 1;
  const torn = lines.length > 3 && at(DARK.broken) < 0 && at(DARK.whole) < 0;
  return [...(next && !((tears || torn) && next[0] === last) ? rowEnd(lines, ...next) : []),
    ...(torn ? rowEnd(lines, last, 'row gone: press u') : tears ? rowEnd(lines, last, 'torn off next turn') : [])];
}
