import type { EngineState, Position, Snapshot, TextEdit } from './types.js';

export function offsetAt(lines: readonly string[], at: Position): number {
  return lines.slice(0, at.line).reduce((sum, line) => sum + line.length + 1, 0) + at.col;
}

/** The only buffer-writing helper: record semantic ranges before changing text. */
export function applyTextEdits(state: EngineState, edits: readonly TextEdit[]): EngineState {
  let text = state.lines.join('\n');
  const actual: TextEdit[] = [];
  for (const edit of edits) {
    if (text.slice(edit.start, edit.start + edit.removed) === edit.inserted) continue;
    text = text.slice(0, edit.start) + edit.inserted + text.slice(edit.start + edit.removed);
    actual.push(edit);
  }
  if (actual.length === 0) return state;
  const last = state.undoStack.length - 1;
  return { ...state, lines: text.split('\n'), undoStack: last < 0 ? state.undoStack : state.undoStack.map((entry, index) =>
    index === last ? { ...entry, edits: [...entry.edits, ...actual] } : entry) };
}

/**
 * Where the marks stand after a change. Like Vim, a mark goes with its row when rows come or go above it, and
 * disappears with its row; letters put in or taken out on one row do not move it. `typing`: the change came from Insert mode,
 * where a row break always leaves marks on the upper half, also at the start of a row. Returns the same object when nothing moved.
 * Known gap: undoing the deletion of a marked row does not bring the mark back; the history has no place for it.
 */
export function movedMarks(marks: EngineState['marks'], lines: readonly string[], edits: readonly TextEdit[], typing = false): EngineState['marks'] {
  const names = Object.keys(marks);
  if (names.length === 0 || edits.length === 0) return marks;
  let text = lines.join('\n');
  let current = marks;
  for (const edit of edits) {
    const removed = text.slice(edit.start, edit.start + edit.removed);
    const next = text.slice(0, edit.start) + edit.inserted + text.slice(edit.start + edit.removed);
    if (removed.includes('\n') || edit.inserted.includes('\n')) {
      const before = text.split('\n');
      current = Object.fromEntries(Object.entries(current).flatMap(([name, at]) => {
        const offset = offsetAt(before, at);
        // Breaking a row in two leaves its marks on the upper half.
        const rowStart = offsetAt(before, { line: at.line, col: 0 });
        const breaksRow = edit.removed === 0 && (typing ? edit.start >= rowStart : edit.start > rowStart);
        if (offset < edit.start || breaksRow) return [[name, at] as const];
        if (offset < edit.start + edit.removed) return [];
        const rows = next.slice(0, offset - edit.removed + edit.inserted.length).split('\n');
        return [[name, { line: rows.length - 1, col: rows.at(-1)?.length ?? 0 }] as const];
      }));
    }
    text = next;
  }
  return current;
}

export function inverseEdits(snapshot: Snapshot): TextEdit[] {
  let text = snapshot.lines.join('\n');
  const inverses: TextEdit[] = [];
  for (const edit of snapshot.edits) {
    inverses.push({ start: edit.start, removed: edit.inserted.length,
      inserted: text.slice(edit.start, edit.start + edit.removed) });
    text = text.slice(0, edit.start) + edit.inserted + text.slice(edit.start + edit.removed);
  }
  return inverses.reverse();
}

/** Extract recorded writes, including a session extending the existing top entry. */
export function editsSince(before: EngineState, after: EngineState): readonly TextEdit[] {
  if (before.lines.join('\n') === after.lines.join('\n')) return [];
  if (after.undoStack.length < before.undoStack.length) {
    return before.undoStack.slice(after.undoStack.length).reverse().flatMap(inverseEdits);
  }
  return after.undoStack.flatMap((entry, index) => {
    const previous = before.undoStack[index];
    return entry.edits.slice(previous?.seq === entry.seq ? previous.edits.length : 0);
  });
}
