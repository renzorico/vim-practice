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

// The Warehouse: oil on rows 1 and 3, twice as much on row 3, rope on row 5; each shelf is the last rack of its row.
const TWO_LOADS = OIL + OIL;
const SHELVES = [{ line: 1, wants: OIL, goods: '4 oil' }, { line: 3, wants: TWO_LOADS, goods: '8 oil' }, { line: 5, wants: ROPE, goods: '3 rope' }] as const;
const stocked = (world: WorldState, shelf: (typeof SHELVES)[number]): boolean => rack(world, shelf.line)?.holds === shelf.wants;

function warehouse(world: WorldState): Guide | null {
  const first = SHELVES.find(shelf => !stocked(world, shelf));
  if (!first) return null;
  const shelf = rack(world, first.line);
  if (!shelf || !row(world, 1).startsWith(`#[${OIL}]`) || !row(world, 5).startsWith(`#[${ROPE}]`)
    || shelf.holds !== '' && (shelf.holds !== OIL || first.wants !== TWO_LOADS)) return undo(world);
  const load = first.wants === ROPE ? ROPE : OIL;
  if (register(world, '"') !== load) return guide(['y', 'w'], cell(load === OIL ? 1 : 5, 2));
  return guide(first.wants === TWO_LOADS && shelf.holds === '' ? ['2', 'p'] : ['p'], cell(first.line, shelf.at.col + shelf.holds.length));
}

// The Jetty: one pile, a row of three words, a row whose rope stays, a row too long to count. The step names the row.
const JETTY_ROWS: Readonly<Record<string, number>> = { first: 2, second: 3, third: 4, row: 5 };
const CARGO = /[nc,]/;
const cargoWords = (text: string): readonly string[] => text.match(/[nc]+|,+/g) ?? [];
const KEPT_ROPE = ',,';
/** The runs of one row: where each kind of cargo starts, and how long it is. */
const cargoRuns = (text: string): readonly { readonly char: string; readonly from: number; readonly to: number }[] =>
  [...text.matchAll(/n+|c+|,+/g)].map(match => ({ char: match[0].charAt(0), from: match.index, to: match.index + match[0].length - 1 }));

/** `u` puts the player back where the delete began. When a crate stands there again the undo bumps, so go back one more. */
function jettyUndo(world: WorldState): Guide {
  const back = [...world.engine.undoStack].reverse();
  const free = back.findIndex(({ lines, cursor }) => lines[cursor.line]?.charAt(cursor.col) !== 'c');
  return free > 0 ? guide([String(free + 1), 'u'], world.engine.cursor) : undo(world);
}

function jetty(step: string, world: WorldState): Guide | null {
  const line = JETTY_ROWS[step];
  if (line === undefined) return null;
  const text = row(world, line);
  const runs = cargoRuns(text);
  const last = runs.at(-1);
  if (step === 'third') {
    if (!runs.some(run => run.char === ',' && text.slice(run.from, run.to + 1) === KEPT_ROPE)) return jettyUndo(world);
    const nets = runs.find(run => run.char === 'n');
    return nets ? guide(['d', 'w'], cell(line, nets.from)) : null;
  }
  const first = runs[0];
  if (!first || !last) return null;
  // Nets carry the player and crates do not: from the first net, one move reaches the planks.
  if (step === 'row' && first.char !== 'c') return guide(['d', 't', '.'], cell(line, first.from));
  const words = cargoWords(text).length;
  return guide(words > 1 ? [String(words), 'd', 'b'] : ['d', 'b'], cell(line, last.to + 1));
}
function jettySign(step: string | undefined, world: WorldState): readonly FieldSign[] {
  const line = JETTY_ROWS[step ?? ''];
  if (line === undefined) return [];
  const text = row(world, line);
  const runs = cargoRuns(text);
  if (step === 'third') return runs.map(run => ({ line, from: run.from, to: run.to, text: run.char === ',' ? 'leave' : 'take', reach: true as const, ...(run.char === ',' && runs.length === 1 ? { done: true } : {}) }));
  if (!CARGO.test(text)) return [];
  return [{ line, from: runs[0]?.from ?? 0, to: runs.at(-1)?.to ?? 0, text: step === 'first' ? 'one word' : 'all of it', reach: true }];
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
  if (second.holds === OIL + ROPE && !row(world, 3).includes('n')) return null;
  // The nets go after the copies are safe: what is deleted takes the place of the last copy.
  if (row(world, 3).includes('n')) return guide(['d', 'b'], cell(3, lastOf(row(world, 3), 'n') + 1));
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

// The Stacks: what each dust word leaves behind, in the order of its shelf. A row of the table is a shelf with each run of dust as one `d`.
type Dust = 'close' | 'gap';
interface DustShelf { readonly line: number; readonly clean: string; readonly rows: Readonly<Record<string, readonly Dust[]>> }
const DUST_SHELVES: readonly DustShelf[] = [
  { line: 1, clean: '|bbb bbbb bb|', rows: { '|bbb bbbb d bb|': ['close'] } },
  { line: 2, clean: '|bb  bbb bbbbb|', rows: { '|bb d bbb bbbbb|': ['gap'] } },
  { line: 3, clean: '|b bbb bb|', rows: { '|b bbb d d bb|': ['close', 'close'], '|b bbb d bb|': ['close'] } },
  { line: 4, clean: '|bbb  bb bbb|', rows: { '|bbb d bb bbb d|': ['gap', 'close'], '|bbb  bb bbb d|': ['close'], '|bbb d bb bbb|': ['gap'] } },
];
const DUST_LABELS: Readonly<Record<Dust, string>> = { close: 'close it up', gap: 'leave its gap' };
interface DustWord { readonly line: number; readonly from: number; readonly to: number; readonly leaves: Dust }
/** The dust still on a shelf; null when the shelf is not on the way to clean any more. */
function dustOn(world: WorldState, shelf: DustShelf): readonly DustWord[] | null {
  const text = row(world, shelf.line);
  if (text === shelf.clean) return [];
  const leaves = shelf.rows[text.replace(/d+/g, 'd')];
  return leaves ? [...text.matchAll(/d+/g)].map((match, index) => ({ line: shelf.line, from: match.index, to: match.index + match[0].length - 1, leaves: leaves[index] ?? 'close' })) : null;
}
const nextDust = (world: WorldState): readonly DustWord[] => DUST_SHELVES.map(shelf => dustOn(world, shelf)).find(dust => dust === null || dust.length > 0) ?? [];

function stacks(world: WorldState): Guide | null {
  if (DUST_SHELVES.some(shelf => dustOn(world, shelf) === null)) return undo(world);
  const dust = nextDust(world);
  const word = dust[0];
  if (!word) return null;
  const cells = Array.from({ length: word.to - word.from + 1 }, (_, offset) => cell(word.line, word.from + offset));
  if (word.leaves === 'gap') return guide(['d', 'i', 'w'], ...cells);
  return guide(dust.length > 1 ? [String(dust.length), 'd', 'a', 'w'] : ['d', 'a', 'w'], ...cells);
}
const stacksSign = (world: WorldState): readonly FieldSign[] => nextDust(world).map(word =>
  ({ line: word.line, from: word.from, to: word.to, text: word.line === 1 ? 'one word' : DUST_LABELS[word.leaves], reach: true }));

// The Reading Room: every way a row can look on the way to its goal, what to do there, and from which tiles.
interface ChainMove { readonly keys: string; readonly from: number; readonly to: number }
interface ChainLabel { readonly from: number; readonly to: number; readonly text: string }
interface ChainRow { readonly line: number; readonly clean: string; readonly moves: Readonly<Record<string, ChainMove>>; readonly labels: Readonly<Record<string, readonly ChainLabel[]>> }
const TAKE = 'take it all'; const EMPTY = 'leave the ( )';
const READING_ROWS: Readonly<Record<string, ChainRow>> = {
  first: { line: 2, clean: '|.......|', moves: { '|......(ccc).|': { keys: 'da(', from: 7, to: 11 } }, labels: { '|......(ccc).|': [{ from: 7, to: 11, text: 'one block' }] } },
  second: { line: 3, clean: '|...|',
    moves: { '|..((ccc)cc).|': { keys: 'da(', from: 3, to: 3 }, '|..(cc).|': { keys: 'da(', from: 3, to: 6 } },
    labels: { '|..((ccc)cc).|': [{ from: 3, to: 11, text: TAKE }], '|..(cc).|': [{ from: 3, to: 6, text: TAKE }] } },
  double: { line: 4, clean: '|.().|',
    moves: { '|.(cc)(cccc).|': { keys: 'da(', from: 2, to: 5 }, '|.(cccc).|': { keys: 'di(', from: 2, to: 7 }, '|.(cc)().|': { keys: 'da(', from: 2, to: 5 } },
    labels: { '|.(cc)(cccc).|': [{ from: 2, to: 5, text: 'take' }, { from: 6, to: 11, text: EMPTY }], '|.(cccc).|': [{ from: 2, to: 7, text: EMPTY }], '|.(cc)().|': [{ from: 2, to: 5, text: 'take' }] } },
  triple: { line: 5, clean: '|()...|',
    moves: { '|((ccc)cc)...|': { keys: 'di(', from: 1, to: 1 }, '|(()cc)...|': { keys: 'di(', from: 1, to: 1 }, '|(cc)...|': { keys: 'di(', from: 1, to: 4 } },
    labels: { '|((ccc)cc)...|': [{ from: 1, to: 9, text: 'leave the outer ( )' }], '|(()cc)...|': [{ from: 1, to: 6, text: 'leave the outer ( )' }], '|(cc)...|': [{ from: 1, to: 4, text: EMPTY }] } },
  own: { line: 6, clean: '|(cc()c)..|', moves: { '|(cc(ccc)c)..|': { keys: 'di(', from: 4, to: 8 } }, labels: { '|(cc(ccc)c)..|': [{ from: 4, to: 8, text: EMPTY }] } },
};

/** The step names the row, so the goal, the keys and the label always speak of the same chain, also after an undo. */
function reading(step: string, world: WorldState): Guide | null {
  const chain = READING_ROWS[step];
  if (!chain || row(world, chain.line) === chain.clean) return null;
  const move = chain.moves[row(world, chain.line)];
  if (!move) return undo(world);
  return guide([...move.keys], ...Array.from({ length: move.to - move.from + 1 }, (_, offset) => cell(chain.line, move.from + offset)));
}
function readingSign(step: string | undefined, world: WorldState): readonly FieldSign[] {
  const chain = READING_ROWS[step ?? ''];
  return (chain?.labels[row(world, chain.line)] ?? []).map(label => ({ line: chain?.line ?? 0, ...label, reach: true }));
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

// The Notary: one lock per row, some inside another. The label covers the part that goes.
const WAX_IN_TAG = 'w'.repeat(12);
const LOCKS = [
  { line: 2, lock: `[${'k'.repeat(12)}]`, open: '', keys: 'da[', from: 1, to: 14 },
  { line: 4, lock: '[kkk{kkkk}kkk]', open: '[]', keys: 'di[', from: 1, to: 14 },
  { line: 6, lock: `<w>${WAX_IN_TAG}</w>`, open: '<w></w>', keys: 'dit', from: 1, to: 19 },
  { line: 8, lock: '[kk{kkkk}kkkk]', open: '[kk{}kkkk]', keys: 'di{', from: 4, to: 9 },
  { line: 10, lock: `{${'k'.repeat(12)}}`, open: '', keys: 'da{', from: 1, to: 14 },
  { line: 12, lock: '[<w>wwww</w>kk]', open: '[kk]', keys: 'dat', from: 2, to: 12 },
] as const;
type Lock = (typeof LOCKS)[number];
/** What is left of a row between the stairs and the floor behind it. */
const lockText = (world: WorldState, lock: Lock): string => row(world, lock.line).slice(1).replace(/\.*$/, '');
const nextLock = (world: WorldState): Lock | undefined => LOCKS.find(lock => lockText(world, lock) !== lock.open);

function notary(world: WorldState): Guide | null {
  const lock = nextLock(world);
  if (!lock) return null;
  if (lockText(world, lock) !== lock.lock) return undo(world);
  return guide([...lock.keys], ...Array.from({ length: lock.to - lock.from + 1 }, (_, offset) => cell(lock.line, lock.from + offset)));
}
function notarySign(world: WorldState): readonly FieldSign[] {
  const lock = nextLock(world);
  if (!lock || lockText(world, lock) !== lock.lock) return [];
  return [{ line: lock.line, from: lock.from, to: lock.to, text: lock.keys.startsWith('da') ? 'all of it' : 'only the inside', reach: true }];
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
      ...pileSign(world, 1, 'o', 'oil'), ...pileSign(world, 1, 'n', 'nets'), ...pileSign(world, 3, 'n', 'nets'), ...pileSign(world, 5, 'r', 'rope'),
      ...rackSign(world, 1, 'crate 1: oil', rack(world, 1)?.holds === OIL),
      ...rackSign(world, 3, 'crate 2: oil, rope', rack(world, 3)?.holds === OIL + ROPE)];
    case 'counter': return [{ line: 3, from: 1, to: 1, text: 'oil' }, { line: 5, from: 1, to: 1, text: 'rope' },
      ...counterCrates(world).map(crate => ({ line: 7, from: crate.at.col, to: crate.at.col + crate.holds.length + 1, text: crate.text, done: crate.holds === crate.wants }))];
    case 'stacks': return stacksSign(world);
    case 'reading': return readingSign(step, world);
    case 'archive': return archiveSign(world);
    case 'notary': return notarySign(world);
    case 'mouth': case 'marked': case 'labyrinth': return caveSigns(world);
    default: return [];
  }
}
