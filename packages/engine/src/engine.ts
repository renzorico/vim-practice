import { blockCommand, finishBlockInsert } from './block.js';
import { isTextObject, textObjectRange, visualTextObjectRange } from './textobjects.js';
import { applyTextEdits, editsSince, movedMarks, offsetAt } from './edits.js';
/**
 * Engine.step: turns one key into a new state by wiring the Phase 1 modules together.
 *
 * Normal-mode keys accumulate in state.pendingKeys until they form a complete command:
 *   [count] ["x] [count] command
 *   [count] ["x] [count] operator [count] (motion | same operator)
 * Each module stays ignorant of the others; this file is the only place that knows them all.
 */
import { enterCommandLine, enterInsert, enterVisual, exitToNormal, handleCommandLineKey, handleInsertKey } from './modes/index.js';
import { findPattern, motions, setMark } from './motions/index.js';
import { END_OF_LINE_COL } from './motions/text.js';
import { charLengthAt } from './operators/text.js';
import { operators, pushUndo, simpleCommands } from './operators/index.js';
import { addToNumber, isReshapeOperator, reshape, shiftRows, toggleCase } from './reshape.js';
import { isMacroRegister, keysOf, startRecording, stopRecording } from './macros.js';
import { createInitialState } from './state.js';
import type { ModeDeps, MotionResult, Range } from './modules.js';
import type {
  CommandKind, CommandRecord, Engine, EngineError, EngineOptions, EngineState, Key, Position, StepResult, TextEdit,
} from './types.js';

const DEPS: ModeDeps = { findPattern, pushUndo };
const OPERATOR_KEYS = new Set(['d', 'c', 'y']);
/** Second key of the operators that start with g. */
const CASE_KEYS = new Set(['u', 'U', '~']);
/** Reshaping commands without a motion. `s` and `S` are short for `cl` and `cc`. */
const RESHAPE_COMMANDS = new Set(['~', '<C-a>', '<C-x>', 's', 'S']);
/** What `u`, `U` and `~` mean over a selection. */
const VISUAL_CASE: Readonly<Record<string, 'gu' | 'gU' | 'g~'>> = { u: 'gu', U: 'gU', '~': 'g~' };
const INSERT_KEYS = new Set(['i', 'a', 'I', 'A', 'o', 'O']);
/** Simple commands that change the buffer, so '.' can repeat them. */
const CHANGE_COMMANDS = new Set(['x', 'X', 'r', 'p', 'P', 'D', 'C', 'J']);
const MAX_COUNT = 99_999;
/** A macro that calls itself and never fails would run for ever; Vim waits for Ctrl-C, the engine stops here. */
const MAX_MACRO_KEYS = 20_000;
/** Letters on a page. More than any stage needs; past it, a count or a macro would freeze the browser. */
const MAX_TEXT = 100_000;
const DEFAULT_WINDOW_HEIGHT = 28;
const SCROLL_COMMANDS = new Set(['<C-d>', '<C-u>']);

type Parsed =
  | { readonly kind: 'incomplete' }
  | { readonly kind: 'invalid' }
  | {
      readonly kind: 'command';
      readonly register: string | null;
      readonly count: number | null;
      readonly id: string;
      readonly arg: string | null;
      readonly operator: string | null;
      readonly operatorCount: number | null;
    };

const INCOMPLETE: Parsed = { kind: 'incomplete' };
const INVALID: Parsed = { kind: 'invalid' };

function readCount(keys: readonly Key[], start: number): { count: number | null; next: number } {
  let index = start;
  let digits = '';
  while (index < keys.length) {
    const key = keys[index] ?? '';
    const isDigit = /^[0-9]$/.test(key) && (digits !== '' || key !== '0');
    if (!isDigit) break;
    digits += key;
    index += 1;
  }
  return { count: digits === '' ? null : Math.min(Number(digits), MAX_COUNT), next: index };
}

/** Parses a motion id (+ arg) starting at `index`. */
function parseMotion(keys: readonly Key[], index: number): { id: string; arg: string | null } | 'incomplete' | 'invalid' {
  const first = keys[index];
  if (first === undefined) return 'incomplete';
  let id = first;
  let next = index + 1;
  if (first === 'g') {
    const second = keys[next];
    if (second === undefined) return 'incomplete';
    id = `g${second}`;
    next += 1;
  }
  const spec = motions[id];
  if (spec === undefined) return 'invalid';
  if (!spec.needsArg) return { id, arg: null };
  const arg = keys[next];
  return arg === undefined ? 'incomplete' : { id, arg };
}

/** The operator at `index`: `d`, `>` or a pair such as `gU`. */
function readOperator(keys: readonly Key[], index: number): { readonly operator: string; readonly next: number } | null {
  const key = keys[index] ?? '';
  if (OPERATOR_KEYS.has(key) || isReshapeOperator(key)) return { operator: key, next: index + 1 };
  const second = keys[index + 1] ?? '';
  return key === 'g' && CASE_KEYS.has(second) ? { operator: key + second, next: index + 2 } : null;
}

function readCommandPrefix(keys: readonly Key[]): { register: string | null; count: number | null; next: number } | null {
  const leading = readCount(keys, 0);
  if (keys[leading.next] !== '"') return { register: null, ...leading };
  const register = keys[leading.next + 1];
  if (register === undefined) return null;
  const trailing = readCount(keys, leading.next + 2);
  const count = leading.count === null && trailing.count === null ? null
    : Math.min((leading.count ?? 1) * (trailing.count ?? 1), MAX_COUNT);
  return { register, count, next: trailing.next };
}


export function parseNormal(keys: readonly Key[]): Parsed {
  const prefix = readCommandPrefix(keys);
  if (prefix === null) return INCOMPLETE;
  const { register, count, next: index } = prefix;
  const key = keys[index];
  if (key === undefined) return INCOMPLETE;
  const base = { register, count, arg: null, operator: null, operatorCount: null } as const;

  const read = readOperator(keys, index);
  if (read !== null) {
    const { operator } = read;
    const inner = readCount(keys, read.next);
    const motionKey = keys[inner.next];
    if (motionKey === undefined) return INCOMPLETE;
    // `dd`, `>>`, and for the pairs both `gUU` and `gUgU`: whole rows.
    const again = readOperator(keys, inner.next)?.operator === operator;
    if (again || (operator.length === 2 && motionKey === operator[1])) return { kind: 'command', ...base, id: `${operator}${operator}`, operator, operatorCount: inner.count };
    if (motionKey === 'i' || motionKey === 'a') {
      const object = keys[inner.next + 1];
      if (object === undefined) return INCOMPLETE;
      const id = motionKey + object;
      return isTextObject(id) ? { kind: 'command', ...base, id, operator, operatorCount: inner.count } : INVALID;
    }
    if (motionKey === '/' || motionKey === '?') {
      const arg = typedSearch(keys.slice(inner.next + 1).filter(typed => typed !== '<CR>'));
      if (arg === null) return INVALID;
      if (keys[keys.length - 1] !== '<CR>') return INCOMPLETE;
      return { kind: 'command', ...base, id: motionKey, arg, operator, operatorCount: inner.count };
    }
    const motion = parseMotion(keys, inner.next);
    if (motion === 'incomplete') return INCOMPLETE;
    if (motion === 'invalid') return INVALID;
    return { kind: 'command', ...base, id: motion.id, arg: motion.arg, operator, operatorCount: inner.count };
  }
  if (key === 'Z' || key === 'm') {
    const arg = keys[index + 1];
    if (arg === undefined) return INCOMPLETE;
    if (key === 'Z') return arg === 'Z' || arg === 'Q' ? { kind: 'command', ...base, id: `Z${arg}` } : INVALID;
    return { kind: 'command', ...base, id: 'm', arg };
  }
  if (key === 'q' || key === '@') {
    const arg = keys[index + 1];
    if (arg === undefined) return INCOMPLETE;
    return isMacroRegister(arg) || (key === '@' && arg === '@') ? { kind: 'command', ...base, id: key, arg } : INVALID;
  }
  const simple = simpleCommands[key];
  if (simple !== undefined) {
    if (!simple.needsArg) return { kind: 'command', ...base, id: key };
    const arg = keys[index + 1];
    return arg === undefined ? INCOMPLETE : { kind: 'command', ...base, id: key, arg };
  }
  if (SCROLL_COMMANDS.has(key) || RESHAPE_COMMANDS.has(key)) return { kind: 'command', ...base, id: key };
  if (INSERT_KEYS.has(key) || ['v', 'V', '<C-v>', ':', '/', '?', '.', '<Esc>'].includes(key)) {
    return { kind: 'command', ...base, id: key };
  }
  const motion = parseMotion(keys, index);
  if (motion === 'incomplete') return INCOMPLETE;
  if (motion === 'invalid') return INVALID;
  return { kind: 'command', ...base, id: motion.id, arg: motion.arg };
}

function comparePositions(a: Position, b: Position): number {
  return a.line === b.line ? a.col - b.col : a.line - b.line;
}

function firstNonBlankCol(line: string): number {
  const match = /\S/.exec(line);
  return match === null ? 0 : match.index;
}

/** Builds an operator Range from a motion, applying Vim's :help exclusive-linewise rule. */
/** Whether the cursor stands on the last letter of a word: `e` from the cell before it comes no further. */
function endsWord(state: EngineState, end: string): boolean {
  const { line, col } = state.cursor;
  // A space in front gives the first letter a cell before it too.
  const row = { ...state, lines: [` ${state.lines[line] ?? ''}`], cursor: { line: 0, col } };
  return runMotion(row, end, null, null)?.target.col === col + 1;
}

export function rangeFromMotion(state: EngineState, motion: MotionResult): Range {
  const forward = comparePositions(state.cursor, motion.target) <= 0;
  const start = forward ? state.cursor : motion.target;
  const end = forward ? motion.target : state.cursor;
  if (motion.linewise) return { start, end, linewise: true, inclusive: true };
  const exclusiveAtLineStart = !motion.inclusive && end.col === 0 && end.line > start.line;
  if (exclusiveAtLineStart && start.col <= firstNonBlankCol(state.lines[start.line] ?? '')) {
    return { start, end: { line: end.line - 1, col: 0 }, linewise: true, inclusive: true };
  }
  const emptyLine = (state.lines[start.line] ?? '') === '' && comparePositions(start, end) === 0;
  return { start, end, linewise: false, inclusive: emptyLine ? false : motion.inclusive };
}

/** From the indent of one row to the last letter of a later one: Vim's `d` takes those rows whole. */
function coversRows(state: EngineState, { start, end, inclusive, linewise }: Range): boolean {
  if (linewise || start.line === end.line || start.col > firstNonBlankCol(state.lines[start.line] ?? '')) return false;
  return /^\s*$/u.test((state.lines[end.line] ?? '').slice(end.col + (inclusive ? 1 : 0)));
}

function linewiseRange(state: EngineState, lineCount: number): Range | null {
  // Like Vim, a count past the end of the buffer covers the remaining lines, but on the last line it fails.
  if (lineCount > 1 && state.cursor.line === state.lines.length - 1) return null;
  const lastLine = Math.min(state.cursor.line + lineCount - 1, state.lines.length - 1);
  return { start: { line: state.cursor.line, col: 0 }, end: { line: lastLine, col: 0 }, linewise: true, inclusive: true };
}

function visualRange(state: EngineState): Range {
  const anchor = state.visualAnchor ?? state.cursor;
  const forward = comparePositions(anchor, state.cursor) <= 0;
  const start = forward ? anchor : state.cursor;
  const last = forward ? state.cursor : anchor;
  // `v$` reaches over the line break.
  const pastEnd = state.mode === 'visual' && forward && state.desiredCol === END_OF_LINE_COL;
  const end = pastEnd ? { ...last, col: state.lines[last.line]?.length ?? 0 } : last;
  return { start, end, linewise: state.mode === 'visual-line', inclusive: true };
}

function record(id: string, kind: CommandKind, keys: readonly Key[], count: number | null, register: string | null, motion: string | null): CommandRecord {
  return { id, kind, keys: [...keys], count, register, motion };
}

function result(state: EngineState, commands: readonly CommandRecord[] = [], error: EngineError | null = null): StepResult {
  return { state, commands, error, edits: [] };
}

function notAllowed(id: string): EngineError {
  return { code: 'not-allowed', message: `Command not available yet: ${id}` };
}

function isAllowed(id: string, options: EngineOptions | undefined): boolean {
  return options?.allowedCommands === undefined || options.allowedCommands.includes(id);
}

/** Finishes a change: either records it for '.' now, or starts recording an insert session. */
/** What was typed after `/` or `?` once <BS> took letters back; null when it took back the prompt itself, which cancels. */
function typedSearch(keys: readonly Key[]): string | null {
  const typed: Key[] = [];
  for (const key of keys) {
    if (key !== '<BS>') typed.push(key);
    else if (typed.pop() === undefined) return null;
  }
  return typed.join('');
}

const tooLong: EngineError = { code: 'invalid-range', message: 'That is more text than this page can hold' };
const textSize = (state: EngineState): number => state.lines.reduce((sum, line) => sum + line.length + 1, 0);

function finishChange(state: EngineState, keys: readonly Key[]): EngineState {
  return state.mode === 'insert'
    ? { ...state, changeInProgress: [...keys] }
    : { ...state, lastChange: [...keys], changeInProgress: null };
}

function runMotion(state: EngineState, id: string, count: number | null, arg: string | null): MotionResult | null {
  const spec = motions[id];
  return spec === undefined ? null : spec.fn(state, count ?? 1, count !== null, arg);
}

function applyMotionPatch(state: EngineState, motion: MotionResult): EngineState {
  return { ...state, ...motion.statePatch, cursor: motion.target };
}

function runOperator(
  state: EngineState, operator: string, id: string, count: number | null, arg: string | null, register: string | null,
): { state: EngineState; error: EngineError | null } | null {
  let range: Range | null;
  let patched = state;
  /** The motion went over letters, and Vim takes whole rows because it covers just that. */
  let becameRows = false;
  /** The same, but the cursor keeps the column it had before the motion. */
  let covered = false;
  if (id === `${operator}${operator}`) {
    range = linewiseRange(state, count ?? 1);
    if (range === null) return { state, error: { code: 'invalid-range', message: 'No more lines below' } };
  } else if (id === '/' || id === '?') {
    const pattern = arg || state.lastSearch?.pattern;
    if (!pattern) return { state, error: { code: 'no-previous-search', message: 'No previous search' } };
    let target = state.cursor;
    for (let index = 0; index < (count ?? 1); index += 1) {
      const found = findPattern(state.lines, target, pattern, id === '/');
      // Searches wrap (wrapscan, as plain / does and as Neovim's golden config): a match behind
      // the cursor is a backwards range. Only a match on the cursor itself finds nothing new.
      if (found === null || comparePositions(found, target) === 0) {
        return { state, error: { code: 'pattern-not-found', message: `Pattern not found: ${pattern}` } };
      }
      target = found;
    }
    range = rangeFromMotion(state, { target, inclusive: false, linewise: false });
    becameRows = range.linewise;
    covered = operator === 'd' && coversRows(state, range);
    patched = { ...state, lastSearch: { pattern, forward: id === '/' } };
  } else if (isTextObject(id)) {
    range = textObjectRange(state, id, count ?? 1);
    if (range === null) {
      const line = state.lines.length - 1;
      const col = Math.max(0, (state.lines[line]?.length ?? 0) - 1);
      const failed = /[wW]/u.test(id[1] ?? '') && (count ?? 1) > 1
        ? { ...state, cursor: { line, col }, desiredCol: col } : state;
      return { state: failed, error: { code: 'invalid-range', message: `No text object: ${id}` } };
    }
    if (!range.inclusive && range.start.line === range.end.line && range.start.col === range.end.col) {
      patched = { ...state, cursor: range.start, desiredCol: range.start.col };
    }
    const multiline = range.start.line < range.end.line;
    const throughLineEnd = range.inclusive && range.end.col >= (state.lines[range.end.line]?.length ?? 0) - 1;
    if (multiline && (operator === 'y' || operator === 'd') && id[0] === 'i' && range.start.col === 0 && throughLineEnd && (/[wW]/u.test(id[1] ?? '') || range.end.col === (state.lines[range.end.line]?.length ?? 0))) {
      range = { ...range, linewise: true };
    }
    if (multiline && operator === 'd' && id[0] === 'a' && range.start.col <= firstNonBlankCol(state.lines[range.start.line] ?? '')
      && throughLineEnd) range = { ...range, linewise: true };
    // ci{ on a block leaves an insertion row above the closing brace (no autoindent).
    if (operator === 'c' && id !== 'it' && id !== 'at' && range.start.line < range.end.line && range.inclusive
      && range.end.col === (state.lines[range.end.line]?.length ?? 0)) {
      range = { ...range, inclusive: false };
    }
  } else {
    // cw on a non-blank behaves like ce (:help cw).
    const onWord = /\S/.test((state.lines[state.cursor.line] ?? '')[state.cursor.col] ?? '');
    const motionId = operator === 'c' && onWord && (id === 'w' || id === 'W') ? (id === 'w' ? 'e' : 'E') : id;
    const pending: EngineState = { ...state, mode: 'operator-pending' };
    // Unlike ce, cw on the last letter of a word counts that word: the first step stays where it is.
    const here = motionId !== id && endsWord(pending, motionId);
    const steps = here ? (count ?? 1) - 1 : count;
    const motion = steps === 0 ? { target: state.cursor, inclusive: true, linewise: false } : runMotion(pending, motionId, steps, arg);
    if (motion === null) return null;
    range = rangeFromMotion(state, motion);
    becameRows = range.linewise && !motion.linewise;
    covered = operator === 'd' && coversRows(state, range);
    patched = { ...state, ...motion.statePatch };
  }
  if (range === null) return null;
  if (covered) {
    range = { ...range, linewise: true };
    patched = { ...patched, desiredCol: state.desiredCol };
  }
  // Backward operators save the ordered start, including linewise ranges.
  if (operator !== 'y' && id !== `${operator}${operator}` && comparePositions(range.start, state.cursor) < 0) {
    patched = { ...patched, cursor: range.start };
  }
  if (isReshapeOperator(operator)) {
    const rows = range.end.line - range.start.line + 1;
    if (id === `${operator}${operator}`) {
      // Capitals on one row end at its first letter; on several rows the cursor keeps its column.
      const col = rows === 1 ? firstNonBlankCol(state.lines[state.cursor.line] ?? '') : state.cursor.col;
      range = { ...range, start: { line: range.start.line, col } };
      if (operator !== '>' && operator !== '<') patched = { ...patched, cursor: range.start };
    }
    // An indent keeps the column from before the motion.
    return reshape({ ...patched, desiredCol: state.desiredCol }, operator, range);
  }
  const outcome = operators[operator as 'd' | 'c' | 'y'](patched, range, register);
  if (operator === 'd' && becameRows && outcome.error === null) {
    const { line } = outcome.state.cursor;
    const col = firstNonBlankCol(outcome.state.lines[line] ?? '');
    return { ...outcome, state: { ...outcome.state, cursor: { line, col }, desiredCol: col } };
  }
  if (operator === 'd' && (id === "'" || id === '`') && range.linewise) {
    // nostartofline (the golden config): a linewise delete to a mark keeps the cursor's column.
    const line = outcome.state.lines[outcome.state.cursor.line] ?? '';
    const col = Math.max(0, Math.min(state.cursor.col, line.length - 1));
    return { ...outcome, state: { ...outcome.state, cursor: { ...outcome.state.cursor, col }, desiredCol: col } };
  }
  if (operator === 'y' && id === "'") {
    const cursor = { line: range.start.line, col: firstNonBlankCol(state.lines[range.start.line] ?? '') };
    return { ...outcome, state: { ...outcome.state, cursor, desiredCol: cursor.col } };
  }
  if (isTextObject(id) && operator === 'd' && range.start.col === 0 && range.start.line < range.end.line && !range.linewise) {
    const col = firstNonBlankCol(outcome.state.lines[outcome.state.cursor.line] ?? '');
    return { ...outcome, state: { ...outcome.state, cursor: { ...outcome.state.cursor, col }, desiredCol: col } };
  }
  return outcome;
}

/** Half-screen scrolling preserves Vim's wanted column, even on a short landing row. */
function stepScroll(state: EngineState, id: string, count: number | null, keys: readonly Key[], options: EngineOptions | undefined): StepResult {
  const windowHeight = options?.windowHeight ?? DEFAULT_WINDOW_HEIGHT;
  // Neovim caps an explicit scroll count at the window height.
  const scroll = count === null ? state.scroll : Math.min(count, windowHeight);
  const amount = scroll || Math.floor(windowHeight / 2);
  const line = Math.max(0, Math.min(state.lines.length - 1, state.cursor.line + (id === '<C-d>' ? amount : -amount)));
  const next = { ...state, scroll, pendingKeys: [] };
  if (line === state.cursor.line) {
    return result(next, [], { code: 'invalid-range', message: 'Cannot scroll further.' });
  }
  const col = Math.min(state.desiredCol, Math.max(0, (state.lines[line]?.length ?? 0) - 1));
  return result({ ...next, cursor: { line, col } }, [record(id, 'motion', keys, count, null, null)]);
}

function stepNormal(state: EngineState, key: Key, options: EngineOptions | undefined): StepResult {
  if (key === '<Esc>' && state.pendingKeys.length > 0) return result({ ...state, mode: 'normal', pendingKeys: [] });
  const keys = [...state.pendingKeys, key];
  const parsed = parseNormal(keys);
  if (parsed.kind === 'incomplete') {
    const prefix = readCommandPrefix(keys);
    const read = prefix === null ? null : readOperator(keys, prefix.next);
    if (read !== null) {
      const motion = keys[readCount(keys, read.next).next];
      if ((motion === '/' || motion === '?') && !isAllowed(motion, options)) {
        return result({ ...state, pendingKeys: [], mode: 'normal' }, [], notAllowed(motion));
      }
    }
    return result({ ...state, pendingKeys: keys, mode: read !== null ? 'operator-pending' : 'normal' });
  }
  const clean: EngineState = { ...state, pendingKeys: [], mode: 'normal' };
  if (parsed.kind === 'invalid') {
    return result(clean, [], { code: 'unknown-command', message: `Unknown command: ${keys.join('')}` });
  }
  const { id, count, arg, register, operator, operatorCount } = parsed;
  // `>>` and `gUU` are `>` and `gU` on whole rows; only `dd`, `yy` and `cc` are commands of their own.
  const commandId = operator !== null && (id !== `${operator}${operator}` || isReshapeOperator(operator)) ? (isTextObject(id) ? operator + id : operator) : id;
  // ':' '/' '?' only open the command line; the completed command (':wq', '/') is checked in stepCommandLine.
  const opensCommandLine = id === ':' || id === '/' || id === '?';
  if (id !== '<Esc>' && !opensCommandLine && !isAllowed(commandId, options) && !(operator !== null && isTextObject(id) && isAllowed(operator, options) && isAllowed(id, options))) return result(clean, [], notAllowed(commandId));

  if (operator !== null) {
    // The motion after an operator is a command of its own: `dT.` needs `T` allowed, as `di(` needs `i(`.
    if (!opensCommandLine && !isTextObject(id) && id !== `${operator}${operator}` && !isAllowed(id, options)) return result(clean, [], notAllowed(id));
    if ((id === '/' || id === '?') && !isAllowed(commandId, options)) return result(clean, [], notAllowed(commandId));
    if ((id === '/' || id === '?') && !isAllowed(id, options)) return result(clean, [], notAllowed(id));
    const total = count === null && operatorCount === null ? null : Math.min((count ?? 1) * (operatorCount ?? 1), MAX_COUNT);
    const outcome = runOperator(clean, operator, id, total, arg, register);
    if (outcome === null) return result(clean);
    if (outcome.error !== null && (id === '/' || id === '?')) return result(clean, [], outcome.error);
    // A missing text object beeps: no dot command, no undo entry. Usable empty objects
    // still record a delete and can be repeated. Plain
    // motions keep Vim's rule that even a no-op `d0` becomes the dot command (golden: no-op d0).
    const skipped = isTextObject(id) && outcome.error !== null;
    const next = operator === 'y' || skipped || (outcome.error !== null && id === `${operator}${operator}`) ? outcome.state : finishChange(outcome.state, keys);
    const motion = id === `${operator}${operator}` ? null : id;
    return result(next, [record(commandId, 'operator', keys, total, register, motion)], outcome.error);
  }
  if (SCROLL_COMMANDS.has(id)) return stepScroll(clean, id, count, keys, options);
  if (id === '<Esc>') return result(clean);
  if (INSERT_KEYS.has(id)) {
    const entered = enterInsert(clean, id as 'i' | 'a' | 'I' | 'A' | 'o' | 'O', DEPS);
    // A new row is a change by itself; otherwise undo goes back to where the typing begins, not to where `A` was pressed.
    const inserted = id === 'o' || id === 'O' ? entered : pushUndo(entered);
    return result({ ...inserted, changeInProgress: [...keys] }, [record(id, 'mode', keys, count, register, null)]);
  }
  if (id === '<C-v>') return result({ ...clean, mode: 'visual-block', visualAnchor: clean.cursor, changeInProgress: keys }, [record(id, 'mode', keys, count, null, null)]);
  if (id === 'v' || id === 'V') {
    return result(enterVisual(clean, id === 'v' ? 'visual' : 'visual-line'), [record(id, 'mode', keys, count, null, null)]);
  }
  if (id === ':' || id === '/' || id === '?') return result(enterCommandLine(clean, id));
  if (id === 'ZZ' || id === 'ZQ') return runEx(clean, id === 'ZZ' ? 'x' : 'q!', keys);
  if (id === 'm') {
    return result(setMark(clean, arg ?? ''), [record('m', 'mark', keys, null, null, null)]);
  }
  if (id === 'q') return result(startRecording(clean, arg ?? ''), [record('q', 'register', keys, null, arg, null)]);
  if (id === '@') return runMacro(clean, arg ?? '', count ?? 1, keys, options);
  if (id === '.') return repeatLastChange(clean, keys, options, count);
  if (id === 'Y') {
    // Neovim default mapping: Y is y$, not yy.
    const outcome = runOperator(clean, 'y', '$', count, null, register);
    return result(outcome?.state ?? clean, [record('Y', 'operator', keys, count, register, '$')], outcome?.error ?? null);
  }
  if (RESHAPE_COMMANDS.has(id)) {
    if (id === 's' || id === 'S') {
      const outcome = runOperator(clean, 'c', id === 's' ? 'l' : 'cc', count, null, register) ?? { state: clean, error: null };
      return result(outcome.error === null ? finishChange(outcome.state, keys) : outcome.state, [record(id, 'edit', keys, count, register, null)], outcome.error);
    }
    const outcome = id === '~' ? toggleCase(clean, count ?? 1) : addToNumber(clean, (count ?? 1) * (id === '<C-a>' ? 1 : -1));
    const next = outcome.error === null ? finishChange(outcome.state, keys) : outcome.state;
    return result(next, [record(id, 'edit', keys, count, null, null)], outcome.error);
  }
  const simple = simpleCommands[id];
  if (simple !== undefined) {
    const pasted = id === 'p' || id === 'P' ? state.registers[register ?? '"']?.text.length ?? 0 : 0;
    if (pasted > 0 && textSize(state) + pasted * (count ?? 1) > MAX_TEXT) return result(clean, [], tooLong);
    const outcome = simple.fn(clean, count ?? 1, register, arg);
    const kind: CommandKind = id === 'u' || id === '<C-r>' ? 'undo' : id === 'Y' ? 'operator' : 'edit';
    const next = CHANGE_COMMANDS.has(id) && outcome.error === null ? finishChange(outcome.state, keys) : outcome.state;
    return result(next, [record(id, kind, keys, count, register, null)], outcome.error);
  }
  const motion = runMotion(clean, id, count, arg);
  if (motion === null) return result(clean);
  const kind: CommandKind = ['/', '?', 'n', 'N', '*', '#'].includes(id) ? 'search' : id === "'" || id === '`' ? 'mark' : 'motion';
  return result(applyMotionPatch(clean, motion), [record(id, kind, keys, count, null, null)]);
}

function runEx(state: EngineState, command: string, keys: readonly Key[]): StepResult {
  let current = enterCommandLine(state, ':');
  for (const char of command) current = handleCommandLineKey(current, char, DEPS).state;
  const outcome = handleCommandLineKey(current, '<CR>', DEPS);
  return result(outcome.state, [record(keys.join(''), 'ex', keys, null, null, null)], outcome.error);
}

/**
 * A count before `.` replaces the change's own count (Vim's `:help .`): `4dd` then `3.` deletes three lines, and
 * later `.` repeats the three. Counts inside the change after its operator (`d3w`) are replaced too.
 */
function withCount(change: readonly Key[], count: number): readonly Key[] {
  const prefix = readCommandPrefix(change);
  // A change made over a selection takes as much again; the count has nothing to replace.
  if (prefix === null || ['v', 'V', '<C-v>'].includes(change[prefix.next] ?? '')) return change;
  let rest = change.slice(prefix.next);
  const read = readOperator(rest, 0);
  if (read !== null) rest = [...rest.slice(0, read.next), ...rest.slice(readCount(rest, read.next).next)];
  return [...(prefix.register === null ? [] : ['"', prefix.register]), ...String(count).split(''), ...rest];
}

function repeatLastChange(state: EngineState, keys: readonly Key[], options: EngineOptions | undefined, count: number | null = null): StepResult {
  const change = state.lastChange === null || count === null ? state.lastChange : withCount(state.lastChange, count);
  if (change === null) return result(state);
  let current = state;
  let error: EngineError | null = null;
  for (const key of change) {
    const stepped = stepKey(current, key, options);
    current = stepped.state;
    error = stepped.error ?? error;
  }
  return result({ ...current, lastChange: change }, [record('.', 'repeat', keys, null, null, null)], error);
}

/** Whether the key ended in Vim's beep, which stops a macro: an error, or a command that could not do anything. */
function beeped(before: EngineState, key: Key, outcome: StepResult): boolean {
  if (outcome.error !== null) return true;
  const takesCommands = before.mode !== 'insert' && before.mode !== 'command-line';
  return takesCommands && key !== '<Esc>' && outcome.commands.length === 0
    && outcome.state.pendingKeys.length === 0 && outcome.state.mode === before.mode;
}

/** The undo entries after `base` as one: Vim takes a whole macro run back with a single `u`. */
function asOneChange(state: EngineState, base: number): EngineState {
  const first = state.undoStack[base];
  if (first === undefined || state.undoStack.length === base + 1) return state;
  const edits = state.undoStack.slice(base).flatMap(entry => entry.edits);
  return { ...state, undoStack: [...state.undoStack.slice(0, base), { ...first, edits }] };
}

/**
 * `@{register}`: the register's keys, one after another, as if typed. The first command that fails ends the whole run,
 * counts included: that is how `99@a` stops at the last row. A macro may run another, or itself.
 */
function runMacro(state: EngineState, name: string, count: number, keys: readonly Key[], options: EngineOptions | undefined): StepResult {
  const commands = [record('@', 'repeat', keys, count === 1 ? null : count, name, null)];
  const register = name === '@' ? state.lastMacro : name.toLowerCase();
  const text = register === null ? '' : state.registers[register]?.text ?? '';
  if (register === null || text === '') {
    return result(state, [], { code: 'empty-register', message: `Nothing recorded in ${register ?? '@'}` });
  }
  const macro = keysOf(text);
  let current: EngineState = { ...state, lastMacro: register };
  const edits: TextEdit[] = [];
  let undoBase = state.undoStack.length;
  let budget = MAX_MACRO_KEYS;
  let error: EngineError | null = null;
  // Runs still to do, innermost last: a macro inside a macro finishes before the outer one goes on.
  const runs: { readonly keys: readonly Key[]; next: number; left: number }[] = [{ keys: macro, next: 0, left: count }];
  while (runs.length > 0) {
    const run = runs[runs.length - 1]!;
    if (run.next === run.keys.length) { run.next = 0; run.left -= 1; }
    if (run.left === 0) { runs.pop(); continue; }
    budget -= 1;
    if (budget < 0) { error = { code: 'invalid-range', message: 'This macro never ends' }; break; }
    const raw = run.keys[run.next]!;
    run.next += 1;
    const typing = current.mode === 'insert' || current.mode === 'command-line';
    const key = raw === '\n' ? (typing ? '<CR>' : 'j') : raw;
    // A running macro neither starts nor ends a recording: Vim skips the `q` and reads on.
    if (key === 'q' && startsCommand(current)) { current = { ...current, pendingKeys: [] }; continue; }
    const inner = current.mode === 'normal' ? parseNormal([...current.pendingKeys, key]) : INCOMPLETE;
    if (inner.kind === 'command' && inner.id === '@' && isAllowed('@', options)) {
      const called = inner.arg === '@' ? current.lastMacro : (inner.arg ?? '').toLowerCase();
      const body = keysOf(current.registers[called ?? '']?.text ?? '');
      current = { ...current, pendingKeys: [] };
      if (called === null || body.length === 0) { error = { code: 'empty-register', message: `Nothing recorded in ${called ?? '@'}` }; break; }
      current = { ...current, lastMacro: called };
      runs.push({ keys: body, next: 0, left: inner.count ?? 1 });
      continue;
    }
    const before = current;
    const stepped = stepKey(before, key, options);
    // A macro does not record: only the keys typed by hand do.
    current = { ...stepped.state, recording: state.recording };
    edits.push(...stepped.edits);
    if (current.mode === 'normal') {
      // An undo inside the macro closes the change so far; what follows it is the next one.
      const history = stepped.commands.some(command => command.kind === 'undo');
      if (history) undoBase = current.undoStack.length;
      else current = asOneChange(current, undoBase);
    }
    if (beeped(before, key, stepped)) { error = stepped.error; break; }
  }
  return { ...result(current, commands, error), edits };
}

/** Keys typed in this insert session, after the command that started it (e.g. "3iab<Esc>" -> ['a','b']). */
function insertedKeys(state: EngineState): { count: number; typed: readonly Key[]; opensLine: boolean } {
  const change = state.changeInProgress ?? [];
  const { count, next } = readCommandPrefix(change) ?? { count: null, next: 0 };
  const command = change[next];
  if (command === undefined || !INSERT_KEYS.has(command)) return { count: 1, typed: [], opensLine: false };
  return { count: count ?? 1, typed: change.slice(next + 1), opensLine: command === 'o' || command === 'O' };
}

/** modes/ drops control characters, so a literal tab is inserted here. TODO(backlog): move into modes/. */
function insertTab(state: EngineState): EngineState {
  const { line, col } = state.cursor;
  const changeInProgress = state.changeInProgress === null ? null : [...state.changeInProgress, '<Tab>'];
  return { ...applyTextEdits(state, [{ start: offsetAt(state.lines, state.cursor), removed: 0, inserted: '\t' }]), cursor: { line, col: col + 1 }, desiredCol: col + 1, changeInProgress };
}

/** The text an insert leaves, and whether <BS> also took away letters that stood there before it. */
function insertedText(typed: readonly Key[]): { readonly text: string; readonly erased: boolean } {
  const kept: string[] = [];
  let erased = false;
  for (const key of typed) {
    if (key === '<BS>') erased = kept.pop() === undefined || erased;
    else if (key === '<CR>') kept.push('\n');
    else if (key === '<Tab>' || key === '\t') kept.push('\t');
    else if (!/^<.+>$/u.test(key)) kept.push(key);
  }
  return { text: kept.join(''), erased };
}
function insertText(state: EngineState, inserted: string): EngineState {
  const rows = inserted.split('\n');
  const { line, col } = state.cursor;
  const last = rows[rows.length - 1]!.length;
  const cursor = rows.length === 1 ? { line, col: col + last } : { line: line + rows.length - 1, col: last };
  return { ...applyTextEdits(state, [{ start: offsetAt(state.lines, state.cursor), removed: 0, inserted }]), cursor, desiredCol: cursor.col };
}

function stepInsert(state: EngineState, rawKey: Key): StepResult {
  if (rawKey === '<Tab>' || rawKey === '\t') return result(insertTab(state));
  const key = rawKey;
  let current = state;
  let error: EngineError | null = null;
  if (key === '<Esc>') {
    // A count on i/a/I/A repeats the typed text: 3iab<Esc> inserts "ababab". On o/O each repeat is a line of its
    // own (3ox<Esc> opens three lines of x); a line break at the end of the typed text opens the next one.
    const { count, typed, opensLine } = insertedKeys(state);
    if (count > 1) {
      const { text, erased } = insertedText(typed);
      const again = ((opensLine ? '\n' : '') + text);
      if (textSize(state) + again.length * (count - 1) > MAX_TEXT) error = tooLong;
      else if (erased) {
        for (let repeat = 1; repeat < count; repeat += 1) {
          for (const typedKey of opensLine ? ['<CR>', ...typed] : typed) current = handleInsertKey({ ...current, changeInProgress: null }, typedKey);
        }
      } else if (again !== '') current = insertText(current, again.repeat(count - 1));
    }
    current = { ...current, changeInProgress: state.changeInProgress };
    if (state.visualAnchor !== null) current = finishBlockInsert(current);
  }
  let next = handleInsertKey(current, key);
  if (key === '<Esc>' && state.visualAnchor !== null && !state.changeInProgress?.includes('<CR>')
    && (state.changeInProgress ?? []).some(key => key === 'I' || key === 'A')
    && state.lines.join('\n') !== state.undoStack[state.undoStack.length - 1]?.lines.join('\n')) {
    const cursor = { line: next.cursor.line, col: state.desiredCol };
    next = { ...next, cursor, desiredCol: cursor.col };
  }
  if (next.mode !== 'normal') return result(state.visualAnchor === null ? next : { ...next, desiredCol: state.desiredCol });
  // Insert session ended: an insert that changed nothing must not leave an undo step behind.
  const snapshot = next.undoStack[next.undoStack.length - 1];
  const unchanged = snapshot !== undefined && snapshot.lines.length === next.lines.length
    && snapshot.lines.every((line, index) => line === next.lines[index]);
  const collapsed: EngineState = unchanged && snapshot !== undefined
    ? { ...next, undoStack: next.undoStack.slice(0, -1), changeSeq: snapshot.seq, modified: snapshot.seq !== next.savedSeq }
    : next;
  return { ...result({ ...collapsed, lastChange: unchanged ? state.lastChange : collapsed.changeInProgress, changeInProgress: null }, [], error), edits: editsSince(state, next) };
}

function stepCommandLine(state: EngineState, key: Key, options: EngineOptions | undefined): StepResult {
  const outcome = handleCommandLineKey(state, key, DEPS);
  if (outcome.completed === null) return result(outcome.state, [], outcome.error);
  if (!isAllowed(outcome.completed.id, options)) return result(exitToNormal(state), [], notAllowed(outcome.completed.id));
  const prompt = state.commandLine.slice(0, 1);
  const commandRecord = record(outcome.completed.id, outcome.completed.kind, [...prompt, ...state.commandLine.slice(1), key], null, null, null);
  return result(outcome.state, [commandRecord], outcome.error);
}

/** `>`, `<`, `u`, `U`, `~`, `J` and `:` over a selection of letters or rows; null for any other key. */
function reshapeSelection(state: EngineState, key: Key, options: EngineOptions | undefined): StepResult | null {
  const { count, next } = readCount(state.pendingKeys, 0);
  if (next !== state.pendingKeys.length) return null;
  const operator = VISUAL_CASE[key] ?? key;
  const selected = visualRange(state);
  const startCol = state.mode === 'visual-line' ? 0 : selected.start.col;
  const range = { ...selected, start: { ...selected.start, col: startCol } };
  const base: EngineState = { ...state, mode: 'normal', visualAnchor: null, pendingKeys: [] };
  const keys = [...state.pendingKeys, key];
  if (key === ':') {
    return result(enterCommandLine({ ...base, marks: { ...state.marks, '<': range.start, '>': range.end } }, ':', "'<,'>"));
  }
  if (key !== 'J' && !isReshapeOperator(operator)) return null;
  if (!isAllowed(operator, options)) return result({ ...state, pendingKeys: [] }, [], notAllowed(operator));
  const rows = range.end.line - range.start.line + 1;
  const done = [record(operator, 'operator', keys, count, null, state.mode)];
  if (key === 'J') {
    const outcome = simpleCommands.J!.fn({ ...base, cursor: { line: range.start.line, col: startCol } }, rows, null, null);
    return result(outcome.error === null ? finishChange(outcome.state, [...String(Math.max(2, rows)), 'J']) : outcome.state, done, outcome.error);
  }
  if (operator === '>' || operator === '<') {
    const shifted = shiftRows(base, range, (count ?? 1) * (operator === '>' ? 1 : -1));
    // `.` shifts as many rows again, as far, from the cursor down.
    const again = count === null ? [...String(rows), operator, operator]
      : ['V', ...(rows > 1 ? [...String(rows - 1), 'j'] : []), ...String(count), operator];
    return result(finishChange(shifted, again), done);
  }
  if (!isReshapeOperator(operator)) return null;
  const letters = [...operator];
  // `.` takes as many rows, or as many letters on one row; over several rows it ends in the same column.
  const again = state.mode === 'visual-line' ? [...String(rows), ...letters, ...letters]
    : rows === 1 ? [...String(range.end.col - range.start.col + 1), ...letters, 'l']
      : ['v', ...String(rows - 1), 'j', '0', ...(range.end.col > 0 ? [...String(range.end.col), 'l'] : []), key];
  return result(finishChange(reshape(base, operator, range).state, again), done);
}

/** The keys that select as much again from the cursor, for `.`: as many rows, or as many letters on the last row. */
function selectAgain(state: EngineState): Key[] {
  const { start, end } = visualRange(state);
  const down = Array.from({ length: end.line - start.line }, () => 'j');
  if (state.mode === 'visual-line') return ['V', ...down];
  if (state.desiredCol === END_OF_LINE_COL) return ['v', ...down, '$'];
  // A wide letter counts twice, as on screen: `.` takes as much width again.
  const wide = Math.max(1, charLengthAt(state.lines[end.line] ?? '', end.col)) - 1;
  const along = wide + (down.length === 0 ? end.col - start.col : end.col);
  return ['v', ...down, ...(down.length === 0 ? [] : ['0']), ...(along === 0 ? [] : [...String(along), 'l'])];
}

function stepVisual(state: EngineState, key: Key, options: EngineOptions | undefined): StepResult {
  if (key === '<Esc>') {
    if (state.mode === 'visual-block' && state.pendingKeys[0] === 'r') return result({ ...state, pendingKeys: [] });
    const cursor = state.mode === 'visual-block'
      ? { ...state.cursor, col: Math.min(state.cursor.col, Math.max(0, (state.lines[state.cursor.line]?.length ?? 0) - 1)) }
      : state.cursor;
    return result({ ...exitToNormal(state), cursor, pendingKeys: [], changeInProgress: null });
  }
  if (state.mode === 'visual-block') {
    const replacing = state.pendingKeys[0] === 'r';
    if (replacing || ['d', 'x', 'c', 'y', 'I', 'A'].includes(key)) {
      const command = replacing ? 'r' : key;
      if (!isAllowed(command, options)) return result(state, [], notAllowed(command));
      const changed = blockCommand(state, command, replacing ? key : undefined);
      const keys = [...(state.changeInProgress ?? ['<C-v>']), ...(replacing ? ['r', key] : [key])];
      return result(command === 'y' ? changed : finishChange(changed, keys), [record(command, 'operator', replacing ? ['r', key] : [key], null, null, '<C-v>')]);
    }
    if (key === 'r') return result({ ...state, pendingKeys: ['r'] });
  }
  const reshaped = state.mode === 'visual-block' ? null : reshapeSelection(state, key, options);
  if (reshaped !== null) return reshaped;
  const operator = key === 'x' ? 'd' : key;
  if (state.pendingKeys.length === 0 && OPERATOR_KEYS.has(operator)) {
    if (!isAllowed(operator, options)) return result(state, [], notAllowed(operator));
    const range = visualRange(state);
    const base: EngineState = { ...state, mode: 'normal', visualAnchor: null };
    const outcome = operators[operator as 'd' | 'c' | 'y'](base, range, null);
    const changed = operator === 'y' || outcome.error !== null ? outcome.state : finishChange(outcome.state, [...selectAgain(state), operator]);
    return result(changed, [record(operator, 'operator', [key], null, null, state.mode)], outcome.error);
  }
  if (key === '<C-v>') return result(state.mode === 'visual-block' ? exitToNormal(state) : { ...state, mode: 'visual-block', changeInProgress: ['<C-v>'] });
  if (key === 'v' || key === 'V') {
    const target = key === 'v' ? 'visual' : 'visual-line';
    return result(state.mode === target ? exitToNormal(state) : { ...state, mode: target });
  }
  // Any other key is a motion that moves the cursor while the anchor stays put.
  const keys = [...state.pendingKeys, key];
  const { count, next } = readCount(keys, 0);
  if (keys[next] === 'i' || keys[next] === 'a') {
    const suffix = keys[next + 1];
    if (suffix === undefined) return result({ ...state, pendingKeys: keys });
    const id = (keys[next] ?? '') + suffix;
    const clean = { ...state, pendingKeys: [] };
    if (!isTextObject(id)) return result(clean, [], { code: 'unknown-command', message: `Unknown text object: ${id}` });
    if (!isAllowed(id, options)) return result(clean, [], notAllowed(id));
    const range = visualTextObjectRange(state, id, count ?? 1);
    if (range === null) return result(clean, [], { code: 'invalid-range', message: `No text object: ${id}` });
    const end = range.inclusive ? range.end : range.start;
    return result({ ...clean, mode: range.linewise ? 'visual-line' : 'visual', visualAnchor: range.start,
      cursor: end, desiredCol: end.col }, [record(id, 'motion', keys, count, null, null)]);
  }
  if (SCROLL_COMMANDS.has(keys[next] ?? '')) {
    const id = keys[next] ?? '';
    return isAllowed(id, options) ? stepScroll(state, id, count, keys, options) : result(state, [], notAllowed(id));
  }
  if (state.mode === 'visual-block' && (keys[next] === 'j' || keys[next] === 'k')) {
    const id = keys[next] ?? '';
    if (!isAllowed(id, options)) return result({ ...state, pendingKeys: [] }, [], notAllowed(id));
    const line = Math.max(0, Math.min(state.lines.length - 1, state.cursor.line + (id === 'j' ? 1 : -1) * (count ?? 1)));
    const col = Math.min(state.desiredCol, state.lines[line]?.length ?? 0);
    return result({ ...state, pendingKeys: [], cursor: { line, col } }, [record(id, 'motion', keys, count, null, null)]);
  }
  if (state.mode === 'visual-block' && (keys[next] === 'h' || keys[next] === 'l')) {
    if (!isAllowed(keys[next] ?? '', options)) return result({ ...state, pendingKeys: [] }, [], notAllowed(keys[next] ?? ''));
    const length = state.lines[state.cursor.line]?.length ?? 0;
    const col = Math.max(0, Math.min(length, state.cursor.col + (keys[next] === 'h' ? -1 : 1) * (count ?? 1)));
    return result({ ...state, pendingKeys: [], cursor: { ...state.cursor, col }, desiredCol: col },
      [record(keys[next] ?? '', 'motion', keys, count, null, null)]);
  }
  const motion = parseMotion(keys, next);
  if (motion === 'incomplete') return result({ ...state, pendingKeys: keys });
  if (motion === 'invalid') return result({ ...state, pendingKeys: [] });
  const moved = runMotion({ ...state, pendingKeys: [] }, motion.id, count, motion.arg);
  let nextState = moved === null ? { ...state, pendingKeys: [] } : applyMotionPatch({ ...state, pendingKeys: [] }, moved);
  if (state.mode === 'visual-block' && motion.id === '$' && moved !== null) {
    nextState = { ...nextState, cursor: { ...nextState.cursor, col: nextState.lines[nextState.cursor.line]?.length ?? 0 } };
  }
  return result(nextState, moved === null ? [] : [record(motion.id, 'motion', keys, count, null, null)]);
}

function stepInternal(state: EngineState, key: Key, options?: EngineOptions): StepResult {
  switch (state.mode) {
    case 'insert':
      return stepInsert(state, key);
    case 'command-line':
      return stepCommandLine(state, key, options);
    case 'visual':
    case 'visual-line':
    case 'visual-block':
      return stepVisual(state, key, options);
    default:
      return stepNormal(state, key, options);
  }
}

/** Whether the next key is a command, not a letter to find, type or select with. */
function startsCommand(state: EngineState): boolean {
  if (state.mode === 'insert' || state.mode === 'command-line' || state.mode === 'operator-pending') return false;
  return readCount(state.pendingKeys, 0).next === state.pendingKeys.length;
}

/** One key typed by hand: also keeps it when a macro is being recorded. */
export function step(state: EngineState, key: Key, options?: EngineOptions): StepResult {
  if (state.recording !== null && key === 'q' && startsCommand(state)) {
    const { register } = state.recording;
    return result({ ...stopRecording(state), pendingKeys: [] }, [record('q', 'register', [key], null, register, null)]);
  }
  const outcome = stepKey(state, key, options);
  if (state.recording === null) return outcome;
  const recording = { ...state.recording, keys: [...state.recording.keys, key] };
  return { ...outcome, state: { ...outcome.state, recording } };
}

function stepKey(state: EngineState, key: Key, options?: EngineOptions): StepResult {
  const outcome = stepInternal(state, key, options);
  if (state.mode === 'visual-block' && outcome.state.mode === 'visual-block' && outcome.state.pendingKeys[0] !== 'r') {
    const tracked = { ...outcome.state, changeInProgress: [...(state.changeInProgress ?? ['<C-v>']), key] };
    return { ...outcome, state: tracked, edits: editsSince(state, tracked) };
  }
  const edits = outcome.edits.length > 0 ? outcome.edits : editsSince(state, outcome.state);
  // `.` steps through its keys here one by one: marks they already moved are a new object, and stay as they are.
  const marks = outcome.state.marks === state.marks ? movedMarks(state.marks, state.lines, edits, state.mode === 'insert') : outcome.state.marks;
  return { ...outcome, state: marks === outcome.state.marks ? outcome.state : { ...outcome.state, marks }, edits };
}

export function createEngine(): Engine {
  return { init: createInitialState, step };
}
