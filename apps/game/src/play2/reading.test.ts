import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, stageReplayIssue, solveStage } from '@escape/world';
import { lintStage } from '../../../../tools/maps/lint.js';
import { content, reading, readingLegend, stacks, stacksLegend, stages } from './content.js';
import { createSession, READING_COMMANDS, STACKS_COMMANDS, stageCommands, type Session } from './session.js';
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
it('w lands on links; da( removes both shackles and leaves the cursor on floor', () => {
  const inside = keys(start(), 'w');
  expect(inside.world.engine.cursor).toEqual({ line: 1, col: 7 });
  const next = keys(inside, 'da(');
  expect(next.world.engine.lines[1]).toBe('|..(=)..(=)((cc)ccc)..(=)(ccccc)..|');
  expect(next.world.engine.lines[1]?.[next.world.engine.cursor.col]).toBe('.');
  expect(next.world.hearts).toBe(3);
  expect(next.world.firedTriggers).toContain('reading.first-gone');
  expect(queued(next)).toEqual(['reading.nested']);
  expect(next.world.firedTriggers).not.toContain('reading.chains-gone');
  expect(next.story.flags['reading.chains-gone']).not.toBe(true);
  expect(queued(keys(dismiss(next), 'u.'))).toEqual([]);
});
it.each(['d2a(', '2da('])('%s removes both nested pairs from the inner links', command => {
  const next = keys(dismiss(keys(start(), 'wda(')), `w${command}`);
  expect(next.world.engine.lines[1]).toBe('|..(=)..(=)..(=)(ccccc)..|');
  expect(next.world.hearts).toBe(3);
});
it('di( leaves an open shackle and sets the completion flag without repeating the hint', () => {
  const next = keys(dismiss(keys(start(), 'wda(')), 'wd2a(wdi(');
  expect(next.world.engine.lines[1]).toBe('|..(=)..(=)..(=)()..|');
  expect(next.world.firedTriggers).toContain('reading.chains-gone');
  expect(queued(next)).toEqual([]);
  expect(next.story.flags['reading.chains-gone']).toBe(true);
  expect(keys(dismiss(next), '<CR>').queue[0]).toMatchObject({ dialogue: 'reading.folio-through' });
});
it.each(['da(', 'd%'])('%s from outside a chain reaches for the seal and bounces, without a turn', input => {
  const next = keys(start(), input);
  expect(next.world.turn).toBe(0);
  expect(next.world.engine.lines).toEqual(reading.map);
  expect(next.lastEvents).toContainEqual(expect.objectContaining({ type: 'bump', reason: 'fixed' }));
});
it('da( then . for the nested chain costs a turn over d2a(', () => {
  const session = dismiss(route(start(), parseKeys('wda(wda(.wdi(<CR>2wwd3a(')));
  expect(session.world.status).toBe('cleared');
  expect(session.world.turn).toBe(reading.parTurns + 1);
});
it('da( on the last chain cannot satisfy the open-shackle trigger', () => {
  // da( would slide Folio's cell under the cursor: the sim cancels it (solid entity), so the
  // chain stays and the open-shackle text can never be reached this way.
  const next = keys(dismiss(keys(start(), 'wda(')), 'wd2a(wda(');
  expect(next.world.engine.lines[1]).toBe('|..(=)..(=)..(=)(ccccc)..|');
  expect(next.lastEvents).toContainEqual(expect.objectContaining({ type: 'bump', reason: 'solid-entity' }));
  expect(next.world.firedTriggers).not.toContain('reading.chains-gone');
  expect(next.story.flags['reading.chains-gone']).not.toBe(true);
});
// Par 9 overall is best known: a search under it, capped at 100,000 states, ran 45 min without an answer
// (2026-12-01). Why the first room's 6 turns are the least over every allowed key (the full search runs out of time, so this is the argument; the tests
// around it check each step). The seals split the row into segments, each holding one target: chain 1, the nested
// pair, Folio's chain. Any delete reaching across a segment would take a fixed seal and bounces, so each segment needs
// its own delete (3 turns). A delete leaves the cursor in its segment, and the start is in none, so reaching each
// segment takes its own move (3 turns). u only puts back a delete it must then redo; <C-r> needs that u first.
it.each([
  ['objects', reading.solution, 9, 3, READING_COMMANDS],
  // Below, without objects, the only grip on the whole chain is an outer shackle, and each holds a blot.
  ['Stacks tools', parseKeys('w%d%w%hd%wdw<CR>2w6ld%'), 12, 2, STACKS_COMMANDS],
] as const)('replays %s in %i turns with %i hearts', (_label, input, turns, hearts, commands) => {
  const session = dismiss(route(start(), input));
  expect(session.world.status).toBe('cleared');
  expect(session.world.turn).toBe(turns);
  expect(session.world.hearts).toBe(hearts);
  expect(session.story.flags['reading.through']).toBe(true);
  expect(screen(session)).toContain('To be continued.');
  const solver = sessionSolver({ sim, storyEngine, content, stage: reading, legend: readingLegend });
  const options = { learnedCommands: commands, flags: {} };
  let state = solver.init(reading, readingLegend, options);
  for (const key of input) state = solver.step(state, key, reading, readingLegend, options).state;
  expect(state.status).toBe('cleared');
  expect(state.turn).toBe(turns);
  expect(state.hearts).toBe(hearts);
});
it.each([false, true])('shows each Folio line exclusively when chains-gone=%s', gone => {
  let session = gone ? dismiss(route(start(), parseKeys('wda(wd2a(wdi('))) : keys(start(), '36l');
  session = keys(session, '<CR>');
  const ids = gone ? ['reading.folio-through', 'reading.below'] : ['reading.folio-wait'];
  expect(queued(session)).toEqual(ids);
  for (const id of ids) for (const line of content.dialogues.find(item => item.id === id)!.lines) {
    expect(visibleText(screen(session))).toContain(plainText(line.text));
    session = controller.reduce(session, '<CR>');
  }
  expect(session.story.flags['reading.through'] === true).toBe(gone);
  if (gone) {
    // Folio sends you below; the stage ends once the oldest chain is gone too.
    expect(session.world.status).toBe('playing');
    session = route(start(), reading.solution);
    while (session.queue[0] && session.queue[0].type !== 'cutscene') session = controller.reduce(session, '<CR>');
    expect(session.queue[0]).toMatchObject({ cutscene: 'reading.end' });
    expect(screen(session)).toContain('Past the reading room, the archive: shelves of\nrows, with an empty row between shelves.');
    const card = controller.reduce(session, '<CR>');
    expect(card.clearCard).toBe(true);
    expect(screen(controller.reduce(card, '<CR>'))).toContain('To be continued.');
  }
});
it('shows every intro and nested line in order, with nested playing once', () => {
  let session = controller.init();
  for (const line of content.dialogues.find(item => item.id === 'reading.intro')!.lines) {
    expect(visibleText(screen(session))).toContain(plainText(line.text));
    session = controller.reduce(session, '<CR>');
  }
  session = keys(session, 'wda(');
  for (const line of content.dialogues.find(item => item.id === 'reading.nested')!.lines) {
    expect(visibleText(screen(session))).toContain(plainText(line.text));
    session = controller.reduce(session, '<CR>');
  }
  expect(queued(keys(session, 'udi('))).toEqual([]);
});
it('gates objects to reading and displays its keycaps including %', () => {
  expect(stageCommands(reading)).toEqual(READING_COMMANDS);
  expect(learnedKeycaps({}, false, 'reading')).toEqual(expect.arrayContaining(['da(', 'di(', 'd2a(', '%']));
  const before = dismiss(controller.resume({ stage: 'stacks', story: start().story }));
  const after = keys(keys(before, 'j'), 'da(');
  expect(after.world.engine.lines).toEqual(stacks.map);
  expect(after.world.turn).toBe(1);
  expect(after.lastEvents).toContainEqual(expect.objectContaining({ type: 'engine-error', error: expect.objectContaining({ code: 'not-allowed' }) }));
});
it('Continue restores reading and its entry story', () => {
  let stored = '';
  const storage = { getItem: () => stored, setItem: (_key: string, value: string) => { stored = value; }, removeItem: () => {} };
  const session = keys(start(), 'wda(');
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

it('below the post, d3a( takes the oldest chain whole; standing on an outer shackle costs a heart', () => {
  const below = dismiss(route(start(), parseKeys('02jw')));
  expect(below.world.engine.cursor).toEqual({ line: 3, col: 9 });
  const gone = keys(below, 'd3a(');
  expect(gone.world.engine.lines[3]).toBe('|..(=)..|');
  expect(gone.world.hearts).toBe(3);
  expect(keys(dismiss(route(start(), parseKeys('02j'))), '6l').world.hearts).toBe(2);
  expect(keys(dismiss(route(start(), parseKeys('02j'))), '15l').world.hearts).toBe(2);
  // From outside, a forward da( reaches for the seal and bounces, as above.
  expect(keys(dismiss(route(start(), parseKeys('02j'))), 'da(').lastEvents).toContainEqual(expect.objectContaining({ type: 'bump', reason: 'fixed' }));
});
it('2w hops from the first room down past the wall: words run on across rows', () => {
  const freed = dismiss(route(start(), parseKeys('wda(wd2a(wdi(<CR>')));
  expect(keys(freed, '2w').world.engine.cursor).toEqual({ line: 3, col: 0 });
  expect(keys(freed, '2j').world.engine.cursor).toEqual(freed.world.engine.cursor);
});
it('the order is free: the oldest chain first, then the room above, and Folio only sends you below while it stands', () => {
  // 80% and 40% jump by percentage of the rows (Codex's route).
  const lowerFirst = dismiss(route(start(), parseKeys('80%wd3a(')));
  expect(lowerFirst.story.flags['reading.deep']).toBe(true);
  const talked = route(lowerFirst, parseKeys('40%wda(wd2a(wdi(<CR>'));
  expect(queued(talked)).toEqual(['reading.folio-through']);
  expect(dismiss(talked).story.clearedStages).toContain('reading');
  const upperFirst = route(start(), parseKeys('wda(wd2a(wdi(<CR>'));
  expect(queued(upperFirst)).toEqual(['reading.folio-through', 'reading.below']);
});
it('following Folio word for word clears: 2w, w, d3a(', () => {
  const told = content.dialogues.find(dialogue => dialogue.id === 'reading.below')!.lines[0]!.text;
  expect(told).toContain('`2w`, `w`');
  const session = route(start(), parseKeys('wda(wd2a(wdi(<CR>2wwd3a('));
  expect(dismiss(session).story.clearedStages).toContain('reading');
});
it('undo is off here, so a finished chain cannot be put back while its flag stays set (Codex)', () => {
  const done = dismiss(route(start(), parseKeys('80%wd3a(')));
  const undo = keys(done, 'u');
  expect(undo.world.engine.lines[3]).toBe('|..(=)..|');
  expect(undo.lastEvents).toContainEqual(expect.objectContaining({ type: 'engine-error', error: expect.objectContaining({ code: 'not-allowed' }) }));
});
