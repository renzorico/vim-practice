import type { EngineState, Key } from '@escape/engine';

/** How many keys count, and how many of them, at the end, are text that Backspace can still take back. */
export interface KeyCount {
  readonly keys: number;
  readonly typed: number;
}

export const NO_KEYS: KeyCount = { keys: 0, typed: 0 };

const isTyping = (state: EngineState): boolean => state.mode === 'insert' || state.mode === 'command-line';
const LETTER = /^[^\u0000-\u001F\u007F-\u009F]$/u;
/** Whether the key leaves text behind. One that Vim passes over must not earn a Backspace for free. */
const leavesText = (state: EngineState, key: Key): boolean => LETTER.test(key)
  || (state.mode === 'insert' && (key === '<CR>' || key === '<Tab>' || key === '\t'));

/**
 * A slip of the finger is no choice of a longer way: a letter just typed and taken back with Backspace
 * counts for nothing, and neither does that Backspace. Backspace over text that stood there before counts.
 */
export function countKey(count: KeyCount, before: EngineState, key: Key): KeyCount {
  if (!isTyping(before) || key === '<Esc>') return { keys: count.keys + 1, typed: 0 };
  if (key !== '<BS>') return { keys: count.keys + 1, typed: leavesText(before, key) ? count.typed + 1 : 0 };
  return count.typed > 0 ? { keys: count.keys - 1, typed: count.typed - 1 } : { keys: count.keys + 1, typed: 0 };
}
