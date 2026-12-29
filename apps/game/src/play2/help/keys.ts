import type { Key } from '@escape/engine';
import type { WorldId } from '@escape/world';

export interface HelpKey {
  readonly key: string;
  readonly description: string;
  readonly world: WorldId;
  readonly example: { readonly before: string; readonly after: string; readonly keys: readonly Key[]; readonly setup: readonly Key[]; readonly initial?: string };
}
export const keySequence = (text: string): readonly Key[] => text.match(/<[^>]+>|./g) ?? [];
interface Before { readonly setup: string; readonly initial: string }
/** Real words on both sides: the tests type every example into the engine. */
function entry(world: WorldId, key: string, description: string, before: string, after: string, typed = key, first?: Before): HelpKey {
  return { world, key, description, example: { before, after, keys: keySequence(typed), setup: keySequence(first?.setup ?? ''),
    ...(first && first.initial !== before ? { initial: first.initial } : {}) } };
}
const margin = entry.bind(null, 'margin');
const low = entry.bind(null, 'lowlands');
const quarry = entry.bind(null, 'quarry');
const wood = entry.bind(null, 'wordwood');
const port = entry.bind(null, 'copper-port');
const library = entry.bind(null, 'library');
const echo = entry.bind(null, 'echo-caves');

/** What stands after d, c or y. The short names (ib, iB) and i' keep the example their lesson talks about. */
const OBJECTS: readonly (readonly [key: string, what: string, before: string, after: string])[] = [
  ['iw', 'this word', '[o]ld boat', '[ ]boat'],
  ['aw', 'this word and the space next to it', '[o]ld boat', '[b]oat'],
  ['i(', 'what is between ( and )', '([o]il)', '([)]'],
  ['a(', 'the ( ) and what is between them', '([o]il)', '[]'],
  ['ib', 'the same as i(', '([a]bc)', '([)]'],
  ['ab', 'the same as a(', '([a]bc)', '[]'],
  ['ip', 'these rows, up to the next empty row', '[o]il\n\nrope', '[]\nrope'],
  ['ap', 'these rows and the empty row below', '[o]il\n\nrope', '[r]ope'],
  ['i[', 'what is between [ and ]', '[[o]il]', '[[]]'],
  ['a[', 'the [ ] and what is between them', '[[o]il]', '[]'],
  ['i{', 'what is between { and }', '{[o]il}', '{[}]'],
  ['a{', 'the { } and what is between them', '{[o]il}', '[]'],
  ['iB', 'the same as i{', '{[a]bc}', '{[}]'],
  ['aB', 'the same as a{', '{[a]bc}', '[]'],
  ['it', 'what is between two tags', '<b>[o]il</b>', '<b>[<]/b>'],
  ['at', 'the two tags and what is between them', '<b>[o]il</b>', '[]'],
  ['i"', 'what is between the quotes', '"[o]il"', '"["]'],
  ['a"', 'the quotes and what is between them', '"[o]il"', '[]'],
  ["i'", "what is between ' and '", "'[a]bc'", "'[']"],
  ["a'", "the ' ' and what is between them", "'[a]bc'", '[]'],
];

export const HELP_KEYS: readonly HelpKey[] = [
  margin('h', 'Move left.', 'lam[p]', 'la[m]p'),
  margin('j', 'Move down.', '[l]amp\nboat', 'lamp\n[b]oat'),
  margin('k', 'Move up.', 'lamp\n[b]oat', '[l]amp\nboat'),
  margin('l', 'Move right.', '[l]amp', 'l[a]mp'),
  margin('3l', 'A number first repeats the move that many times.', '[l]ighthouse', 'lig[h]thouse'),
  low('w', 'Jump to the start of the next word.', '[o]ld red boat', 'old [r]ed boat'),
  low('b', 'Jump back to the start of a word.', 'old [r]ed boat', '[o]ld red boat'),
  low('e', 'Jump to the end of a word.', '[o]ld red boat', 'ol[d] red boat'),
  low('0', 'Jump to the start of the row.', 'old red boa[t]', '[o]ld red boat'),
  low('$', 'Jump to the end of the row.', '[o]ld red boat', 'old red boa[t]'),
  low('^', 'Jump to the first letter of the row.', '  old boa[t]', '  [o]ld boat'),
  low('W', 'Jump to the next word. Only spaces part the words.', '[o]ld.red boat', 'old.red [b]oat'),
  low('B', 'Jump back to the start of a word. Only spaces part them.', 'old.red [b]oat', '[o]ld.red boat'),
  low('E', 'Jump to the end of a word. Only spaces part them.', '[o]ld.red boat', 'old.re[d] boat'),
  low(':w', 'Save what you wrote on a page.', '[a]bc', '[a]bc', ':w<CR>'),
  quarry('x', 'Delete the letter you stand on.', 'la[a]mp', 'la[m]p'),
  quarry('r', 'Change one letter: press r, then the new letter.', '[c]oat', '[b]oat', 'rb'),
  quarry('dd', 'Delete the whole row.', '[o]ld row\nnew row', '[n]ew row'),
  quarry('u', 'Undo: take back your last change.', '[a]mp', '[l]amp', 'u', { setup: 'x', initial: '[l]amp' }),
  quarry('<C-r>', 'Redo what you undid. Hold Ctrl and press r.', '[l]amp', '[a]mp', '<C-r>', { setup: 'xu', initial: '[l]amp' }),
  quarry('.', 'Do your last change again.', '[x]lamp', '[l]amp', '.', { setup: 'x', initial: '[x]xlamp' }),
  quarry(':e!', 'Go back to the start, or to the last safe place.', '[a]bc', '[a]bc', ':e!<CR>'),
  quarry('o', 'Add a row below and type in it.', '[o]ld row', 'old row\nne[w]', 'onew<Esc>'),
  quarry('D', 'Delete from here to the end of the row.', 'lamp[ ]oil', 'lam[p]'),
  low('i', 'Type before the letter you stand on.', 'b[a]t', 'b[o]at', 'io<Esc>'),
  quarry('a', 'Type after the letter you stand on.', '[b]at', 'b[o]at', 'ao<Esc>'),
  low('A', 'Type at the end of the row.', '[l]amp', 'lamp[s]', 'As<Esc>'),
  low('I', 'Type at the start of the row, after its spaces.', '  a[b]c', '  [x]abc', 'Ix<Esc>'),
  low('<Esc>', 'Stop typing, or cancel a half-typed command.', '[a]bc', '[a]bc', 'i<Esc>'),
  low(':q', 'Leave Vim. :wq saves first; :q! throws your changes away.', '[a]bc', '[a]bc', ':q<CR>'),
  wood('f', 'Press f, then a letter: jump onto that letter.', '[t]he boat', 'the [b]oat', 'fb'),
  wood('t', 'Press t, then a letter: stop just before it.', '[t]he boat', 'the[ ]boat', 'tb'),
  wood('F', 'Press F, then a letter: jump back onto that letter.', 'the boa[t]', 'the [b]oat', 'Fb'),
  wood('T', 'Press T, then a letter: stop just after it, going back.', 'the boa[t]', 'the b[o]at', 'Tb'),
  wood(';', 'Repeat your last f or t jump.', 'l[o]ok out', 'lo[o]k out', ';', { setup: 'fo', initial: '[l]ook out' }),
  wood(',', 'Repeat your last f or t jump, backwards.', 'lo[o]k out', 'l[o]ok out', ',', { setup: 'fo;', initial: '[l]ook out' }),
  wood('{', 'Jump up to the empty row above.', 'lamp\n\n[b]oat', 'lamp\n[]\nboat'),
  wood('}', 'Jump down to the empty row below.', '[l]amp\n\nboat', 'lamp\n[]\nboat'),
  wood('gg', 'Jump to the first row.', 'lamp\n[b]oat', '[l]amp\nboat'),
  wood('G', 'Jump to the last row.', '[l]amp\nboat', 'lamp\n[b]oat'),
  wood('%', 'Jump from a bracket to its partner.', '[(]old)', '(old[)]'),
  wood('<C-d>', 'Jump down half a screen. Hold Ctrl and press d.', '[o]ne\ntwo\nthree', 'one\ntwo\n[t]hree'),
  wood('<C-u>', 'Jump up half a screen. Hold Ctrl and press u.', 'one\ntwo\n[t]hree', '[o]ne\ntwo\nthree'),
  port('d', 'Delete. Then say how much: dw deletes a word.', '[o]ld boat', '[b]oat', 'dw'),
  port('y', 'Copy. Then say how much: yw copies a word.', '[o]ld boat', '[o]ld boat', 'yw'),
  port('p', 'Put down what you copied or deleted, after the cursor.', 'l[o]k', 'lo[o]k', 'p', { setup: 'yl', initial: 'l[o]k' }),
  port('"', 'Copy into a box with a letter: "ayw puts a word in box a.', '[o]ld boat', '[o]ld boat', '"ayw'),
  port('O', 'Add a row above and type in it.', '[o]ld row', 'ne[w]\nold row', 'Onew<Esc>'),
  port('c', 'Delete, then type instead: cw changes a word.', '[o]ld boat', 'ne[w] boat', 'cwnew<Esc>'),
  port('C', 'Type instead of the rest of the row.', 'old [b]oat', 'old lam[p]', 'Clamp<Esc>'),
  port('P', 'Put down what you copied or deleted, before the cursor.', 'l[o]k', 'l[o]ok', 'P', { setup: 'yl', initial: 'l[o]k' }),
  port('yy', 'Copy the whole row.', '[o]ld boat', '[o]ld boat'),
  ...OBJECTS.map(([key, what, before, after]) => library(key, `After d, c or y: ${what}.`, before, after, `d${key}`)),
  echo('/', 'Find text: press /, type it, then Enter.', '[o]ld boat', 'old [b]oat', '/boat<CR>'),
  echo('?', 'Find text behind you: press ?, type it, then Enter.', 'old [b]oat', '[o]ld boat', '?old<CR>'),
  echo('n', 'Go to the next place your search found.', 'a [a] a', 'a a [a]', 'n', { setup: '/a<CR>', initial: '[a] a a' }),
  echo('N', 'Go to the place your search found before.', 'a [a] a', '[a] a a', 'N', { setup: '/a<CR>', initial: '[a] a a' }),
  echo('*', 'Jump to the next copy of the word you stand on.', '[o]ne one', 'one [o]ne'),
  echo('#', 'Jump to the copy before the word you stand on.', 'one [o]ne', '[o]ne one'),
  echo('m', 'Mark this place with a letter: ma marks it a.', 'l[a]mp', 'l[a]mp', 'ma'),
  echo('`', 'Press `, then the letter: back to that exact place.', 'la[m]p', 'l[a]mp', '`a', { setup: 'mal', initial: 'l[a]mp' }),
  echo("'", "Press ', then the letter: back to that row.", 'la[m]p', '[l]amp', "'a", { setup: 'mal', initial: 'l[a]mp' }),
  echo('v', 'Select letters. Each move selects more.', '[l]amp', 'l[a]mp', 'vl'),
  echo('V', 'Select whole rows. Each move selects more.', '[l]amp', '[l]amp'),
  echo('<C-v>', 'Select a block. Hold Ctrl and press v.', '[l]amp', '[l]amp'),
  echo(':s', 'Replace a word in the whole file: :%s/old/new/g, then Enter.', '[o]il, oil\noil', 'tea, tea\n[t]ea', ':%s/oil/tea/g<CR>'),
  echo('>', 'Move rows in. Then say how many: >> for one row, >j for two.', '[o]il', '[ ] oil', '>>'),
  echo('<', 'Move rows out: << for this row, <j for two.', '  [o]il', 'oi[l]', '<<'),
  echo('gU', 'Turn to capitals. Then say how much: gUiw for this word.', 'l[a]mp', '[L]AMP', 'gUiw'),
  echo('gu', 'Turn to small letters. Then say how much: guiw for a word.', 'L[A]MP', '[l]amp', 'guiw'),
  echo('~', 'Switch one letter between small and capital.', '[l]amp', 'L[a]mp'),
  echo('J', 'Join the next row to this one.', '[o]ld\nboat', 'old[ ]boat'),
  echo('<C-a>', 'Add one to the number on this row. Hold Ctrl and press a.', '[p]age 9', 'page 1[0]'),
  echo('<C-x>', 'Take one from the number on this row. Hold Ctrl and press x.', '[p]age 10', 'page [9]'),
  echo('q', 'Record your keys under a letter: qa starts, q stops.', '[o]il', 'oil[;]', 'qaA;<Esc>q'),
  echo('@', 'Press the keys kept under a again: @a, or 5@a. @@ repeats.', 'tea;\noi[l]', 'tea;\noil[;]', '@a', { setup: 'qaA;<Esc>jq', initial: '[t]ea\noil' }),
];

/** Footer examples name arguments; the reference groups them under their command. */
export function referenceKey(key: string): string {
  if (key.startsWith('Ctrl-')) return `<C-${key.slice(5)}>`;
  if (HELP_KEYS.some(entry => entry.key === key)) return key;
  if (/^\d*@/.test(key)) return '@';
  if (/^\d+[a-z]/.test(key)) return key === '3l' ? key : key.replace(/^\d+/, '').slice(0, 1);
  if (key.startsWith('"')) return '"';
  if (key.startsWith('`') || key.startsWith("'")) return key[0] ?? key;
  if (key.startsWith('m')) return 'm';
  if (key.startsWith('$c')) return 'c';
  if (/^[dcy]/.test(key)) return key.slice(1).replace(/^\d+/, '').startsWith('a') || key.slice(1).startsWith('i') ? key.slice(1).replace(/^\d+/, '') : key[0] ?? key;
  return key[0] ?? key;
}
