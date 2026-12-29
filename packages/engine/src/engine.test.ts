import { describe, expect, it } from 'vitest';
import { createEngine } from './engine.js';
import { parseKeys } from './keys.js';
import type { EngineOptions, EngineState, StepResult } from './types.js';

const engine = createEngine();

function play(lines: readonly string[], keys: string, options?: EngineOptions): { state: EngineState; steps: StepResult[] } {
  let state = engine.init(lines);
  const steps: StepResult[] = [];
  for (const key of parseKeys(keys)) {
    const step = engine.step(state, key, options);
    steps.push(step);
    state = step.state;
  }
  return { state, steps };
}

describe('allowedCommands', () => {
  it('lets ":" open the command line even when only ":q" is allowed', () => {
    const { state, steps } = play(['x'], ':q<CR>', { allowedCommands: [':q'] });
    expect(steps.map((step) => step.error)).toEqual([null, null, null]);
    expect(state.quitRequested).toBe(true);
  });

  it('rejects a completed ex command that is not allowed', () => {
    const { state, steps } = play(['x'], ':wq<CR>', { allowedCommands: [':q'] });
    expect(steps.at(-1)?.error?.code).toBe('not-allowed');
    expect(state.quitRequested).toBe(false);
  });

  it('rejects a disallowed motion without moving the cursor', () => {
    const { state, steps } = play(['one two'], 'w', { allowedCommands: ['h', 'l'] });
    expect(steps[0]?.error?.code).toBe('not-allowed');
    expect(state.cursor).toEqual({ line: 0, col: 0 });
  });

  it('checks the motion after an operator as a command of its own', () => {
    const blocked = play(['a.bc'], '$dT.', { allowedCommands: ['$', 'd'] });
    expect(blocked.steps.at(-1)?.error?.code).toBe('not-allowed');
    expect(blocked.state.lines).toEqual(['a.bc']);
    const allowed = play(['a.bc'], '$dT.', { allowedCommands: ['$', 'd', 'T'] });
    expect(allowed.steps.at(-1)?.error).toBeNull();
    expect(allowed.state.lines).toEqual(['a.c']);
    // dd is the operator doubled, not a motion.
    expect(play(['a', 'b'], 'dd', { allowedCommands: ['dd'] }).state.lines).toEqual(['b']);
  });

  it('lets "/" open search but checks the completed search', () => {
    const { steps } = play(['one two'], '/two<CR>', { allowedCommands: ['w'] });
    expect(steps[0]?.error).toBeNull();
    expect(steps.at(-1)?.error?.code).toBe('not-allowed');
  });
});


describe('undo parity', () => {
  it.each(['di"', 'dit', 'di(', 'di[', 'dh'])(
    '%s records an empty snapshot without edits, register writes or a new text version', (command) => {
      const text = command === 'di"' ? '""' : command === 'dit' ? '<a></a>'
        : command === 'di(' ? '()' : command === 'di[' ? '[]' : 'abc';
      const before = play(['ab', text], 'xj0').state;
      const original = structuredClone(before);
      const steps = [];
      let state = before;
      for (const key of parseKeys(command)) {
        const step = engine.step(state, key);
        steps.push(step);
        state = step.state;
      }
      expect(before).toEqual(original);
      expect(steps.every(step => step.error === null && step.edits.length === 0)).toBe(true);
      expect(state.lines).toEqual(before.lines);
      expect(state.registers).toEqual(before.registers);
      expect(state.changeSeq).toBe(before.changeSeq);
      expect(state.modified).toBe(before.modified);
      expect(state.undoStack).toHaveLength(before.undoStack.length + 1);
      expect(state.undoStack.at(-1)?.edits).toEqual([]);
      expect(state.lastChange).toEqual(parseKeys(command));
      const undone = engine.step(state, 'u');
      expect(undone.edits).toEqual([]);
      expect(undone.state.lines).toEqual(before.lines);
      expect(undone.state.cursor).toEqual(state.undoStack.at(-1)?.cursor);
    },
  );

  it('missing objects preserve history and the previous dot command', () => {
    const before = play(['abc'], 'x').state;
    let state = before;
    for (const key of parseKeys('di(')) state = engine.step(state, key).state;
    expect(state.undoStack).toEqual(before.undoStack);
    expect(state.lastChange).toEqual(before.lastChange);
    expect(engine.step(state, 'u').state.lines).toEqual(['abc']);
  });
});

describe('limits that keep the browser alive', () => {
  const type = (lines: string[], keys: string[]): Pick<StepResult, 'state' | 'error'> =>
    keys.reduce<Pick<StepResult, 'state' | 'error'>>((outcome, key) => createEngine().step(outcome.state, key), { state: createEngine().init(lines), error: null });
  it('puts in a large count at once', () => {
    const started = performance.now();
    const { state } = type(['a'], [...'5000ox', '<Esc>']);
    expect(state.lines).toHaveLength(5001);
    expect(performance.now() - started).toBeLessThan(200);
  });
  it('refuses more text than a page holds, and keeps what was typed once', () => {
    const { state, error } = type(['a'], [...'99999oxxxx', '<Esc>']);
    expect(state.lines).toEqual(['a', 'xxxx']);
    expect(error?.message).toMatch(/more text/);
    expect(type(['a long row of text'], [...'yy99999p']).state.lines).toHaveLength(1);
  });
  it('refuses the patterns that would search for minutes', () => {
    const started = performance.now();
    for (const pattern of ['\\(a\\+\\)\\+$', '\\(a\\|a\\)*$', '\\(\\(a*\\)b\\=\\)*$', 'a*a*a*a*$', '.*.*.*x']) {
      type(['a'.repeat(60) + '!'], ['/', ...pattern, '<CR>']);
      type(['a'.repeat(9000) + '!'], ['/', ...pattern, '<CR>']);
    }
    expect(performance.now() - started).toBeLessThan(1500);
  });
  it('says what it does not read in a pattern, and keeps the last search', () => {
    const { state, error } = type(['one two'], [...'/two', '<CR>', ...'/\\vtwo', '<CR>']);
    expect(error?.message).toContain('\\v'); expect(state.lastSearch?.pattern).toBe('two');
  });
});
