import type { Position } from '@escape/engine';
import { stages } from '../content.js';
import { HELP_KEYS, keySequence, type HelpKey } from '../help/keys.js';
import { parseMarked } from './pageModel.js';
import { introducedAt } from '../introducedAt.js';

export interface LessonResult {
  readonly rows: readonly string[];
  readonly cursor: Position;
}
export interface Lesson extends HelpKey {
  readonly stageId: string;
  readonly keycaps: readonly string[];
  /** The small line: what to do in the example. `description` is the headline: what the key does. */
  readonly instruction: string;
  /** Authored buffers use the stage legend; reference examples use letter tiles. */
  readonly terrain: boolean;
  readonly ground: string;
  readonly blots: readonly Position[];
  readonly blotsUntil?: number;
  readonly result: LessonResult;
}
interface AuthoredLesson {
  readonly key: string;
  readonly keycaps: readonly string[];
  readonly description?: string;
  readonly instruction: string;
  readonly rows: readonly string[];
  readonly cursor: Position;
  readonly keys: string;
  readonly result: LessonResult;
  readonly ground: string;
  readonly blots?: readonly Position[];
  readonly blotsUntil?: number;
  /** A lesson on the desk: words on a page, not tiles of a place. */
  readonly letters?: true;
}
const at = (line: number, col: number): Position => ({ line, col });
/** These are little pieces of the actual places, not a second implementation of Vim. */
export const AUTHORED_LESSONS: readonly AuthoredLesson[] = [
  { key: 'h', keycaps: ['h', 'j', 'k', 'l'], description: 'Move: left, down, up, right.', instruction: 'One key press, one step.',
    rows: ['     ', ' ... ', ' ... '], cursor: at(1, 1), keys: 'ljhk',
    result: { rows: ['     ', ' ... ', ' ... '], cursor: at(1, 1) }, ground: ' ' },
  { key: '3l', keycaps: ['3l'], description: 'A number repeats the move, all in one turn.', instruction: '3l moves you three tiles, past the Blot.',
    rows: ['.......'], cursor: at(0, 1), keys: '3l', result: { rows: ['.......'], cursor: at(0, 4) }, ground: ' ', blots: [at(0, 2)] },
  { key: 'w', keycaps: ['w'], instruction: 'Hop to the next stepping stone, twice.',
    rows: ['o\t\to\t\to'], cursor: at(0, 0), keys: 'ww', result: { rows: ['o\t\to\t\to'], cursor: at(0, 6) }, ground: ' ' },
  { key: 'b', keycaps: ['b'], instruction: 'Hop back one stepping stone.',
    rows: ['o\t\to\t\to'], cursor: at(0, 6), keys: 'b', result: { rows: ['o\t\to\t\to'], cursor: at(0, 3) }, ground: ' ' },
  { key: '$', keycaps: ['$'], description: 'Jump to the end of the row.', instruction: 'Jump to the door at the end of the jetty.',
    rows: ['======L'], cursor: at(0, 0), keys: '$', result: { rows: ['======L'], cursor: at(0, 6) }, ground: ' ' },
  { key: 'x', keycaps: ['x'], description: 'x deletes the tile you stand on.', instruction: '4x deletes four.',
    rows: ['..RRR..'], cursor: at(0, 1), keys: '4x', result: { rows: ['...'], cursor: at(0, 1) }, ground: ' ' },
  { key: 'r', keycaps: ['r'], description: 'r writes over the tile you stand on.', instruction: '5r= writes five planks.',
    rows: ['  ~~~~ '], cursor: at(0, 1), keys: '5r=', result: { rows: [' ===== '], cursor: at(0, 5) }, ground: ' ' },
  { key: 'dd', keycaps: ['dd', 'u'], description: 'dd deletes a whole line; u undoes the last change.', instruction: 'Wipe the row of Blots. Undo brings the ledge back.',
    rows: ['.....', '.....', '.....'], cursor: at(1, 0), keys: 'ddu',
    result: { rows: ['.....', '.....', '.....'], cursor: at(1, 0) }, ground: ' ', blots: [at(1, 1), at(1, 3)], blotsUntil: 2 },
  { key: '.', keycaps: ['.'], description: 'Repeat your last change.', instruction: 'Delete a row. Repeat to pull the shaft up.',
    rows: ['=====', '=====', ',,,,,'], cursor: at(0, 0), keys: 'dd.',
    result: { rows: [',,,,,'], cursor: at(0, 0) }, ground: ',' },
  { key: 'f', keycaps: ['f'], description: 'Jump to the next character you name.', instruction: 'The knot is a *, so f* jumps to it.',
    rows: ['==___=*'], cursor: at(0, 0), keys: 'f*', result: { rows: ['==___=*'], cursor: at(0, 6) }, ground: '=' },
  { key: '}', keycaps: ['{', '}'], description: '{ goes to the previous blank line; } to the next.', instruction: 'Jump to the next clearing, then back.',
    rows: ['', 'mmm', '', 'mmm'], cursor: at(0, 0), keys: '}{',
    result: { rows: ['', 'mmm', '', 'mmm'], cursor: at(0, 0) }, ground: '.' },
  { key: 'gg', keycaps: ['gg', 'G'], description: 'gg goes to the first line; G goes to the last.', instruction: 'Up to the lookout. Down to the forest floor.',
    rows: ['.....', '', '.....'], cursor: at(2, 0), keys: 'ggG',
    result: { rows: ['.....', '', '.....'], cursor: at(2, 0) }, ground: '.' },
  { key: '%', keycaps: ['%'], instruction: 'Jump to the gate’s matching partner.',
    rows: ['(.._..)'], cursor: at(0, 0), keys: '%', result: { rows: ['(.._..)'], cursor: at(0, 6) }, ground: '.' },
  { key: 'd', keycaps: ['d'], description: 'd deletes what the next move covers.', instruction: 'You stand past the pile. db deletes it, back to front.',
    rows: ['..ccc..'], cursor: at(0, 5), keys: 'db', result: { rows: ['....'], cursor: at(0, 2) }, ground: '.' },
  { key: 'y', keycaps: ['y', 'p'], description: 'y copies with a motion; p puts the copy after you.', instruction: 'Copy the oil. Move to the shelf. Put it down.',
    rows: ['ooo', '[]___'], cursor: at(0, 0), keys: 'ywjp',
    result: { rows: ['ooo', '[ooo]___'], cursor: at(1, 3) }, ground: '_' },
  { key: 'o', keycaps: ['o', '<Esc>'], description: 'o opens a row below and lets you type. Esc stops typing.', instruction: 'Add a row under wall: a door.',
    rows: ['wall'], cursor: at(0, 0), keys: 'odoor<Esc>', result: { rows: ['wall', 'door'], cursor: at(1, 3) }, ground: ' ', letters: true },
  { key: 'D', keycaps: ['D'], description: 'Delete from here to the end of the row.', instruction: 'Take the (no) away.',
    rows: ['paid (no)'], cursor: at(0, 4), keys: 'D', result: { rows: ['paid'], cursor: at(0, 3) }, ground: ' ', letters: true },
  { key: 'c', keycaps: ['c'], description: 'c deletes what the next move covers, then lets you type.', instruction: 'Change one word, then Esc.',
    rows: ['my boat'], cursor: at(0, 0), keys: 'cwour<Esc>', result: { rows: ['our boat'], cursor: at(0, 2) }, ground: ' ', letters: true },
  { key: 'C', keycaps: ['C'], description: 'C changes everything from here to the end of the row.', instruction: 'Sign it yourself, then Esc.',
    rows: ['by no one'], cursor: at(0, 3), keys: 'CTilde<Esc>', result: { rows: ['by Tilde'], cursor: at(0, 7) }, ground: ' ', letters: true },
  { key: 'P', keycaps: ['P'], description: 'P puts what you cut or copied before you; a row goes above.', instruction: 'Cut the last row, put it on top.',
    rows: ['two', 'one'], cursor: at(1, 0), keys: 'ddP', result: { rows: ['one', 'two'], cursor: at(0, 0) }, ground: ' ', letters: true },
  { key: 'yy', keycaps: ['yy'], description: 'yy copies the whole row; p puts the copy below.', instruction: 'One ferry, then another.',
    rows: ['ferry'], cursor: at(0, 0), keys: 'yyp', result: { rows: ['ferry', 'ferry'], cursor: at(1, 0) }, ground: ' ', letters: true },
  { key: 'i"', keycaps: ['i"'], description: 'After d, c or y: what is inside the quotes.', instruction: 'Change the name inside the quotes, then Esc.',
    rows: ['"no one"'], cursor: at(0, 3), keys: 'ci"me<Esc>', result: { rows: ['"me"'], cursor: at(0, 2) }, ground: ' ', letters: true },
  { key: 'V', keycaps: ['V'], description: 'V selects whole rows; moves add more, d deletes them.', instruction: 'Delete both drafts.',
    rows: ['draft', 'draft', 'final'], cursor: at(0, 0), keys: 'Vjd', result: { rows: ['final'], cursor: at(0, 0) }, ground: ' ', letters: true },
  { key: '<C-v>', keycaps: ['<C-v>'], description: 'Ctrl-v starts a block: moves stretch it, d deletes it.', instruction: 'Delete the first column of three rows.',
    rows: ['*ink', '*map', '*key'], cursor: at(0, 0), keys: '<C-v>jjd', result: { rows: ['ink', 'map', 'key'], cursor: at(0, 0) }, ground: ' ', letters: true },
];

interface LessonText { readonly does: string; readonly task: string }
const text = (does: string, task: string): LessonText => ({ does, task });
/** Lessons that play on the reference examples in `HELP_KEYS`: what the key does, then what to do in the example. */
const REFERENCE_LESSONS: Readonly<Record<string, LessonText>> = {
  e: text('Jump to the end of the word.', 'Go to the last letter of one.'),
  '0': text('Jump to the start of the row.', 'Go back to a.'),
  ':w': text('Save your place.', 'Type :w, then Enter.'),
  ':e!': text('Go back to the last place you saved.', 'Type :e!, then Enter.'),
  ':q': text('Leave a page you have not changed.', 'Type :q, then Enter.'),
  '<C-r>': text('Redo what u undid. Hold Ctrl and press r.', 'a was deleted, then u brought it back. Delete it again.'),
  '<Esc>': text('Stop typing, or cancel a half-typed command.', 'i starts typing. Esc stops it.'),
  i: text('Type before the letter you stand on.', 'Put an x before b, then Esc.'),
  a: text('Type after the letter you stand on.', 'Put an x after b, then Esc.'),
  A: text('Type at the end of the row.', 'Put an x at the end, then Esc.'),
  I: text('Type at the start of the row, after its spaces.', 'Put an x before a, then Esc.'),
  t: text('Jump to just before the character you name.', 'ta stops just before the next a.'),
  ';': text('Repeat your last f or t jump.', 'fb brought you to this b. Jump to the next one.'),
  ',': text('Repeat your last f or t jump, the other way.', 'Jump back to the first b.'),
  '<C-d>': text('Go down half a screen. Hold Ctrl and press d.', 'Go down to c.'),
  '<C-u>': text('Go up half a screen. Hold Ctrl and press u.', 'Go up to a.'),
  '"': text('Name the place that keeps your copy.', '"ayl copies one letter into the place called a.'),
  iw: text('After d, c or y: the word you stand on.', 'diw deletes the word. The space after it stays.'),
  aw: text('After d, c or y: the word and the space after it.', 'daw deletes both.'),
  'i(': text('After d, c or y: what is between ( and ).', 'di( deletes abc. The ( ) stay.'),
  'a(': text('After d, c or y: the ( ) and what is between them.', 'da( deletes it all.'),
  ib: text('Another way to type i(.', 'dib deletes abc. The ( ) stay.'),
  ab: text('Another way to type a(.', 'dab deletes it all, ( ) too.'),
  ip: text('After d, c or y: the block of rows you stand in.', 'A blank row ends a block. dip deletes abc, not the blank row.'),
  ap: text('After d, c or y: the block and the blank row after it.', 'dap deletes both.'),
  'i[': text('After d, c or y: what is between [ and ].', 'di[ deletes abc. The [ ] stay.'),
  'a[': text('After d, c or y: the [ ] and what is between them.', 'da[ deletes it all.'),
  'i{': text('After d, c or y: what is between { and }.', 'di{ deletes abc. The { } stay.'),
  'a{': text('After d, c or y: the { } and what is between them.', 'da{ deletes it all.'),
  iB: text('Another way to type i{.', 'diB deletes abc. The { } stay.'),
  aB: text('Another way to type a{.', 'daB deletes it all, { } too.'),
  it: text('After d, c or y: what is between two tags.', 'dit deletes abc. The tags <b> and </b> stay.'),
  at: text('After d, c or y: two tags and what is between them.', 'dat deletes it all.'),
  'a"': text('After d, c or y: the " " and what is between them.', 'da" deletes it all.'),
  "i'": text("After d, c or y: what is between ' and '.", "di' deletes abc. The ' ' stay."),
  "a'": text("After d, c or y: the ' ' and what is between them.", "da' deletes it all."),
  '/': text('Find a word ahead of you.', 'Type /two, then Enter.'),
  '?': text('Find a word behind you.', 'Type ?one, then Enter.'),
  n: text('Go to the next match of your last search.', 'You searched for a. Go to the next a.'),
  N: text('Go to the match before.', 'You searched for a. Go back to the a before.'),
  '*': text('Jump to the next copy of the word you stand on.', 'Go to the second one.'),
  '#': text('Jump to the copy before the word you stand on.', 'Go back to the first one.'),
  m: text('Mark this place with a letter.', 'ma marks it as a.'),
  '`': text('Jump back to a marked place.', 'b is marked as a. `a jumps to it.'),
  "'": text('Jump to the start of a marked row.', "This row is marked as a. 'a jumps to its start."),
  v: text('Start selecting. Each move selects more.', 'Select a and b.'),
};

/** Canonical page key for lessons which must be taught together. */
export function lessonKey(key: string): string {
  return AUTHORED_LESSONS.find(lesson => lesson.keycaps.includes(key))?.key ?? key;
}
export function lessonKeys(key: string): readonly string[] {
  return AUTHORED_LESSONS.find(lesson => lesson.key === lessonKey(key))?.keycaps ?? [key];
}
function marked(rows: readonly string[], cursor: Position): string {
  return rows.map((row, line) => line === cursor.line
    ? `${row.slice(0, cursor.col)}[${row[cursor.col] ?? ''}]${row.slice(cursor.col + 1)}` : row).join('\n');
}
export function lessonFor(entry: HelpKey): Lesson {
  const key = lessonKey(entry.key);
  const help = HELP_KEYS.find(item => item.key === key) ?? entry;
  const stageId = introducedAt[key] ?? 'margin';
  const stage = stages.find(item => item.stage.id === stageId);
  const authored = AUTHORED_LESSONS.find(item => item.key === key);
  if (authored) return {
    ...help, description: authored.description ?? help.description, stageId, world: stage?.stage.world ?? help.world, keycaps: authored.keycaps, instruction: authored.instruction,
    terrain: !authored.letters, ground: authored.ground, blots: authored.blots ?? [], result: authored.result,
    ...(authored.blotsUntil === undefined ? {} : { blotsUntil: authored.blotsUntil }),
    example: { before: marked(authored.rows, authored.cursor), after: marked(authored.result.rows, authored.result.cursor),
      keys: keySequence(authored.keys), setup: [] },
  };
  const words = REFERENCE_LESSONS[key];
  if (!words) throw new Error(`No lesson text for ${key}`);
  return { ...help, description: words.does, stageId, world: stage?.stage.world ?? help.world, keycaps: [key], instruction: words.task,
    terrain: false, ground: stage?.legend.tiles.find(tile => tile.kind === 'ground' && tile.walkable)?.char
      ?? stage?.legend.tiles.find(tile => tile.walkable)?.char ?? ' ', blots: [],
    // Reference results are checked against their marked help text in pageModel.test.ts.
    result: { rows: parseMarked(help.example.after).lines, cursor: parseMarked(help.example.after).cursor } };
}
export function notebookLessons(entries: readonly HelpKey[]): readonly Lesson[] {
  return [...new Map(entries.map(entry => { const lesson = lessonFor(entry); return [lesson.key, lesson]; })).values()];
}
