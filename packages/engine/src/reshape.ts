/**
 * Commands that reshape text without moving it: indent (`>` `<`), capitals (`gu` `gU` `g~` `~`),
 * count up and down (`<C-a>` `<C-x>`) and replace (`:s`). engine.ts wires them to keys.
 *
 * Indenting puts in two spaces per step (Neovim with `shiftwidth=2 expandtab`), as most projects do.
 */
import { applyTextEdits, offsetAt } from './edits.js';
import type { CommandOutcome, Range } from './modules.js';
import { failure, pushUndo, success } from './operators/operators.js';
import { advanceChars, charLengthAt, clamp, firstNonBlankCol, lastCol, lineAt } from './operators/text.js';
import type { EngineState, Position, TextEdit } from './types.js';

export type ReshapeOperator = '>' | '<' | 'gu' | 'gU' | 'g~';
const RESHAPE_OPERATORS: ReadonlySet<string> = new Set(['>', '<', 'gu', 'gU', 'g~']);
export const isReshapeOperator = (id: string): id is ReshapeOperator => RESHAPE_OPERATORS.has(id);

const SHIFT_WIDTH = 2;
const TAB_STOP = 8;

function moved(state: EngineState, cursor: Position): EngineState {
  return { ...state, cursor, desiredCol: cursor.col };
}

function indentColumns(indent: string): number {
  return [...indent].reduce((width, char) => char === '\t' ? width + TAB_STOP - width % TAB_STOP : width + 1, 0);
}

/** Last row an operator covers: a range that ends before the first letter of a row leaves that row out. */
function lastRow(range: Range): number {
  const stopsBefore = !range.linewise && !range.inclusive && range.end.col === 0 && range.end.line > range.start.line;
  return stopsBefore ? range.end.line - 1 : range.end.line;
}

/** Indents whole rows; empty rows stay empty. */
export function shiftRows(state: EngineState, range: Range, steps: number): EngineState {
  const edits: TextEdit[] = [];
  // Bottom up, so the offsets of the rows still to do stay true.
  for (let line = lastRow(range); line >= range.start.line; line -= 1) {
    const text = lineAt(state.lines, line);
    if (text === '') continue;
    const indent = /^[ \t]*/.exec(text)?.[0] ?? '';
    const width = Math.max(0, indentColumns(indent) + steps * SHIFT_WIDTH);
    const start = offsetAt(state.lines, { line, col: 0 });
    const plain = !indent.includes('\t');
    if (plain && width >= indent.length) edits.push({ start, removed: 0, inserted: ' '.repeat(width - indent.length) });
    else if (plain) edits.push({ start, removed: indent.length - width, inserted: '' });
    else edits.push({ start, removed: indent.length, inserted: ' '.repeat(width) });
  }
  const real = edits.filter(edit => edit.removed > 0 || edit.inserted !== '');
  const line = range.start.line;
  // Undo goes back to the first row that changed.
  const next = applyTextEdits(pushUndo(state, state.cursor.line === line ? state.cursor : { line, col: firstNonBlankCol(lineAt(state.lines, line)) }), real);
  const col = clamp(state.desiredCol, 0, lastCol(lineAt(next.lines, line)));
  return { ...next, cursor: { line, col } };
}

/** Letters whose other form JavaScript spells with two characters and Vim with one. */
const CAPITAL_OF: Readonly<Record<string, string>> = { ß: 'ẞ' };
const SMALL_OF: Readonly<Record<string, string>> = { İ: 'i' };
const small = (char: string): string => SMALL_OF[char] ?? char.toLowerCase();
const capital = (char: string): string => CAPITAL_OF[char] ?? char.toUpperCase();
const toggled = (char: string): string => char === small(char) ? capital(char) : small(char);
/** One letter for one letter, like Vim: a letter whose capital is two letters stays as it is. */
function recased(text: string, how: 'gu' | 'gU' | 'g~'): string {
  return [...text].map(char => {
    const next = how === 'gu' ? small(char) : how === 'gU' ? capital(char) : toggled(char);
    return next.length === char.length ? next : char;
  }).join('');
}

/** One edit per run of letters that really change. */
function recaseEdits(before: string, after: string, start: number): TextEdit[] {
  const edits: { start: number; removed: number; inserted: string }[] = [];
  let at = 0;
  for (const char of before) {
    const next = after.slice(at, at + char.length);
    const last = edits[edits.length - 1];
    if (next !== char && last !== undefined && last.start + last.removed === start + at) {
      last.removed += char.length;
      last.inserted += next;
    } else if (next !== char) edits.push({ start: start + at, removed: char.length, inserted: next });
    at += char.length;
  }
  return edits;
}

function recase(state: EngineState, range: Range, how: 'gu' | 'gU' | 'g~'): EngineState {
  // Undo goes back to the first letter that changed, or stays in its column when whole rows did.
  const undoAt = range.linewise && state.cursor.line === range.start.line ? state.cursor : range.start;
  const last = lastRow(range);
  const endCol = range.linewise || last < range.end.line ? lineAt(state.lines, last).length
    : range.inclusive ? range.end.col + Math.max(1, charLengthAt(lineAt(state.lines, last), range.end.col)) : range.end.col;
  const start = offsetAt(state.lines, { line: range.start.line, col: range.linewise ? 0 : range.start.col });
  const end = offsetAt(state.lines, { line: last, col: Math.min(endCol, lineAt(state.lines, last).length) });
  const text = state.lines.join('\n').slice(start, end);
  const next = applyTextEdits(pushUndo(state, undoAt), recaseEdits(text, recased(text, how), start));
  const col = clamp(range.start.col, 0, lastCol(lineAt(next.lines, range.start.line)));
  return moved(next, { line: range.start.line, col });
}

export function reshape(state: EngineState, operator: ReshapeOperator, range: Range): CommandOutcome {
  if (operator === '>') return success(shiftRows(state, range, 1));
  if (operator === '<') return success(shiftRows(state, range, -1));
  return success(recase(state, range, operator));
}

/** `~`: switch between small and capital, and step to the right. */
export function toggleCase(state: EngineState, count: number): CommandOutcome {
  const text = lineAt(state.lines, state.cursor.line);
  if (text === '') return failure(state, 'No letter here');
  const end = advanceChars(text, state.cursor.col, Math.max(1, count));
  const letters = text.slice(state.cursor.col, end);
  const next = applyTextEdits(pushUndo(state), recaseEdits(letters, recased(letters, 'g~'), offsetAt(state.lines, state.cursor)));
  return success(moved(next, { line: state.cursor.line, col: Math.min(end, lastCol(lineAt(next.lines, state.cursor.line))) }));
}

/** `<C-a>` and `<C-x>`: add to the number under the cursor, or to the next one on the row. */
export function addToNumber(state: EngineState, amount: number): CommandOutcome {
  const text = lineAt(state.lines, state.cursor.line);
  const found = [...text.matchAll(/0[xX][0-9a-fA-F]+|0[bB][01]+|-?\d+/g)].find(match => match.index + match[0].length > state.cursor.col);
  if (found === undefined) return failure(state, 'No number on this row');
  const [written] = found;
  if (/^0[xXbB]/.test(written)) return failure(state, 'Only plain numbers can be counted up or down here');
  const digits = written.replace('-', '');
  const sum = Number(written) + amount;
  if (!Number.isSafeInteger(sum)) return failure(state, 'This number is too large');
  // Vim keeps the zeros in front: 007 counts up to 008.
  const size = digits.length > 1 && digits.startsWith('0') ? digits.length : 1;
  const inserted = (sum < 0 ? '-' : '') + String(Math.abs(sum)).padStart(size, '0');
  const next = applyTextEdits(pushUndo(state), [{ start: offsetAt(state.lines, { line: state.cursor.line, col: found.index }), removed: written.length, inserted }]);
  return success(moved(next, { line: state.cursor.line, col: found.index + inserted.length - 1 }));
}

// ---------------------------------------------------------------------------
// :s
// ---------------------------------------------------------------------------

const ADDRESS = String.raw`(?:\d+|\.|\$|'[a-z<>])`;
const SUBSTITUTE = new RegExp(String.raw`^(%|${ADDRESS}(?:,${ADDRESS})?)?\s*s(?:ubstitute)?([/#|])(.*)$`, 'u');
/** Letters with a meaning of their own in a Vim pattern. Search here is for plain text, so they need a backslash. */
const SPECIAL_IN_PATTERN = new Set(['.', '*', '[', '^', '$', '~']);
const SPECIAL_IN_REPLACEMENT = new Set(['&', '~']);

export interface Substitution {
  readonly from: number;
  readonly to: number;
  /** Empty: use the last search. */
  readonly pattern: string;
  readonly replacement: string;
  readonly everyMatch: boolean;
}

/** Splits at the separator, except where a backslash protects it. */
function splitParts(text: string, separator: string): string[] {
  const parts = [''];
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index] ?? '';
    if (char === '\\' && index + 1 < text.length) {
      const next = text[index + 1] ?? '';
      parts[parts.length - 1] += next === separator ? next : char + next;
      index += 1;
    } else if (char === separator && parts.length < 3) parts.push('');
    else parts[parts.length - 1] += char;
  }
  return parts;
}

/** The plain text a pattern stands for; null when it uses more of Vim's pattern language than this engine has. */
function plainText(part: string, special: ReadonlySet<string>, wordEdges: boolean): string | null {
  let text = '';
  for (let index = 0; index < part.length; index += 1) {
    const char = part[index] ?? '';
    if (special.has(char)) return null;
    if (char !== '\\') { text += char; continue; }
    const next = part[index + 1];
    if (next === undefined) return null;
    if (wordEdges && (next === '<' || next === '>')) text += char + next;
    else if (special.has(next) || next === '\\' || next === '/') text += next;
    else return null;
    index += 1;
  }
  return text;
}

function addressRow(state: EngineState, address: string): number | null {
  if (address === '.') return state.cursor.line;
  if (address === '$') return state.lines.length - 1;
  if (address.startsWith("'")) return state.marks[address.slice(1)]?.line ?? null;
  return Math.max(0, Number(address) - 1);
}

export const isSubstitute = (command: string): boolean => SUBSTITUTE.test(command);

/** Reads `[range]s/old/new/[g]`, or says why it cannot. */
export function parseSubstitute(state: EngineState, command: string): Substitution | { readonly problem: string } {
  const match = SUBSTITUTE.exec(command);
  if (match === null) return { problem: `E492: Not an editor command: ${command}` };
  const [, range = '.', separator = '/', rest = ''] = match;
  const [oldText = '', newText = '', flags = ''] = splitParts(rest, separator);
  const pattern = plainText(oldText, SPECIAL_IN_PATTERN, true);
  const replacement = plainText(newText, SPECIAL_IN_REPLACEMENT, false);
  if (pattern === null) return { problem: 'To find . * [ ^ $ or ~ itself, put a \\ in front of it' };
  if (replacement === null) return { problem: 'To write & or ~ itself, put a \\ in front of it' };
  if (!/^g?$/u.test(flags.trim())) return { problem: `E488: Trailing characters: ${flags}` };
  const [first = '', second = first] = range === '%' ? ['1', '$'] : range.split(',');
  const from = addressRow(state, first);
  const to = addressRow(state, second);
  if (from === null || to === null) return { problem: 'E20: Mark not set' };
  if (from > to) return { problem: 'E493: Backwards range given' };
  if (to >= state.lines.length) return { problem: 'E16: Invalid range' };
  return { from, to, pattern, replacement, everyMatch: flags.trim() === 'g' };
}

/** Where a plain or `\<whole\>` pattern stands in a row, left to right, without overlaps. */
function matchesIn(text: string, pattern: string, everyMatch: boolean): { readonly at: number; readonly length: number }[] {
  const startsWord = pattern.startsWith('\\<');
  const endsWord = pattern.endsWith('\\>');
  const needle = pattern.slice(startsWord ? 2 : 0, endsWord ? -2 : undefined);
  const inWord = (index: number): boolean => /[\p{L}\p{N}_]/u.test(text[index] ?? '');
  const found: { at: number; length: number }[] = [];
  if (needle === '') return found;
  for (let at = text.indexOf(needle); at !== -1;) {
    const fits = !(startsWord && inWord(at - 1)) && !(endsWord && inWord(at + needle.length));
    if (fits) found.push({ at, length: needle.length });
    if (fits && !everyMatch) break;
    at = text.indexOf(needle, fits ? at + needle.length : at + 1);
  }
  return found;
}

export function substitute(state: EngineState, order: Substitution): CommandOutcome {
  const pattern = order.pattern || state.lastSearch?.pattern;
  if (!pattern) return { state, error: { code: 'no-previous-search', message: 'E35: No previous regular expression' } };
  const searched: EngineState = { ...state, lastSearch: { pattern, forward: state.lastSearch?.forward ?? true } };
  const edits: TextEdit[] = [];
  let first: number | null = null;
  let last = order.from;
  let grown = 0;
  for (let line = order.from; line <= order.to; line += 1) {
    const rowStart = offsetAt(state.lines, { line, col: 0 });
    for (const { at, length } of matchesIn(lineAt(state.lines, line), pattern, order.everyMatch)) {
      edits.push({ start: rowStart + at + grown, removed: length, inserted: order.replacement });
      grown += order.replacement.length - length;
      first ??= line;
      last = line;
    }
  }
  if (first === null) return { state: searched, error: { code: 'pattern-not-found', message: `E486: Pattern not found: ${pattern}` } };
  // Undo goes back to the first row that changed.
  const next = applyTextEdits(pushUndo(searched, { line: first, col: 0 }), edits);
  return success(moved(next, { line: last, col: firstNonBlankCol(lineAt(next.lines, last)) }));
}
