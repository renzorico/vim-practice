import { expect, it, vi } from 'vitest';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine, validateContent } from '@escape/story';
import { createWorldSim, playKeys } from '@escape/world';
import { lintStage } from '../../../../tools/maps/lint.js';
import { content, stages, shaft, shaftLegend, cut } from './content.js';
import { createSession, QUARRY_COMMANDS, type Session } from './session.js';
import { activeGuide } from './guides.js';
import { signsFor } from './stageGuides.js';
import { sessionSolver } from './solver.js';
import { learnedKeycaps } from './PlayScreen.js';

vi.mock('../scene/FieldView.js', () => ({ FieldView: () => null }));
const sim = createWorldSim(createEngine());
const storyEngine = createStoryEngine();
const dependencies = { sim, storyEngine, content, stage: shaft, legend: shaftLegend };
const controller = createSession({ ...dependencies, stages: stages.slice(0, stages.findIndex(entry => entry.stage.id === 'shaft') + 1) });
const options = { learnedCommands: QUARRY_COMMANDS, flags: {} };
function dismiss(session: Session): Session {
  let next = session;
  for (let count = 0; (next.queue.length || next.clearCard); count += 1) {
    if (count > 60) throw new Error('Dialogue loop');
    next = controller.reduce(next, '<CR>');
  }
  return next;
}
function keys(session: Session, route: string): Session {
  return parseKeys(route).reduce((next, key) => controller.reduce(dismiss(next), key), session);
}
const start = () => dismiss(controller.init());
const questStart = () => dismiss(controller.resume({ stage: 'shaft',
  story: { ...storyEngine.init(content), quests: { 'quarry.mason': { step: 0, done: false } } } }));
const onBoards = () => dismiss(keys(start(), 'j'));

it('chains the Cut clear into the shaft with story and the main quest', () => {
  const before = controller.resume({ stage: cut.id, story: storyEngine.init(content) });
  const ended = cut.solution.reduce((next, key) => controller.reduce(dismiss(next), key), before);
  const entered = dismiss(ended);
  expect(entered.world.stage).toBe('shaft');
  expect(entered.story.flags['cut.dot-free']).toBe(true);
  expect(entered.story.quests['quarry.mason']).toEqual({ step: 0, done: false });
});
it('undo puts a floor back, and the note asks for it again', () => {
  const detail = (session: Session) => activeGuide(content, session.story, session.world)?.keys.join('');
  const mason = dismiss(keys(questStart(), 'j3ddj.'));
  expect(detail(mason)).toBe('<CR>');
  const undone = dismiss(keys(mason, 'u'));
  expect(detail(undone)).toMatch(/^(3dd|\.|3\.)$/);
  expect(signsFor(undone.world, 'mason')).toHaveLength(1);
  const cured = dismiss(keys(mason, '<CR>'));
  const door = dismiss(keys(cured, 'j2.'));
  expect(detail(door)).toBe('<CR>');
  expect(detail(dismiss(keys(door, 'u')))).not.toBe('<CR>');
});
it('fits one screen: two floors of three rows, then one of two', () => {
  expect(shaft.map).toHaveLength(14);
  expect(new Set(shaft.map.map(line => line.length))).toEqual(new Set([26]));
  expect(shaft.map.map(line => line.charAt(10)).join('')).toBe('#,-..=-..=-.,#');
});
it('teaches 3dd at the first boards and the dot once the first floor is gone', () => {
  const ready = onBoards();
  expect(ready.story.firedReactions).toContain('shaft.lip');
  expect(learnedKeycaps(ready.story.flags)).not.toContain('.');
  const below = dismiss(keys(ready, '3dd'));
  expect(learnedKeycaps(below.story.flags)).toContain('.');
  expect(below.world.engine.cursor).toEqual({ line: 2, col: 23 });
  expect(below.world.entities.map(entity => entity.id)).toEqual(['lantern', 'mason', 'dot', 'door', 'blot-floor']);
});
it('names the same floor in the goal, the keys and the label, all the way down', () => {
  const stops = [['', 0, ['3', 'd', 'd'], 2, '3 rows'], ['j3dd', 1, ['.'], 3, '3 rows'], ['j3ddj.', 2, ['<CR>'], null, null],
    ['j3ddj.<CR>', 3, ['2', '.'], 4, '2 rows'], ['j3ddj.<CR>j2.', 4, ['<CR>'], null, null]] as const;
  for (const [route, step, keycaps, line, text] of stops) {
    const session = dismiss(keys(questStart(), route));
    expect(session.story.quests['quarry.mason']?.step, route).toBe(step);
    expect(activeGuide(content, session.story, session.world)?.keys, route).toEqual(keycaps);
    const id = content.quests.find(quest => quest.id === 'quarry.mason')?.steps[step]?.id;
    expect(signsFor(session.world, id), route).toEqual(line === null ? [] : [{ line, from: 2, to: 23, text }]);
  }
});
it('spells the whole command when there is nothing to repeat, and a new count when the last one was different', () => {
  const undone = dismiss(keys(questStart(), 'j3ddu'));
  expect(activeGuide(content, undone.story, undone.world)?.keys).toEqual(['.']);
  const typed = dismiss(keys(questStart(), 'j3ddj3dd<CR>j'));
  expect(activeGuide(content, typed.story, typed.world)?.keys).toEqual(['2', '.']);
});
it('wall rows cannot be walked, and a beam stops a delete that is too long', () => {
  const ready = onBoards();
  expect(keys(ready, 'j').world.engine.cursor).toEqual(ready.world.engine.cursor);
  for (const count of ['dd', '2dd', '4dd', '5dd']) {
    const bumped = keys(ready, count);
    expect(bumped.world.engine.lines, count).toEqual(shaft.map);
    expect(bumped.world.turn, count).toBe(ready.world.turn);
    expect(bumped.lastEvents, count).toContainEqual(expect.objectContaining({ type: 'bump' }));
  }
});
it.each(['j3ddj.<CR>j2.<CR>', 'j3ddj3dd<CR>j2dd<CR>', 'j3ddj.j2.k<CR>j<CR>'])('leads out by %s', route => {
  const out = keys(start(), route);
  expect(out.queue[0]).toMatchObject({ dialogue: 'shaft.door' });
  const spoken = controller.reduce(out, '<CR>');
  expect(spoken.world.status).toBe('cleared');
  expect(spoken.world.hearts).toBe(3);
  expect(dismiss(out).story.statues).toContain('E');
});
it('a plain . on the thin floor takes one row too many and bumps', () => {
  const cured = dismiss(keys(start(), 'j3ddj.<CR>j'));
  const bumped = keys(cured, '.');
  expect(bumped.world.turn).toBe(cured.world.turn);
  expect(bumped.lastEvents).toContainEqual(expect.objectContaining({ type: 'bump' }));
});
it('the door waits for the Mason', () => {
  const early = keys(start(), 'j3ddj.j2.<CR>');
  expect(early.queue[0]).toMatchObject({ dialogue: 'shaft.door-wait' });
  expect(early.world.status).toBe('playing');
});
it('the chamber floor will not delete', () => {
  const chamber = keys(start(), 'dd');
  expect(chamber.world.engine.lines).toEqual(shaft.map);
  expect(chamber.lastEvents).toContainEqual(expect.objectContaining({ type: 'bump', reason: 'fixed' }));
});
it('any place on the boards works: the landing is always clear', () => {
  for (const steps of [1, 9, 21]) {
    const session = keys(onBoards(), `${steps}h3ddj.`);
    expect(session.world.engine.cursor, String(steps)).toEqual({ line: 3, col: 23 - steps });
  }
});
it(':e! and Continue restore the shaft', () => {
  const edited = keys(onBoards(), '3dd');
  expect(dismiss(keys(edited, ':e!<CR>')).world.engine.lines).toEqual(shaft.map);
  const continued = controller.resume(edited.stageEntry);
  expect(continued.world.stage).toBe('shaft');
  expect(continued.world.engine.cursor).toEqual(shaft.start);
});
it('validates story and the map', () => {
  expect(lintStage(shaft, shaftLegend)).toEqual([]);
  expect(validateContent(content, { worldFlags: [] })).toEqual([]);
  const replay = sessionSolver(dependencies);
  const result = playKeys(replay, shaft, shaftLegend, options, shaft.solution);
  expect(result.state.status).toBe('cleared');
  expect(result.state.turn).toBe(shaft.parTurns);
});
it.each(['12j<CR>', '20w<CR>', '20e<CR>', '20$<CR>', 'j9x<CR>'])('cannot skip the shaft without deleting rows: %s', route => {
  const result = keys(start(), route);
  expect(result.story.flags['shaft.mason-cured']).not.toBe(true);
});
