import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, stageReplayIssue, solveStage } from '@escape/world';
import { lintStage } from '../../../../tools/maps/lint.js';
import { content, reading, readingLegend, stacks, stacksLegend, stages } from './content.js';
import { createSession, READING_COMMANDS, STACKS_COMMANDS, stageCommands, type Session } from './session.js';
import { signsFor, stageGuide } from './stageGuides.js';
import { tileGrid } from '../scene/tiles.js';
import { sessionSolver } from './solver.js';
import { learnedKeycaps, PlayScreen } from './PlayScreen.js';
import { readProgress, saveProgress } from './progress.js';
import { plainText, visibleText } from '../test-utils/visibleText';

vi.mock('../scene/FieldView.js', () => ({ FieldView: () => null }));
const sim = createWorldSim(createEngine());
const storyEngine = createStoryEngine();
const controller = createSession({ sim, storyEngine, content, stages: stages.slice(0, stages.findIndex(entry => entry.stage.id === 'reading') + 1), stage: reading, legend: readingLegend });
function dismiss(session: Session): Session {
  let next = session;
  for (let count = 0; (next.queue.length || next.clearCard); count += 1) {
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
  session, stage: reading, legend: readingLegend, content, objectives: [], showSource: false, onAdvance: () => {},
}));
it('enters reading after stacks.end, keeping story and starting the quest', () => {
  const previous = createSession({ sim, storyEngine, content, stages, stage: stacks, legend: stacksLegend });
  const ending = route(dismiss(previous.init()), stacks.solution);
  expect(ending.world.stage).toBe('stacks');
  // Quire's closing lines play first, then the cutscene, then the stage changes.
  let next = ending;
  for (let i = 0; i < 20 && next.world.stage === 'stacks'; i++) next = controller.reduce(next, '<CR>');
  expect(next.world.stage).toBe('reading');
  expect(queued(next)).toEqual(['reading.intro']);
  expect(next.story.clearedStages).toContain('stacks');
  expect(next.story.quests['library.reading']).toEqual({ step: 0, done: false });
  expect(content.worlds.find(world => world.id === 'library')?.stages).toEqual(['stacks', 'reading', 'archive', 'notary', 'contract']);
});
const rows = (session: Session) => session.world.engine.lines.slice(2, 7);
const whole = 'jda(j.j..j2hda(jdi(';
/** Quest steps finish in order, each on its own flag. */
const stepOf = (session: Session) => content.quests.find(quest => quest.id === 'library.reading')!.steps
  .find(step => step.completeWhen.type !== 'flag' || !session.story.flags[step.completeWhen.flag])!.id;
const guideOf = (session: Session) => stageGuide('library.reading', stepOf(session), session.world) ?? null;
const signOf = (session: Session) => signsFor(session.world, stepOf(session)).map(sign => [sign.line, sign.text]);

it('teaches one idea per row: a block, again, the pair around it, the outer pair at once, only the inside', () => {
  let session = keys(start(), 'jda(');
  expect(rows(session)[0]).toBe('|.......|');
  expect(queued(session)).toEqual(['reading.again']);
  session = keys(dismiss(session), 'j.');
  expect(rows(session)[1]).toBe('|.....|');
  expect(queued(session)).toEqual(['reading.double']);
  session = keys(dismiss(session), 'j..');
  expect(rows(session)[2]).toBe('|...|');
  expect(queued(session)).toEqual(['reading.triple']);
  session = keys(dismiss(session), 'j2hda(');
  expect(rows(session)[3]).toBe('|.|');
  expect(queued(session)).toEqual(['reading.own']);
  session = keys(dismiss(session), 'jdi(');
  expect(rows(session)[4]).toBe('|().....|');
  expect(session.story.flags['reading.done']).toBe(true);
  session = keys(dismiss(session), '<CR>');
  expect(queued(session)).toEqual(['reading.folio-through']);
  expect(dismiss(session).story.clearedStages).toContain('reading');
});
it('each delete leaves the player above the next chain, so j always lands inside it', () => {
  let session = start();
  for (const input of ['j', 'da(', 'j', '.', 'j', '.', '.', 'j', '2h', 'da(', 'j']) {
    session = dismiss(keys(session, input));
    if (input !== 'j') continue;
    const { line, col } = session.world.engine.cursor;
    expect('(c').toContain(session.world.engine.lines[line]?.charAt(col));
  }
});
it('the note, the marked tiles and the label follow the next chain', () => {
  let session = start();
  const steps = [['j', 'da(', ['d', 'a', '('], 2, 'one block'], ['j', '.', ['.'], 3, 'one block'], ['j', '.', ['.'], 4, 'the inner block'],
    ['', '.', ['.'], 4, 'one block'], ['j2h', 'da(', ['d', 'a', '('], 5, 'the outer ('], ['j', 'di(', ['d', 'i', '('], 6, 'keep the ( )']] as const;
  for (const [move, change, expected, line, label] of steps) {
    const guide = guideOf(session);
    expect(guide?.keys).toEqual(expected);
    expect(signOf(session)).toEqual([[line, label]]);
    session = keys(session, move);
    expect(guide?.standAt).toContainEqual(session.world.engine.cursor);
    session = dismiss(keys(session, change));
  }
  expect(guideOf(session)).toBeNull();
  expect(signOf(session)).toEqual([]);
});
it('one pair at a time also works on the triple chain, and the note keeps up', () => {
  let session = dismiss(route(start(), parseKeys('jda(j.j..j.')));
  expect(rows(session)[3]).toBe('|((c)c).|');
  expect(guideOf(session)?.keys).toEqual(['d', 'a', '(']);
  session = dismiss(route(session, parseKeys('..jdi(<CR>')));
  expect(session.world.status).toBe('cleared');
  expect(session.world.turn).toBe(reading.parTurns + 1);
});
it('a number still takes several pairs at once, in fewer moves, though nothing asks for it', () => {
  const session = dismiss(route(start(), parseKeys('jda(j.jd2a(jd3a(jdi(<CR>')));
  expect(session.world.status).toBe('cleared');
  expect(session.world.turn).toBe(reading.parTurns - 2);
});
it("taking Folio's brackets too is explained, and u then di( puts it right", () => {
  let session = keys(dismiss(route(start(), parseKeys('jda(j.j..j2hda('))), 'jda(');
  expect(queued(session)).toEqual(['reading.own-taken']);
  session = dismiss(session);
  expect(guideOf(session)?.keys).toEqual(['u']);
  expect(session.story.flags['reading.done']).not.toBe(true);
  session = dismiss(route(session, parseKeys('udi(<CR>')));
  expect(session.world.status).toBe('cleared');
});
it('a chain cut in half points at u', () => {
  const session = keys(start(), 'jdl');
  expect(rows(session)[0]).not.toBe(reading.map[2]);
  expect(guideOf(session)?.keys).toEqual(['u']);
  expect(signOf(session)).toEqual([]);
  expect(guideOf(keys(session, 'u'))?.keys).toEqual(['d', 'a', '(']);
});
it('undo past a finished chain: the goal, the keys and the label still speak of the same row', () => {
  let session = dismiss(route(start(), parseKeys('jda(j.j..j2hda(u')));
  expect(rows(session)[3]).toBe(reading.map[5]);
  expect(stepOf(session)).toBe('own');
  expect(guideOf(session)?.keys).toEqual(['d', 'i', '(']);
  expect(signOf(session)).toEqual([[6, 'keep the ( )']]);
});
it('the rows can go in any order; no line promises a chain that is already gone', () => {
  // Bottom up: Folio's, then triple, double, second, first.
  const seen: string[] = [];
  let session = start();
  for (const input of ['5jhhhdi(', 'kld3a(', 'k$hhhhhd2a(', 'k$hhda(', 'k$hhda(']) {
    session = keys(session, input);
    seen.push(...queued(session));
    session = dismiss(session);
  }
  expect(rows(session)).toEqual(['|.......|', '|.....|', '|...|', '|.|', '|().....|']);
  expect(seen).toEqual([]);
  expect(session.story.flags['reading.done']).toBe(true);
});
it('a lesson waits until the goal reaches its row', () => {
  // The double chain first: nothing may point at the triple one yet.
  let session = keys(start(), '3jhhd2a(');
  expect(rows(session)[2]).toBe('|...|');
  expect(queued(session)).toEqual([]);
  session = dismiss(keys(session, 'kk$hhda('));
  expect(rows(session)[0]).toBe('|.......|');
  session = keys(session, 'j$hhda(');
  expect(rows(session)[1]).toBe('|.....|');
  expect(queued(session)).toEqual(['reading.triple']);
});
it('Folio waits until every row is done', () => {
  const early = keys(start(), '5jhhhhh<CR>');
  expect(queued(early)).toEqual(['reading.folio-wait']);
  expect(dismiss(early).world.status).toBe('playing');
});
it('the floor and the last post stay put when a row gets shorter', () => {
  const grid = tileGrid(['##############', '|.......|', '|()', '##.###########'], readingLegend);
  expect(grid[1]?.slice(8)).toEqual(['reading-floor', ...Array<string>(4).fill('reading-bare'), 'reading-post']);
  expect(grid[2]).toEqual(['reading-post', 'shackle-open-left', 'shackle-open-right', ...Array<string>(10).fill('reading-bare'), 'reading-post']);
});
// Par 12 is the taught way: a delete for each pair met from inside, and one for the triple chain from its outer bracket.
it.each([
  ['objects', reading.solution, 12, READING_COMMANDS],
] as const)('replays %s in %i turns', (_label, input, turns, commands) => {
  const session = dismiss(route(start(), input));
  expect(session.world.status).toBe('cleared');
  expect(session.world.turn).toBe(turns);
  expect(session.world.hearts).toBe(3);
  expect(screen(session)).toContain('To be continued.');
  const solver = sessionSolver({ sim, storyEngine, content, stage: reading, legend: readingLegend });
  const options = { learnedCommands: commands, flags: {} };
  let state = solver.init(reading, readingLegend, options);
  for (const key of input) state = solver.step(state, key, reading, readingLegend, options).state;
  expect(state.status).toBe('cleared');
  expect(state.turn).toBe(turns);
});
it('the keys from The Stacks clear it too, but in more moves', () => {
  const session = dismiss(route(start(), parseKeys('jd%j$hd%j$hd%j$hd%j0ldw<CR>')));
  expect(session.world.turn).toBeGreaterThan(reading.parTurns);
});
it('shows every intro line in order', () => {
  let session = controller.init();
  for (const line of content.dialogues.find(item => item.id === 'reading.intro')!.lines) {
    expect(visibleText(screen(session))).toContain(plainText(line.text));
    session = controller.reduce(session, '<CR>');
  }
});
it('gates objects to reading and displays its keycaps including %', () => {
  expect(stageCommands(reading)).toEqual(READING_COMMANDS);
  expect(learnedKeycaps({}, false, 'reading')).toEqual(expect.arrayContaining(['da(', 'di(', '.', '%']));
  const before = dismiss(controller.resume({ stage: 'stacks', story: start().story }));
  const after = keys(keys(before, 'j'), 'da(');
  expect(after.world.engine.lines).toEqual(stacks.map);
  expect(after.world.turn).toBe(1);
  expect(after.lastEvents).toContainEqual(expect.objectContaining({ type: 'engine-error', error: expect.objectContaining({ code: 'not-allowed' }) }));
});
it('Continue restores reading and its entry story', () => {
  let stored = '';
  const storage = { getItem: () => stored, setItem: (_key: string, value: string) => { stored = value; }, removeItem: () => {} };
  const session = keys(start(), 'jda(');
  expect(saveProgress(() => storage, session.stageEntry)).toBe(true);
  const progress = readProgress(() => storage, stages.map(entry => entry.stage.id));
  if (!progress) throw new Error('Missing reading save');
  const continued = controller.resume(progress);
  expect(continued.world.stage).toBe('reading');
  expect(continued.story).toEqual(session.stageEntry.story);
  expect(continued.world.engine.lines).toEqual(reading.map);
});
it('lints with no issues and every stage passes its replay gate', () => {
  expect(lintStage(reading, readingLegend)).toEqual([]);
  for (const { stage, legend } of stages) expect(stageReplayIssue(
    sessionSolver({ sim, storyEngine, content, stage, legend }), stage, legend,
    { learnedCommands: stageCommands(stage), flags: {} }), stage.id).toBeNull();
});
it('finds no Stacks route within 3 turns / 50 expansions in under 3 seconds', () => {
  const solver = sessionSolver({ sim, storyEngine, content, stage: reading, legend: readingLegend });
  let steps = 0;
  const observed = { ...solver, step: (...args: Parameters<typeof solver.step>) => {
    steps += 1;
    return solver.step(...args);
  } };
  const before = performance.now();
  expect(solveStage(observed, reading, readingLegend, { learnedCommands: STACKS_COMMANDS, flags: {} },
    { maxTurns: 3, maxExpanded: 50 })).toBeNull();
  const elapsed = performance.now() - before;
  expect(steps).toBeGreaterThan(0);
  console.info(`Reading old-command bound: ${steps} steps, ${elapsed.toFixed(0)} ms`);
});
