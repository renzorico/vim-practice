import type { EngineState, Position } from '../types.js';
import type { FindPatternFn, MotionResult } from '../modules.js';
import { asPattern, matchesIn } from '../pattern.js';
import { charwise, isBlankChar, isKeywordChar, lastCol, lineAt } from './text.js';

const WORD_START = '\\<';
const WORD_END = '\\>';

/** Where the matches of a row can be jumped to: one past the end (`$`) is reached at the last letter. */
function stops(line: string, pattern: string): readonly number[] {
  return matchesIn(line, pattern).map(match => Math.min(match.at, lastCol(line)));
}

/** Search with wrapscan. A match at `from` itself is only found after wrapping. */
export const findPattern: FindPatternFn = (lines, from, pattern, forward) => {
  if (pattern.length === 0) return null;
  const total = lines.length;
  for (let offset = 0; offset <= total; offset += 1) {
    const line = (((from.line + (forward ? offset : -offset)) % total) + total) % total;
    const cols = stops(lines[line] ?? '', pattern);
    const col = forward ? cols.find(at => offset > 0 || at > from.col) : cols.filter(at => offset > 0 || at < from.col).at(-1);
    if (col !== undefined) return { line, col };
  }
  return null;
};

/**
 * Repeats a search `count` times. Wrapping makes results cycle, so a huge count is reduced
 * modulo the cycle length instead of looping.
 */
function repeatSearch(
  lines: readonly string[],
  from: Position,
  count: number,
  pattern: string,
  forward: boolean,
): Position | null {
  const visited: Position[] = [];
  const seenAt = new Map<string, number>();
  let position = from;
  while (visited.length < count) {
    const next = findPattern(lines, position, pattern, forward);
    if (next === null) return null;
    const key = `${next.line}:${next.col}`;
    const cycleStart = seenAt.get(key);
    if (cycleStart !== undefined) {
      const cycleLength = visited.length - cycleStart;
      return visited[cycleStart + ((count - 1 - cycleStart) % cycleLength)] ?? null;
    }
    seenAt.set(key, visited.length);
    visited.push(next);
    position = next;
  }
  return visited[count - 1] ?? null;
}

/** n (sameDirection) and N (reversed): repeat the last search. */
export function repeatLastSearch(state: EngineState, count: number, sameDirection: boolean): MotionResult | null {
  if (state.lastSearch === null) return null;
  const forward = sameDirection ? state.lastSearch.forward : !state.lastSearch.forward;
  const target = repeatSearch(state.lines, state.cursor, count, state.lastSearch.pattern, forward);
  return target === null ? null : charwise(target, false);
}

interface WordUnderCursor {
  readonly text: string;
  readonly start: number;
  readonly isKeyword: boolean;
}

function keywordRunAround(line: string, probe: number): WordUnderCursor {
  let start = probe;
  while (start > 0 && isKeywordChar(line[start - 1])) start -= 1;
  let end = probe;
  while (end < line.length && isKeywordChar(line[end])) end += 1;
  return { text: line.slice(start, end), start, isKeyword: true };
}

function punctuationRunFrom(line: string, col: number): WordUnderCursor | null {
  let start = col;
  while (start < line.length && isBlankChar(line[start])) start += 1;
  if (start >= line.length) return null;
  while (start > 0 && !isBlankChar(line[start - 1]) && !isKeywordChar(line[start - 1])) start -= 1;
  let end = start;
  while (end < line.length && !isBlankChar(line[end]) && !isKeywordChar(line[end])) end += 1;
  return { text: line.slice(start, end), start, isKeyword: false };
}

/** Vim's rule: first keyword at or after the cursor, else the first non-blank run. */
function wordUnderCursor(line: string, col: number): WordUnderCursor | null {
  let probe = col;
  while (probe < line.length && !isKeywordChar(line[probe])) probe += 1;
  return probe < line.length ? keywordRunAround(line, probe) : punctuationRunFrom(line, col);
}

/** `*` (forward) and `#` (backward): search the word under the cursor, whole-word for keywords. */
export function searchWordUnderCursor(state: EngineState, count: number, forward: boolean): MotionResult | null {
  const word = wordUnderCursor(lineAt(state, state.cursor.line), state.cursor.col);
  if (word === null || word.text.length === 0) return null;
  const pattern = word.isKeyword ? `${WORD_START}${word.text}${WORD_END}` : asPattern(word.text);
  const from = { line: state.cursor.line, col: word.start };
  const target = repeatSearch(state.lines, from, count, pattern, forward);
  return target === null ? null : charwise(target, false, { lastSearch: { pattern, forward } });
}
