import type { Position } from '@escape/engine';
import type { WorldState } from '@escape/world';
import { caveSigns } from './caveGuides.js';
import { pageGuide } from './pageGuide.js';
import { roadGuide, roadSigns } from './roadGuides.js';
import { woodGuide, woodSigns } from './woodGuides.js';
import type { Guide } from './guides.js';
import type { FieldSign } from '../scene/labelLayout.js';


const cell = (line: number, col: number): Position => ({ line, col });
const guide = (keys: readonly string[], ...standAt: readonly Position[]): Guide => ({ keys, standAt });
const row = (world: WorldState, line: number): string => world.engine.lines[line] ?? '';
const register = (world: WorldState, name: string): string => world.engine.registers[name]?.text ?? '';
const lastOf = (text: string, char: string): number => text.lastIndexOf(char);

const OIL = 'oooo';
const ROPE = 'rrr';
/** Something was put down, deleted or copied over that the plan cannot use: the way back is `u`. */
const undo = (world: WorldState): Guide => guide(['u'], world.engine.cursor);

/** Where the goods of a crate or shelf sit: from its `[` to its `]`. */
function rack(world: WorldState, line: number): { readonly at: Position; readonly holds: string } | null {
  const text = row(world, line);
  const open = lastOf(text, '[');
  return open < 0 ? null : { at: cell(line, open), holds: /^\[([^\]]*)\]/.exec(text.slice(open))?.[1] ?? '' };
}

// The Warehouse: oil on rows 1 and 3, rope on row 5; each shelf is the last rack of its row.
const SHELVES = [{ line: 1, wants: OIL, goods: 'oil' }, { line: 3, wants: OIL, goods: 'oil' }, { line: 5, wants: ROPE, goods: 'rope' }] as const;
const stocked = (world: WorldState, shelf: (typeof SHELVES)[number]): boolean => rack(world, shelf.line)?.holds === shelf.wants;

function warehouse(world: WorldState): Guide | null {
  const open = SHELVES.filter(shelf => !stocked(world, shelf));
  const first = open[0];
  if (!first) return null;
  if (!row(world, 1).startsWith(`#[${OIL}]`) || !row(world, 5).startsWith(`#[${ROPE}]`)
    || open.some(shelf => rack(world, shelf.line)?.holds !== '')) return undo(world);
  const same = open.filter(shelf => shelf.wants === first.wants);
  if (register(world, '"') !== first.wants) return guide(['y', 'w'], first.wants === OIL ? cell(1, 2) : cell(5, 2));
  return guide(['p'], ...same.flatMap(shelf => rack(world, shelf.line)?.at ?? []));
}

// The Jetty: one pile per row, then three words in one row. The step names the row, as in the Reading Room.
const JETTY_ROWS: Readonly<Record<string, number>> = { first: 2, second: 3, third: 4, row: 5 };
const cargoWords = (text: string): readonly string[] => text.match(/[nc]+|,+/g) ?? [];
const BACK_ONE_WORD = 'db';

function jetty(step: string, world: WorldState): Guide | null {
  const line = JETTY_ROWS[step];
  if (line === undefined) return null;
  const text = row(world, line);
  const words = cargoWords(text).length;
  if (words === 0) return null;
  const past = cell(line, Math.max(...['n', 'c', ','].map(char => lastOf(text, char))) + 1);
  if (words > 1) return guide([String(words), ...BACK_ONE_WORD], past);
  return guide(world.engine.lastChange?.join('') === BACK_ONE_WORD ? ['.'] : [...BACK_ONE_WORD], past);
}
function jettySign(step: string | undefined, world: WorldState): readonly FieldSign[] {
  const line = JETTY_ROWS[step ?? ''];
  if (line === undefined) return [];
  const text = row(world, line);
  const words = cargoWords(text).length;
  if (words === 0) return [];
  const from = text.search(/[nc,]/);
  return [{ line, from, to: text.search(/[nc,][.=]/), text: words === 1 ? 'one word' : `${words} words` }];
}

function customs(step: string, world: WorldState): Guide | null {
  const first = rack(world, 1); const second = rack(world, 3);
  if (!first || !second || !row(world, 1).startsWith(`#[${OIL}]`) || !row(world, 5).startsWith(`#[${ROPE}]`)) return undo(world);
  if (step === 'oil') {
    if (first.holds === OIL) return null;
    if (first.holds !== '') return undo(world);
    const nets = lastOf(row(world, 1), 'n');
    // The copy comes first: it outlives what is deleted after it, and that is the lesson.
    if (nets >= 0 && register(world, '0') === OIL) return guide(['d', 'b'], cell(1, nets + 1));
    return nets >= 0 ? guide(['y', 'w'], cell(1, 2)) : register(world, '0') === OIL ? guide(['"', '0', 'p'], first.at) : guide(['y', 'w'], cell(1, 2));
  }
  if (second.holds === OIL + ROPE) return null;
  if (second.holds !== '' && second.holds !== OIL) return undo(world);
  if (register(world, 'b') !== ROPE) return guide(['"', 'b', 'y', 'w'], cell(5, 2));
  if (second.holds === OIL) return guide(['"', 'b', 'p'], cell(3, second.at.col + OIL.length));
  return register(world, '0') === OIL ? guide(['"', '0', 'p'], second.at) : guide(['y', 'w'], cell(1, 2));
}

const COUNTER_CRATES = [
  { wants: 'oooooooo', text: '8 oil', steps: [{ holds: '', keys: ['"', 'a', '8', 'p'] }] },
  { wants: 'rrrrrrrr', text: '8 rope', steps: [{ holds: '', keys: ['"', 'b', '8', 'p'] }] },
  { wants: 'oooorrrr', text: '4 oil, 4 rope', steps: [{ holds: '', keys: ['"', 'a', '4', 'p'] }, { holds: OIL, keys: ['"', 'b', '4', 'p'] }] },
] as const;
const counterCrates = (world: WorldState) => [...row(world, 7).matchAll(/\[([^\]]*)\]/g)].slice(0, COUNTER_CRATES.length)
  .map((match, index) => ({ at: cell(7, match.index ?? 0), holds: match[1] ?? '', ...COUNTER_CRATES[index]! }));

function counter(world: WorldState): Guide | null {
  const crates = counterCrates(world);
  const open = crates.filter(crate => crate.holds !== crate.wants);
  const next = open[0];
  if (crates.length < COUNTER_CRATES.length || open.some(crate => !crate.steps.some(step => step.holds === crate.holds))) return undo(world);
  if (!next) return null;
  if (register(world, 'a') !== 'o') return guide(['"', 'a', 'y', 'l'], cell(3, 1));
  if (register(world, 'b') !== 'r') return guide(['"', 'b', 'y', 'l'], cell(5, 1));
  const step = next.steps.find(item => item.holds === next.holds);
  return step ? guide(step.keys, cell(7, next.at.col + next.holds.length)) : null;
}

// The Twin Gates: two brackets under Shut. The left one pairs with the nook, the right one with the top.
export const GATES = { foot: 18, left: cell(18, 3), right: cell(18, 4), nook: cell(14, 3), top: cell(0, 4), hollow: 7 } as const;
const LAMP_ROWS: Readonly<Record<string, number>> = { 'lamp-a': 12, 'lamp-b': 6 };
/** The scroll that lands on a lamp, counted from the row the player is on; first, a place over the hole in the trunk. */
function toLamp(at: Position, lamp: number): Guide {
  const inNook = at.line === GATES.nook.line && at.col < GATES.hollow - 1;
  if (inNook) return guide(['%'], GATES.nook);
  const onLanding = at.line !== lamp && at.line > 1 && at.line < GATES.foot - 1;
  const from = onLanding ? at.line : at.line <= 1 ? 0 : at.line === lamp ? lamp : GATES.foot;
  // Beside the lamp already: one step into the middle lights it.
  if (from === lamp) return guide([at.col < GATES.hollow ? 'l' : 'h'], at);
  return guide([...String(Math.abs(lamp - from)), lamp > from ? '<C-d>' : '<C-u>'], cell(from, GATES.hollow));
}

function gates(step: string, world: WorldState): Guide | null {
  const at = world.engine.cursor;
  const atTop = at.line <= 1; const atFoot = at.line >= GATES.foot - 1;
  const byShut = [cell(17, 3), cell(17, 5), GATES.right];
  const byOpe = [cell(1, 3), cell(1, 5), GATES.top];
  const inNook = at.line === GATES.nook.line && at.col < GATES.hollow - 1;
  switch (step) {
    case 'shut': return guide(['<CR>'], ...byShut);
    case 'note': return inNook ? guide(['<CR>'], GATES.nook) : guide(['%'], GATES.left);
    case 'ope': case 'open':
      return atTop ? guide(['<CR>'], ...byOpe) : inNook ? guide(['%'], GATES.nook) : guide(['%'], GATES.right);
    case 'lamp-a': case 'lamp-b': return toLamp(at, LAMP_ROWS[step] ?? 0);
    case 'tell': return atFoot ? guide(['<CR>'], ...byShut) : guide(['G'], at);
    default: return null;
  }
}

// The Stacks: one dust word per shelf. Three close up behind it; the last must keep both its gaps.
const DUST_SHELVES = [
  { line: 1, dusty: /^\|bbb bbbb d+ bb\|$/, clean: '|bbb bbbb bb|' },
  { line: 2, dusty: /^\|bb bbb d+ bbbbb\|$/, clean: '|bb bbb bbbbb|' },
  { line: 3, dusty: /^\|b bbb d+ bbbb\|$/, clean: '|b bbb bbbb|' },
  { line: 4, dusty: /^\|bb d+ bbb bbbbb\|$/, clean: '|bb  bbb bbbbb|' },
] as const;
const KEEPS_GAP = 4;
const AROUND_WORD = 'daw';
const nextDust = (world: WorldState) => DUST_SHELVES.find(shelf => shelf.dusty.test(row(world, shelf.line)));

function stacks(world: WorldState): Guide | null {
  if (DUST_SHELVES.some(shelf => row(world, shelf.line) !== shelf.clean && !shelf.dusty.test(row(world, shelf.line)))) return undo(world);
  const shelf = nextDust(world);
  if (!shelf) return null;
  const cells = [...row(world, shelf.line)].flatMap((char, col) => char === 'd' ? [cell(shelf.line, col)] : []);
  const keys = shelf.line === KEEPS_GAP ? ['d', 'i', 'w']
    : world.engine.lastChange?.join('') === AROUND_WORD ? ['.'] : [...AROUND_WORD];
  return guide(keys, ...cells);
}

// The Reading Room: one chain per row. The first four go with their brackets; Folio's keeps them.
const FOLIO_ROW = 6;
const READING_ROWS: Readonly<Record<string, number>> = { first: 2, second: 3, double: 4, triple: 5, own: FOLIO_ROW };
const FOLIO_CHAIN = '|(ccccc).....|';
const FOLIO_OPEN = '|().....|';
/** The innermost block of a row, and how many pairs it sits in. Null without brackets, undefined when they do not pair up. */
function innerBlock(text: string): { readonly from: number; readonly to: number; readonly pairs: number } | null | undefined {
  const open: number[] = [];
  let inner: { from: number; to: number; pairs: number } | null = null;
  for (const [col, char] of [...text].entries()) {
    if (char === '(') open.push(col);
    else if (char === ')') {
      const from = open.pop();
      if (from === undefined) return undefined;
      if (!inner || open.length + 1 > inner.pairs) inner = { from, to: col, pairs: open.length + 1 };
    } else if (char === 'c' && open.length === 0) return undefined;
  }
  return open.length ? undefined : inner;
}
const AROUND_BLOCK = 'da(';

/** The step names the row, so the goal, the keys and the label always speak of the same chain, also after an undo. */
function reading(step: string, world: WorldState): Guide | null {
  const line = READING_ROWS[step];
  if (line === undefined) return null;
  const folio = row(world, FOLIO_ROW);
  if (folio !== FOLIO_CHAIN && folio !== FOLIO_OPEN) return undo(world);
  if (Object.values(READING_ROWS).some(chain => innerBlock(row(world, chain)) === undefined)) return undo(world);
  const block = innerBlock(row(world, line));
  if (!block || (line === FOLIO_ROW && folio === FOLIO_OPEN)) return null;
  const cells = Array.from({ length: block.to - block.from + 1 }, (_, offset) => cell(line, block.from + offset));
  if (line === FOLIO_ROW) return guide(['d', 'i', '('], ...cells);
  // Where you stand decides which pair goes: on the first bracket of the triple chain, that is all of it.
  if (step === 'triple' && block.pairs > 1) return guide([...AROUND_BLOCK], cell(line, row(world, line).indexOf('(')));
  return guide(world.engine.lastChange?.join('') === AROUND_BLOCK ? ['.'] : [...AROUND_BLOCK], ...cells);
}
function readingSign(step: string | undefined, world: WorldState): readonly FieldSign[] {
  const line = READING_ROWS[step ?? ''];
  if (line === undefined) return [];
  const text = row(world, line);
  const block = innerBlock(text);
  if (!block || (line === FOLIO_ROW && text !== FOLIO_CHAIN)) return [];
  if (step === 'triple' && block.pairs > 1) {
    const outer = text.indexOf('(');
    return [{ line, from: outer, to: outer, text: 'the outer (' }];
  }
  return [{ line, from: block.from, to: block.to,
    text: line === FOLIO_ROW ? 'keep the ( )' : block.pairs === 1 ? 'one block' : 'the inner block' }];
}

// The Archive: shelves are paragraphs. One letter per whole row, a dot for an empty one, says which shelf is where.
const ARCHIVE_ROOMS = { start: '|.xx.aa.bb..|', lifted: '|.aa.bb..|', moved: '|.aa.bb.xx..|', copiedFirst: '|.xx.aa.bb.aa.|', liftedLast: '|.aa.bb.aa.|', done: '|.aa.bb.xx.aa.|' } as const;
const ARCHIVE_WIDTH = 26;
const ARCHIVE_ROWS: Readonly<Record<string, string>> = { '': '.', [`|${'='.repeat(ARCHIVE_WIDTH - 2)}|`]: '|',
  ...Object.fromEntries(['a', 'b', 'x'].map(letter => [letter.repeat(ARCHIVE_WIDTH), letter])) };
/** A row that lost a book is no shelf of the plan. */
const lettersOf = (lines: readonly string[]): string => lines.map(text => ARCHIVE_ROWS[text] ?? '?').join('');
const shelfLetters = (world: WorldState): string => lettersOf(world.engine.lines);
/** The rows of the first shelf with this letter. */
const shelfRows = (letters: string, letter: string): readonly number[] => {
  const from = letters.indexOf(letter);
  return from < 0 ? [] : [from, from + 1];
};
const shelfCells = (world: WorldState, letters: string, letter: string): readonly Position[] =>
  shelfRows(letters, letter).flatMap(line => [...row(world, line)].map((_, col) => cell(line, col)));
/** The empty row right after a shelf: `p` there puts the next shelf under it. */
const gapAfter = (letters: string, letter: string): number => letters.indexOf(letter) + 2;
const heldShelf = (world: WorldState): string => lettersOf(register(world, '"').split('\n'));
const HELD_WITH_GAP = 'xx..';
const HELD_COPY = 'aa.';

function archive(world: WorldState): Guide | null {
  const letters = shelfLetters(world);
  switch (letters) {
    case ARCHIVE_ROOMS.start: case ARCHIVE_ROOMS.copiedFirst: return guide(['d', 'a', 'p'], ...shelfCells(world, letters, 'x'));
    case ARCHIVE_ROOMS.lifted: case ARCHIVE_ROOMS.liftedLast:
      return heldShelf(world) === HELD_WITH_GAP ? guide(['p'], cell(gapAfter(letters, 'b'), 0)) : undo(world);
    case ARCHIVE_ROOMS.moved:
      return heldShelf(world) === HELD_COPY ? guide(['p'], cell(gapAfter(letters, 'x'), 0)) : guide(['y', 'i', 'p'], ...shelfCells(world, letters, 'a'));
    case ARCHIVE_ROOMS.done: return null;
    default: return undo(world);
  }
}
function archiveSign(world: WorldState): readonly FieldSign[] {
  const letters = shelfLetters(world);
  const shelf = (letter: string, text: string): readonly FieldSign[] => {
    const line = letters.indexOf(letter);
    return [{ line, from: 0, to: row(world, line).length - 1, text }];
  };
  const gap = (letter: string, text: string): readonly FieldSign[] => [{ line: gapAfter(letters, letter), from: 0, to: ARCHIVE_WIDTH - 1, text }];
  switch (letters) {
    case ARCHIVE_ROOMS.start: case ARCHIVE_ROOMS.copiedFirst: return shelf('x', 'one paragraph');
    case ARCHIVE_ROOMS.lifted: case ARCHIVE_ROOMS.liftedLast: 
      return heldShelf(world) === HELD_WITH_GAP ? gap('b', 'it goes here') : [];
    case ARCHIVE_ROOMS.moved: return heldShelf(world) === HELD_COPY ? gap('x', 'the copy goes here') : shelf('a', 'copy this one');
    default: return [];
  }
}

// The Shaft: a floor is its boards and the rows of wall under them. The next one down is always the first left.
const FLOOR_STEPS: ReadonlySet<string> = new Set(['first', 'second', 'thin']);
interface Floor { readonly line: number; readonly from: number; readonly to: number; readonly rows: number }
function nextFloor(world: WorldState): Floor | null {
  const lines = world.engine.lines;
  const line = lines.findIndex(text => text.includes('-'));
  if (line < 0) return null;
  const text = row(world, line);
  const below = lines.slice(line + 1).findIndex(under => !/^\.+$/.test(under));
  return { line, from: text.indexOf('-'), to: lastOf(text, '-'), rows: 1 + Math.max(0, below) };
}
/** Undo can put a floor back over someone the quest already sends the player to: the Mason stands on the last floor, the door below it. */
function needsFloors(step: string | undefined, world: WorldState): boolean {
  if (FLOOR_STEPS.has(step ?? '')) return true;
  const floors = world.engine.lines.filter(text => text.includes('-')).length;
  return step === 'mason' ? floors > 1 : step === 'door' && floors > 0;
}
function shaft(world: WorldState): Guide | null {
  const floor = nextFloor(world);
  if (!floor) return null;
  const boards = Array.from({ length: floor.to - floor.from + 1 }, (_, offset) => cell(floor.line, floor.from + offset));
  const last = world.engine.lastChange?.join('') ?? '';
  const count = String(floor.rows);
  if (last === `${count}dd`) return guide(['.'], ...boards);
  return guide(last.endsWith('dd') ? [count, '.'] : [count, 'd', 'd'], ...boards);
}
function shaftSign(step: string | undefined, world: WorldState): readonly FieldSign[] {
  const floor = needsFloors(step, world) ? nextFloor(world) : null;
  return floor ? [{ line: floor.line, from: floor.from, to: floor.to, text: `${floor.rows} rows` }] : [];
}

// The Notary: one lock per row. The first three go whole, the last three keep their brackets.
const KEYS_IN_LOCK = 'k'.repeat(12);
const WAX_IN_TAG = 'w'.repeat(12);
const LOCKS = [
  { line: 2, lock: `[${KEYS_IN_LOCK}]`, open: '', object: '[' }, { line: 4, lock: `{${KEYS_IN_LOCK}}`, open: '', object: '{' },
  { line: 6, lock: `<w>${WAX_IN_TAG}</w>`, open: '', object: 't' }, { line: 8, lock: `[${KEYS_IN_LOCK}]`, open: '[]', object: '[' },
  { line: 10, lock: `{${KEYS_IN_LOCK}}`, open: '{}', object: '{' }, { line: 12, lock: `<w>${WAX_IN_TAG}</w>`, open: '<w></w>', object: 't' },
] as const;
type Lock = (typeof LOCKS)[number];
/** What is left of a row between the stairs and the floor behind it. */
const lockText = (world: WorldState, lock: Lock): string => row(world, lock.line).slice(1).replace(/\.*$/, '');
const nextLock = (world: WorldState): Lock | undefined => LOCKS.find(lock => lockText(world, lock) !== lock.open);

function notary(world: WorldState): Guide | null {
  const lock = nextLock(world);
  if (!lock) return null;
  const left = lockText(world, lock);
  const whole = lock.open === '';
  // A lock that has to go whole can still go once it is empty; anything else is a slip.
  if (left !== lock.lock && !(whole && left === LOCKS.find(other => other.object === lock.object && other.open !== '')?.open)) return undo(world);
  // Vim looks ahead on the row for a bracket, but a tag only counts from inside it.
  const from = lock.object === 't' ? 1 : 0;
  return guide(['d', whole ? 'a' : 'i', lock.object], ...Array.from({ length: left.length + 1 - from }, (_, offset) => cell(lock.line, from + offset)));
}
function notarySign(world: WorldState): readonly FieldSign[] {
  const lock = nextLock(world);
  if (!lock || lockText(world, lock) === '') return [];
  return [{ line: lock.line, from: 1, to: lockText(world, lock).length, text: lock.open === '' ? 'all of it' : 'only the inside' }];
}

/** Guides that depend on the field: what is yanked, what is stocked, where the player is. Undefined: not one of these steps. */
export function stageGuide(questId: string, step: string, world: WorldState): Guide | null | undefined {
  if (questId === 'port.jetty' && step !== 'ream') return jetty(step, world);
  if (questId === 'port.warehouse' && (step === 'oil' || step === 'rope')) return warehouse(world);
  if (questId === 'port.customs' && (step === 'oil' || step === 'mixed')) return customs(step, world);
  if (questId === 'port.counterfeiter' && step === 'crates') return counter(world);
  if (questId === 'library.stacks' && step !== 'quire') return stacks(world);
  if (questId === 'library.reading' && step !== 'folio') return reading(step, world);
  if (questId === 'quarry.mason' && needsFloors(step, world)) return shaft(world);
  if (questId === 'library.notary') return notary(world);
  if (questId === 'library.archive') return archive(world);
  if (questId === 'last.page') return pageGuide(step, world);
  if (questId === 'wordwood.gates') return gates(step, world);
  const wood = woodGuide(questId, step, world);
  return wood === undefined ? roadGuide(questId, step, world) : wood;
}

const pileSign = (world: WorldState, line: number, char: string, text: string): readonly FieldSign[] => {
  const from = row(world, line).indexOf(char);
  if (from < 0) return [];
  const length = new RegExp(`^${char}+`).exec(row(world, line).slice(from))?.[0].length ?? 1;
  return [{ line, from, to: from + length - 1, text }];
};
const rackSign = (world: WorldState, line: number, text: string, done: boolean): readonly FieldSign[] => {
  const found = rack(world, line);
  return found ? [{ line, from: found.at.col, to: found.at.col + found.holds.length + 1, text, done }] : [];
};

/** Labels for what the tiles cannot say. The text they stand for is in the buffer, so they follow it. `step` is the main quest's. */
export function signsFor(world: WorldState, step?: string): readonly FieldSign[] {
  switch (world.stage) {
    case 'margin': case 'lowlands': case 'quarry-road': case 'cut': return roadSigns(step, world);
    case 'canopy': case 'glades': return woodSigns(step, world);
    case 'shaft': return shaftSign(step, world);
    case 'jetty': return jettySign(step, world);
    case 'warehouse': return [
      ...pileSign(world, 1, 'o', 'oil'), ...pileSign(world, 5, 'r', 'rope'),
      ...SHELVES.flatMap((shelf, index) => rackSign(world, shelf.line, `shelf ${index + 1}: ${shelf.goods}`, stocked(world, shelf)))];
    case 'customs': return [
      ...pileSign(world, 1, 'o', 'oil'), ...pileSign(world, 1, 'n', 'nets'), ...pileSign(world, 5, 'r', 'rope'),
      ...rackSign(world, 1, 'crate 1: oil', rack(world, 1)?.holds === OIL),
      ...rackSign(world, 3, 'crate 2: oil, rope', rack(world, 3)?.holds === OIL + ROPE)];
    case 'counter': return [{ line: 3, from: 1, to: 1, text: 'oil' }, { line: 5, from: 1, to: 1, text: 'rope' },
      ...counterCrates(world).map(crate => ({ line: 7, from: crate.at.col, to: crate.at.col + crate.holds.length + 1, text: crate.text, done: crate.holds === crate.wants }))];
    // One at a time: the shelf to clean now shows what counts as a word.
    case 'stacks': return pileSign(world, nextDust(world)?.line ?? -1, 'd', nextDust(world)?.line === KEEPS_GAP ? 'one word: keep the gap' : 'one word');
    case 'reading': return readingSign(step, world);
    case 'archive': return archiveSign(world);
    case 'notary': return notarySign(world);
    case 'mouth': case 'marked': case 'labyrinth': return caveSigns(world);
    default: return [];
  }
}
