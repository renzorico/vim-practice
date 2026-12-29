import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, stageReplayIssue } from '@escape/world';
import { lintStage } from '../../../../tools/maps/lint.js';
import { content, reading, readingLegend, stacks, stacksLegend, stages } from './content.js';
import { createSession, READING_COMMANDS, stageCommands, type Session } from './session.js';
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
/** Quest steps finish in order, each on its own flag. */
const stepOf = (session: Session) => content.quests.find(quest => quest.id === 'library.reading')!.steps
  .find(step => step.completeWhen.type !== 'flag' || !session.story.flags[step.completeWhen.flag])!.id;
const guideOf = (session: Session) => stageGuide('library.reading', stepOf(session), session.world) ?? null;
const signOf = (session: Session) => signsFor(session.world, stepOf(session)).map(sign => [sign.line, sign.text]);

const TAUGHT = ['jda(', 'j2da(', 'jbda(di(', 'j2hdi(', 'j3ldi('] as const;
it('asks for something else in every row: a block, both pairs, one of each, the outer pair, the inner pair', () => {
  const clean = ['|.......|', '|...|', '|.().|', '|()...|', '|(cc()c)..|'];
  const said = ['reading.again', 'reading.double', 'reading.triple', 'reading.own'];
  let session = start();
  for (const [index, input] of TAUGHT.entries()) {
    session = keys(session, input);
    expect(rows(session)[index], input).toBe(clean[index]);
    expect(queued(session)).toEqual(said[index] ? [said[index]] : []);
    session = dismiss(session);
  }
  expect(session.story.flags['reading.done']).toBe(true);
});
it('the note and the labels follow the next chain', () => {
  let session = start();
  const steps = [['da(', 2, ['one block']], ['da(', 3, ['take it all']], ['da(', 4, ['take', 'leave the ( )']], ['di(', 5, ['leave the outer ( )']], ['di(', 6, ['leave the ( )']]] as const;
  for (const [index, [expected, line, labels]] of steps.entries()) {
    expect(guideOf(session)?.keys.join('')).toBe(expected);
    expect(guideOf(session)?.standAt?.every(at => at.line === line)).toBe(true);
    expect(signOf(session)).toEqual(labels.map(label => [line, label]));
    session = dismiss(keys(session, TAUGHT[index] ?? ''));
  }
  expect(guideOf(session)).toBeNull();
  expect(signOf(session)).toEqual([]);
});
it('the wrong pair, or its brackets gone, points at u', () => {
  // `di(` in the inner pair of row 4 leaves something still on the way; `da(` in the second chain of row 3 does not.
  const upTo = (count: number) => TAUGHT.slice(0, count).reduce((session, input) => dismiss(keys(session, input)), start());
  expect(guideOf(keys(upTo(2), 'j4lda('))?.keys).toEqual(['u']);
  expect(guideOf(keys(upTo(3), 'jldi('))?.keys.join('')).toBe('di(');
});
it("taking Folio's brackets too is explained, and u then di( puts it right", () => {
  let session = keys(TAUGHT.slice(0, 4).reduce((current, input) => dismiss(keys(current, input)), start()), 'j3lda(');
  expect(queued(session)).toEqual(['reading.own-taken']);
  session = dismiss(session);
  expect(guideOf(session)?.keys).toEqual(['u']);
  expect(session.story.flags['reading.done']).not.toBe(true);
  session = dismiss(keys(session, 'udi('));
  expect(session.story.flags['reading.done']).toBe(true);
});
it('a chain cut in half points at u', () => {
  const session = keys(start(), 'jdl');
  expect(rows(session)[0]).not.toBe(reading.map[2]);
  expect(guideOf(session)?.keys).toEqual(['u']);
  expect(signOf(session)).toEqual([]);
  expect(guideOf(keys(session, 'u'))?.keys).toEqual(['d', 'a', '(']);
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
// Par 15 is the taught way, with every heart kept. Counted words that cross the rows take fewer moves; nothing asks for them.
it.each([
  ['objects', reading.solution, 15, READING_COMMANDS],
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
it('the keys from The Stacks clear it too, but in no fewer moves', () => {
  const session = dismiss(route(start(), parseKeys('jd%j$hd%j$hd%j$hd%j0ldw<CR>')));
  expect(session.world.turn).toBeGreaterThanOrEqual(reading.parTurns);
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
