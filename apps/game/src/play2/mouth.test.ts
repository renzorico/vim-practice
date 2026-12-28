import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, solveStage, stageReplayIssue } from '@escape/world';
import { lintStage } from '../../../../tools/maps/lint.js';
import { content, mouth, mouthLegend, stages } from './content.js';
import { createSession, MOUTH_COMMANDS, NOTARY_COMMANDS, stageCommands, type Session } from './session.js';
import { sessionSolver } from './solver.js';
import { learnedKeycaps, PlayScreen } from './PlayScreen.js';
import { readProgress, saveProgress } from './progress.js';
import { plainText, visibleText } from '../test-utils/visibleText';
vi.mock('../scene/FieldView.js', () => ({ FieldView: () => null }));
const sim = createWorldSim(createEngine());
const storyEngine = createStoryEngine();
const dependencies = { sim, storyEngine, content, stage: mouth, legend: mouthLegend };
const controller = createSession({ ...dependencies, stages: stages.slice(0, stages.findIndex(entry => entry.stage.id === 'mouth') + 1) });
function dismiss(session: Session): Session {
  let next = session;
  for (let count = 0; (next.queue.length || next.clearCard); count++) {
    if (count > 80) throw new Error('Dialogue loop');
    next = controller.reduce(next, '<CR>');
  }
  return next;
}
const start = () => dismiss(controller.init());
const keys = (session: Session, input: string) => parseKeys(input).reduce(controller.reduce, session);
const route = (session: Session, input: readonly string[]) => input.reduce((current, key) => controller.reduce(dismiss(current), key), session);
const queued = (session: Session) => session.queue.flatMap(item => item.type === 'dialogue' ? [item.dialogue] : []);
const screen = (session: Session) => renderToStaticMarkup(createElement(PlayScreen, {
  session, stage: mouth, legend: mouthLegend, content, objectives: [], showSource: false, onAdvance: () => {},
}));
it('searches deepest first, asks the Echo, wakes the stones with / and N, and clears in seven turns', () => {
  let session = keys(start(), '?x');
  expect(session.world.engine.commandLine).toBe('?x');
  expect(screen(session)).toContain('?x');
  for (const [input, line, col, flag] of [['<CR>', 5, 14, 'deep'], ['2n', 3, 13, 'middle'], ['n', 1, 13, 'top']] as const) {
    session = keys(dismiss(session), input);
    expect(session.world.engine.cursor).toEqual({ line, col });
    expect(session.world.flags['mouth.' + flag]).toBe(true);
    expect(queued(session)).toEqual(['mouth.lit-' + flag]);
  }
  session = dismiss(route(session, parseKeys('l<CR>')));
  expect(session.world.flags['mouth.told']).toBe(true);
  expect(session.world.status).toBe('playing');
  for (const [input, line, col, flag, dialogue] of [['/o<CR>', 7, 6, 'stone-low', 'lit-low'], ['N', 1, 10, 'stone-back', 'lit-back'],
    ['N', 11, 4, 'stone-deep', 'lit-deep-stone']] as const) {
    session = keys(dismiss(session), input);
    expect(session.world.engine.cursor).toEqual({ line, col });
    expect(session.world.flags['mouth.' + flag]).toBe(true);
    expect(queued(session)).toEqual(['mouth.' + dialogue]);
  }
  session = dismiss(session);
  expect(session.world.status).toBe('cleared');
  expect(session.world.turn).toBe(7);
  expect(session.world.hearts).toBe(3);
  expect(screen(session)).toContain('To be continued.');
});
it('the stones stay dark before the Echo speaks, and a plain n from the low stone lands on the blot', () => {
  // Every stone before the Echo speaks: the back one, the low one (the Echo's own gate), the deepest.
  let early = start();
  for (const [input, line, col] of [['/o<CR>', 1, 10], ['n', 7, 6], ['?o<CR>', 1, 10], ['N', 7, 6], ['?o<CR>', 1, 10], ['?o<CR>', 11, 4]] as const) {
    early = dismiss(keys(early, input));
    expect(early.world.engine.cursor).toEqual({ line, col });
  }
  expect(early.world.firedTriggers).toEqual([]);
  expect(queued(early)).toEqual([]);
  // Visiting early does not use the stones up: after the Echo the same route still lights them.
  const late = dismiss(route(early, [...parseKeys('?x<CR>2nn/=<CR><CR>'), ...mouth.solution.slice(-5)]));
  expect(late.world.status).toBe('cleared');
  const low = dismiss(route(start(), [...mouth.solution.slice(0, -2)]));
  expect(low.world.flags['mouth.stone-low']).toBe(true);
  const hit = keys(low, 'n');
  expect(hit.world.engine.cursor).toEqual({ line: 9, col: 11 });
  expect(hit.world.hearts).toBe(2);
});
it('does not consume out-of-order triggers, and N reverses a forward search (2N past the blot)', () => {
  let session = keys(start(), '/x<CR>');
  expect(session.world.engine.cursor).toEqual({ line: 1, col: 13 });
  expect(session.world.flags['mouth.top']).not.toBe(true);
  expect(session.world.firedTriggers).not.toContain('mouth.top');
  expect(queued(session)).toEqual([]);
  session = keys(session, 'N');
  expect(session.world.engine.cursor).toEqual({ line: 5, col: 14 });
  session = keys(dismiss(session), '2N');
  session = keys(dismiss(session), 'N');
  expect(session.world.flags['mouth.top']).toBe(true);
  expect(session.world.hearts).toBe(3);
});
it('a plain n from the deep crystal lands on the blot and costs a heart', () => {
  const deep = dismiss(keys(start(), '?x<CR>'));
  const hit = keys(deep, 'n');
  expect(hit.world.engine.cursor).toEqual({ line: 4, col: 16 });
  expect(hit.world.hearts).toBe(2);
});
it.each([false, true])('shows every Echo line exclusively with top lit=%s', lit => {
  let session = lit ? dismiss(route(start(), mouth.solution.slice(0, 9))) : keys(start(), '/x<CR>l');
  session = keys(session, '<CR>');
  const id = lit ? 'mouth.echo-through' : 'mouth.echo-wait';
  expect(queued(session)).toEqual([id]);
  for (const line of content.dialogues.find(item => item.id === id)!.lines) {
    expect(visibleText(screen(session))).toContain(plainText(line.text));
    session = controller.reduce(session, '<CR>');
  }
  expect(session.story.flags['mouth.told'] === true).toBe(lit);
  expect(session.story.flags['mouth.through']).not.toBe(true);
  expect(session.world.status).toBe('playing');
});
it('gates search to the Mouth and keeps insert out of field stages', () => {
  expect(stageCommands(mouth)).toEqual(MOUTH_COMMANDS);
  expect(learnedKeycaps({}, false, 'mouth')).toEqual(expect.arrayContaining(['/', '?', 'n', 'N']));
  for (const stage of ['notary', 'jetty']) {
    const before = dismiss(controller.resume({ stage, story: start().story }));
    // The engine checks the allowlist when the search is submitted.
    const after = keys(before, '/x<CR>');
    expect(after.world.engine.mode).toBe('normal');
    expect(after.lastEvents).toContainEqual(expect.objectContaining({ type: 'engine-error', error: expect.objectContaining({ code: 'not-allowed' }) }));
    expect(after.world.turn).toBe(0);
    expect(after.world.engine.lastSearch).toBeNull();
  }
  for (const input of ['i', 'ciw']) {
    const session = keys(start(), input);
    expect(session.world.engine.mode).toBe('normal');
    expect(session.world.engine.lines).toEqual(mouth.map);
  }
});
it('Continue restores the Mouth and lists the sixth world', () => {
  let stored = '';
  const storage = { getItem: () => stored, setItem: (_key: string, value: string) => { stored = value; }, removeItem: () => {} };
  const session = start();
  expect(saveProgress(() => storage, session.stageEntry)).toBe(true);
  const progress = readProgress(() => storage, stages.map(entry => entry.stage.id));
  if (!progress) throw new Error('Missing save');
  expect(controller.resume(progress).world.stage).toBe('mouth');
  expect(controller.resume(progress).story).toEqual(session.stageEntry.story);
  expect(content.worlds.find(world => world.id === 'echo-caves')).toEqual({
    id: 'echo-caves', order: 6, name: 'The Echo Caves', stages: ['mouth', 'gallery', 'marked', 'labyrinth', 'study', 'program', 'roll'], castle: 'labyrinth', statue: 'A',
  });
});
it('lints and replays every bundled stage', () => {
  expect(lintStage(mouth, mouthLegend)).toEqual([]);
  for (const { stage, legend } of stages) expect(stageReplayIssue(
    sessionSolver({ sim, storyEngine, content, stage, legend }), stage, legend,
    { learnedCommands: stageCommands(stage), flags: {} }), stage.id).toBeNull();
});
it('bounds the old vocabulary by expansions and counts simulation steps', () => {
  const solver = sessionSolver(dependencies);
  let steps = 0;
  const observed = { ...solver, step: (...args: Parameters<typeof solver.step>) => {
    steps++;
    return solver.step(...args);
  } };
  expect(solveStage(observed, mouth, mouthLegend, { learnedCommands: NOTARY_COMMANDS, flags: {} },
    { maxTurns: 3, maxExpanded: 50 })).toBeNull();
  expect(steps).toBeGreaterThan(0);
  expect(steps).toBeLessThanOrEqual(2_500_000);
  console.info(`Mouth old vocabulary: ${steps} simulation steps (3 turns / 50 expansions)`);
});
// The stage allows only h j k l, / ? and n N (allowedCommands). The search covers them with one-character patterns;
// it is uniform-cost, so the first clear it returns is the shortest of those. Longer patterns are covered by the
// argument: six sealed crystals and stones need a search landing each (one landing lights one), and the Echo talks
// only from (1,14), which is not a crystal: a seventh turn. About 20 s.
it('proves par 7 over every allowed command and replays the route', () => {
  const vocabulary = { learnedCommands: [...mouth.allowedCommands ?? []], flags: {} };
  const result = solveStage(sessionSolver(dependencies), mouth, mouthLegend, vocabulary, { maxTurns: mouth.parTurns, maxExpanded: 200_000 });
  expect(result?.turns).toBe(mouth.parTurns);
  if (!result) throw new Error('No focused route');
  expect(dismiss(route(start(), result.keys)).world.status).toBe('cleared');
  console.info('Mouth focused solver:', result);
}, 120_000);

it('seals every crystal and the Echo off from walking', () => {
  const reachable = new Set<string>();
  const pending = [mouth.start];
  while (pending.length) {
    const at = pending.pop()!;
    const key = `${at.line}:${at.col}`;
    if (reachable.has(key)) continue;
    const char = mouth.map[at.line]?.[at.col];
    if (!char || !(mouthLegend.tiles.find(tile => tile.char === char) ?? mouthLegend.fallback).walkable) continue;
    reachable.add(key);
    for (const [line, col] of [[at.line - 1, at.col], [at.line + 1, at.col], [at.line, at.col - 1], [at.line, at.col + 1]]) {
      pending.push({ line: line!, col: col! });
    }
  }
  for (const cell of ['5:14', '3:13', '1:13', '1:14', '1:15', '7:6', '1:10', '9:11', '11:4']) expect(reachable.has(cell)).toBe(false);
});


it('a longer pattern changes which matches n cycles through, and still ties par (Codex)', () => {
  // ?x= matches only the crystals with a ledge after them, so the blot's dead crystal drops out of the cycle.
  const session = dismiss(route(start(), parseKeys('?x=<CR>nnl<CR>/o<CR>NN')));
  expect(session.world.status).toBe('cleared');
  expect(session.world.turn).toBe(mouth.parTurns);
  expect(session.world.hearts).toBe(3);
});
it('switches off the keys it does not use, and a wrong search costs a turn, never the way through', () => {
  expect(learnedKeycaps({}, false, 'mouth')).toEqual(['h', 'j', 'k', 'l', '/', '?', 'n', 'N']);
  for (const input of ['w', 'b', 'u']) {
    const after = keys(start(), input);
    expect(after.world.turn).toBe(0);
    expect(after.lastEvents).toContainEqual(expect.objectContaining({ type: 'engine-error', error: expect.objectContaining({ code: 'not-allowed' }) }));
  }
  // Nothing on the Mouth can be edited, so a mistake never needs undo: search the other way and carry on.
  const session = dismiss(route(start(), parseKeys('/x<CR>?x<CR>2nnl<CR>/o<CR>NN')));
  expect(session.world.status).toBe('cleared');
  expect(session.world.turn).toBe(mouth.parTurns + 1);
});
