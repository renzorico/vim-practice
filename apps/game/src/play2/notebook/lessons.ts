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
  { key: 'dd', keycaps: ['dd', 'u'], description: 'dd deletes a whole row; u undoes the last change.', instruction: 'Wipe the row of Blots. Undo brings the ledge back.',
    rows: ['.....', '.....', '.....'], cursor: at(1, 0), keys: 'ddu',
    result: { rows: ['.....', '.....', '.....'], cursor: at(1, 0) }, ground: ' ', blots: [at(1, 1), at(1, 3)], blotsUntil: 2 },
  { key: '.', keycaps: ['.'], description: 'Repeat your last change.', instruction: 'Delete a row. Repeat to pull the shaft up.',
    rows: ['=====', '=====', ',,,,,'], cursor: at(0, 0), keys: 'dd.',
    result: { rows: [',,,,,'], cursor: at(0, 0) }, ground: ',' },
  { key: 'f', keycaps: ['f'], description: 'Jump to the next character you name.', instruction: 'The knot is a *, so f* jumps to it.',
    rows: ['==___=*'], cursor: at(0, 0), keys: 'f*', result: { rows: ['==___=*'], cursor: at(0, 6) }, ground: '=' },
  { key: '}', keycaps: ['{', '}'], description: '{ goes to the previous empty row; } to the next.', instruction: 'Jump to the next clearing, then back.',
    rows: ['', 'mmm', '', 'mmm'], cursor: at(0, 0), keys: '}{',
    result: { rows: ['', 'mmm', '', 'mmm'], cursor: at(0, 0) }, ground: '.' },
  { key: 'gg', keycaps: ['gg', 'G'], description: 'gg goes to the first row; G goes to the last.', instruction: 'Up to the lookout. Down to the forest floor.',
    rows: ['.....', '', '.....'], cursor: at(2, 0), keys: 'ggG',
    result: { rows: ['.....', '', '.....'], cursor: at(2, 0) }, ground: '.' },
  { key: '%', keycaps: ['%'], instruction: 'Jump to the gate’s matching partner.',
    rows: ['(.._..)'], cursor: at(0, 0), keys: '%', result: { rows: ['(.._..)'], cursor: at(0, 6) }, ground: '.' },
  { key: 'd', keycaps: ['d'], description: 'd deletes what the next move covers.', instruction: 'You stand past the pile. db deletes it, back to front.',
    rows: ['..ccc..'], cursor: at(0, 5), keys: 'db', result: { rows: ['....'], cursor: at(0, 2) }, ground: '.' },
  { key: 'y', keycaps: ['y', 'p'], description: 'y copies what the next move covers; p puts the copy after you.', instruction: 'Copy the oil. Move to the shelf. Put it down.',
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
  { key: ':s', keycaps: [':%s/'], description: ':%s/old/new/g replaces a word in every row.', instruction: 'Turn every oil into tea: type it all, then Enter.',
    rows: ['oil, oil', 'my oil'], cursor: at(0, 0), keys: ':%s/oil/tea/g<CR>', result: { rows: ['tea, tea', 'my tea'], cursor: at(1, 0) }, ground: ' ', letters: true },
  { key: '>', keycaps: ['>'], description: '> moves rows in: >> takes one row, >j takes two.', instruction: 'Both rows belong under menu. Move them in.',
    rows: ['menu:', 'tea', 'oil'], cursor: at(1, 0), keys: '>j', result: { rows: ['menu:', '  tea', '  oil'], cursor: at(1, 0) }, ground: ' ', letters: true },
  { key: 'gU', keycaps: ['gU'], description: 'gU turns to capitals what the next move covers.', instruction: 'Put this word in capitals: gU, then iw.',
    rows: ['stop here'], cursor: at(0, 1), keys: 'gUiw', result: { rows: ['STOP here'], cursor: at(0, 0) }, ground: ' ', letters: true },
  { key: 'J', keycaps: ['J'], description: 'J joins the next row to this one.', instruction: 'Make one row of the two.',
    rows: ['my', 'boat'], cursor: at(0, 0), keys: 'J', result: { rows: ['my boat'], cursor: at(0, 2) }, ground: ' ', letters: true },
  { key: '<C-a>', keycaps: ['<C-a>'], description: 'Add one to the number on this row. Hold Ctrl and press a.', instruction: 'Count page 9 up by one.',
    rows: ['page 9'], cursor: at(0, 0), keys: '<C-a>', result: { rows: ['page 10'], cursor: at(0, 6) }, ground: ' ', letters: true },
  { key: 'q', keycaps: ['q', '@'], description: 'qa keeps what you press under a, until q. @a presses it again.', instruction: 'Record a ; on the first row. Then @a puts one on the next.',
    rows: ['tea', 'oil', 'end'], cursor: at(0, 0), keys: 'qaA;<Esc>jq@a', result: { rows: ['tea;', 'oil;', 'end'], cursor: at(2, 2) }, ground: ' ', letters: true },
  { key: 'e', keycaps: ['e'], description: 'Jump to the end of the word.', instruction: 'Stones in a row are one word. Go to its last stone.',
    rows: ['ooo\t\too'], cursor: at(0, 0), keys: 'e', result: { rows: ['ooo\t\too'], cursor: at(0, 2) }, ground: ' ' },
  { key: '0', keycaps: ['0'], description: 'Jump to the start of the row.', instruction: 'Run back to the left end.',
    rows: ['_______'], cursor: at(0, 6), keys: '0', result: { rows: ['_______'], cursor: at(0, 0) }, ground: ' ' },
  { key: '<C-r>', keycaps: ['<C-r>'], description: 'Redo what u undid. Hold Ctrl and press r.', instruction: 'Delete the row, undo it, then redo it.',
    rows: ['.....', '.....', '.....'], cursor: at(1, 0), keys: 'ddu<C-r>', result: { rows: ['.....', '.....'], cursor: at(1, 0) }, ground: ' ' },
  { key: 't', keycaps: ['t'], description: 'Jump to just before the character you name.', instruction: 'The knot is a *, so t* stops one tile before it.',
    rows: ['==___=*'], cursor: at(0, 0), keys: 't*', result: { rows: ['==___=*'], cursor: at(0, 5) }, ground: '=' },
  { key: ';', keycaps: [';'], description: 'Repeat your last f or t jump.', instruction: 'f* jumps to the first knot. ; jumps to the next.',
    rows: ['==*__=*'], cursor: at(0, 0), keys: 'f*;', result: { rows: ['==*__=*'], cursor: at(0, 6) }, ground: '=' },
  { key: ',', keycaps: [','], description: 'Repeat your last f or t jump, the other way.', instruction: 'f* and ; take you two knots along. , goes back one.',
    rows: ['==*__=*'], cursor: at(0, 0), keys: 'f*;,', result: { rows: ['==*__=*'], cursor: at(0, 2) }, ground: '=' },
  { key: '<C-d>', keycaps: ['<C-d>'], description: 'Go down half a screen. Hold Ctrl and press d.', instruction: 'Drop to the lowest row in one move.',
    rows: ['.....', '.....', '.....'], cursor: at(0, 0), keys: '<C-d>', result: { rows: ['.....', '.....', '.....'], cursor: at(2, 0) }, ground: '.' },
  { key: '<C-u>', keycaps: ['<C-u>'], description: 'Go up half a screen. Hold Ctrl and press u.', instruction: 'Climb to the top row in one move.',
    rows: ['.....', '.....', '.....'], cursor: at(2, 0), keys: '<C-u>', result: { rows: ['.....', '.....', '.....'], cursor: at(0, 0) }, ground: '.' },
  { key: '"', keycaps: ['"'], description: 'Name a place to paste from. Place 0 keeps your copy.', instruction: 'Copy the oil, delete the nets, then "0p puts the oil down.',
    rows: ['ooo', 'nn', '[]'], cursor: at(0, 0), keys: 'ywjdwj"0p', result: { rows: ['ooo', '', '[ooo]'], cursor: at(2, 3) }, ground: '.' },
  { key: 'iw', keycaps: ['iw'], description: 'After d, c or y: the word you stand on.', instruction: 'diw deletes the dust. The gaps beside it stay.',
    rows: ['bb ddd bb'], cursor: at(0, 4), keys: 'diw', result: { rows: ['bb  bb'], cursor: at(0, 3) }, ground: ' ' },
  { key: 'aw', keycaps: ['aw'], description: 'After d, c or y: the word and the space after it.', instruction: 'daw deletes the dust and the gap after it.',
    rows: ['bb ddd bb'], cursor: at(0, 4), keys: 'daw', result: { rows: ['bb bb'], cursor: at(0, 3) }, ground: ' ' },
  { key: 'i(', keycaps: ['i('], description: 'After d, c or y: what is between ( and ).', instruction: 'di( deletes the chain. Its ( and ) stay.',
    rows: ['..(ccc)..'], cursor: at(0, 4), keys: 'di(', result: { rows: ['..()..'], cursor: at(0, 3) }, ground: '.' },
  { key: 'a(', keycaps: ['a('], description: 'After d, c or y: ( and ) and what is between them.', instruction: 'da( deletes the chain and both of its ends.',
    rows: ['..(ccc)..'], cursor: at(0, 4), keys: 'da(', result: { rows: ['....'], cursor: at(0, 2) }, ground: '.' },
  { key: 'ip', keycaps: ['ip'], description: 'After d, c or y: the paragraph you stand in.', instruction: 'An empty row ends a paragraph. dip leaves that row.',
    rows: ['aaaa', '', 'bbbb'], cursor: at(0, 0), keys: 'dip', result: { rows: ['', 'bbbb'], cursor: at(0, 0) }, ground: '=' },
  { key: 'ap', keycaps: ['ap'], description: 'After d, c or y: the paragraph and the empty row after it.', instruction: 'dap deletes the top shelf and the gap under it.',
    rows: ['aaaa', '', 'bbbb'], cursor: at(0, 0), keys: 'dap', result: { rows: ['bbbb'], cursor: at(0, 0) }, ground: '=' },
  { key: 'i[', keycaps: ['i['], description: 'After d, c or y: what is between [ and ].', instruction: 'di[ empties the lock. Its [ and ] stay.',
    rows: ['..[sss]..'], cursor: at(0, 4), keys: 'di[', result: { rows: ['..[]..'], cursor: at(0, 3) }, ground: '.' },
  { key: 'a[', keycaps: ['a['], description: 'After d, c or y: [ and ] and what is between them.', instruction: 'da[ deletes the whole lock.',
    rows: ['..[sss]..'], cursor: at(0, 4), keys: 'da[', result: { rows: ['....'], cursor: at(0, 2) }, ground: '.' },
  { key: 'i{', keycaps: ['i{'], description: 'After d, c or y: what is between { and }.', instruction: 'di{ deletes the wax. Its { and } stay.',
    rows: ['..{www}..'], cursor: at(0, 4), keys: 'di{', result: { rows: ['..{}..'], cursor: at(0, 3) }, ground: '.' },
  { key: 'a{', keycaps: ['a{'], description: 'After d, c or y: { and } and what is between them.', instruction: 'da{ deletes the whole seal.',
    rows: ['..{www}..'], cursor: at(0, 4), keys: 'da{', result: { rows: ['....'], cursor: at(0, 2) }, ground: '.' },
  { key: 'it', keycaps: ['it'], description: 'After d, c or y: what is between two tags.', instruction: '<k> and </k> are tags. dit deletes only what is between.',
    rows: ['.<k>ss</k>.'], cursor: at(0, 4), keys: 'dit', result: { rows: ['.<k></k>.'], cursor: at(0, 4) }, ground: '.' },
  { key: 'at', keycaps: ['at'], description: 'After d, c or y: two tags and what is between them.', instruction: '<k> and </k> are tags. dat deletes them too.',
    rows: ['.<k>ss</k>.'], cursor: at(0, 4), keys: 'dat', result: { rows: ['..'], cursor: at(0, 1) }, ground: '.' },
  { key: '/', keycaps: ['/'], description: 'Search ahead for the text you type.', instruction: 'The crystal is an x: type /x, then Enter.',
    rows: ['.....x.'], cursor: at(0, 0), keys: '/x<CR>', result: { rows: ['.....x.'], cursor: at(0, 5) }, ground: '.' },
  { key: '?', keycaps: ['?'], description: 'Search back for the text you type.', instruction: 'The crystal behind you is an x: type ?x, then Enter.',
    rows: ['.x.....'], cursor: at(0, 6), keys: '?x<CR>', result: { rows: ['.x.....'], cursor: at(0, 1) }, ground: '.' },
  { key: 'n', keycaps: ['n'], description: 'Go to the next match of your last search.', instruction: '/x finds the first crystal. n finds the next.',
    rows: ['..x...x'], cursor: at(0, 0), keys: '/x<CR>n', result: { rows: ['..x...x'], cursor: at(0, 6) }, ground: '.' },
  { key: 'm', keycaps: ['m'], description: 'Mark this place with a letter.', instruction: 'ma marks it as a. Later you can jump back to it.',
    rows: ['.......'], cursor: at(0, 2), keys: 'ma', result: { rows: ['.......'], cursor: at(0, 2) }, ground: '.' },
  { key: '`', keycaps: ['`'], description: 'Jump back to a marked place.', instruction: 'Mark this place with ma, leave with $, return with `a.',
    rows: ['.......'], cursor: at(0, 1), keys: 'ma$`a', result: { rows: ['.......'], cursor: at(0, 1) }, ground: '.' },
  { key: "'", keycaps: ["'"], description: 'Jump to the first text on a marked row.', instruction: "Mark with ma, step down, then 'a goes to its first text.",
    rows: ['.......', '.......'], cursor: at(0, 4), keys: "maj'a", result: { rows: ['.......', '.......'], cursor: at(0, 0) }, ground: '.' },
  { key: 'i', keycaps: ['i'], description: 'Type before the letter you stand on.', instruction: 'Type the missing d, then Esc.',
    rows: ['oor'], cursor: at(0, 0), keys: 'id<Esc>', result: { rows: ['door'], cursor: at(0, 0) }, ground: ' ', letters: true },
  { key: 'a', keycaps: ['a'], description: 'Type after the letter you stand on.', instruction: 'Type the missing r, then Esc.',
    rows: ['doo'], cursor: at(0, 2), keys: 'ar<Esc>', result: { rows: ['door'], cursor: at(0, 3) }, ground: ' ', letters: true },
  { key: 'A', keycaps: ['A'], description: 'Jump to the end of the row and type there.', instruction: 'Add an s to wall, then Esc.',
    rows: ['wall'], cursor: at(0, 0), keys: 'As<Esc>', result: { rows: ['walls'], cursor: at(0, 4) }, ground: ' ', letters: true },
  { key: 'a"', keycaps: ['a"'], description: 'After d, c or y: the quotes and what is inside them.', instruction: 'da" deletes "no" and the space after it.',
    rows: ['say "no" now'], cursor: at(0, 5), keys: 'da"', result: { rows: ['say now'], cursor: at(0, 4) }, ground: ' ', letters: true },
  { key: 'v', keycaps: ['v'], description: 'Start selecting. Each move selects more.', instruction: 'Select both x letters, then delete them.',
    rows: ['xxink'], cursor: at(0, 0), keys: 'vld', result: { rows: ['ink'], cursor: at(0, 0) }, ground: ' ', letters: true },
];

interface LessonText { readonly does: string; readonly task: string }
const text = (does: string, task: string): LessonText => ({ does, task });
/** Lessons that play on the reference examples in `HELP_KEYS`: what the key does, then what to do in the example. */
const REFERENCE_LESSONS: Readonly<Record<string, LessonText>> = {
  ':w': text('Save what you wrote.', 'Type :w, then Enter.'),
  ':e!': text('Go back to the start, or to the last safe place.', 'Type :e!, then Enter.'),
  ':q': text('Leave Vim. :wq saves first.', 'Type :q, then Enter.'),
  '<Esc>': text('Stop typing, or cancel a half-typed command.', 'i starts typing. Esc stops it.'),
  '^': text('Jump to the first letter of the row.', 'Jump to the o of old.'),
  W: text('Jump to the next word. Only spaces part the words.', 'Jump over old.red to the boat.'),
  B: text('Jump back to the start of a word. Only spaces part them.', 'Jump back to the start of old.red.'),
  E: text('Jump to the end of a word. Only spaces part them.', 'Jump to the end of old.red.'),
  F: text('Press F, then a letter: jump back onto that letter.', 'Jump back to the b of boat.'),
  T: text('Press T, then a letter: stop just after it, going back.', 'Stop just after the b of boat.'),
  O: text('Add a row above and type in it.', 'Add a row above, type new, then Esc.'),
  I: text('Type at the start of the row, after its spaces.', 'Put an x before a, then Esc.'),
  ib: text('Another way to type i(.', 'dib deletes abc. The ( ) stay.'),
  ab: text('Another way to type a(.', 'dab deletes it all, ( ) too.'),
  iB: text('Another way to type i{.', 'diB deletes abc. The { } stay.'),
  aB: text('Another way to type a{.', 'daB deletes it all, { } too.'),
  "i'": text("After d, c or y: what is between ' and '.", "di' deletes abc. The ' ' stay."),
  "a'": text("After d, c or y: the ' ' and what is between them.", "da' deletes it all."),
  '<': text('Move rows out: << takes one row, <j takes two.', 'This row stands too far in. Move it out.'),
  gu: text('Turn to small letters what the next move covers.', 'Take this word out of capitals: gu, then iw.'),
  '~': text('Switch one letter between small and capital.', 'Give lamp a capital.'),
  '<C-x>': text('Take one from the number on this row. Hold Ctrl and press x.', 'Count page 10 down by one.'),
  N: text('Repeat the last search the other way.', 'You searched for a. Go back to the a before.'),
  '*': text('Jump to the next copy of the word you stand on.', 'Go to the second one.'),
  '#': text('Jump to the copy before the word you stand on.', 'Go back to the first one.'),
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
