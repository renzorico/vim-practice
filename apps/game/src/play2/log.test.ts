import { expect, it } from 'vitest';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim } from '@escape/world';
import { content, lighthouse, lighthouseLegend, log, logLegend, quarry, quarryLegend, stages } from './content.js';
import { readProgress, type Progress } from './progress.js';
import { tasksFor } from './script/tasks.js';
import { createSession, LOG_COMMANDS, type Session } from './session.js';

const sim = createWorldSim(createEngine());
const storyEngine = createStoryEngine();
const controller = createSession({ sim, storyEngine, content, stages, stage: log, legend: logLegend });
const book = log.scripts[0]!;
const typed = book.solution.slice(0, -3);
function dismiss(session: Session): Session {
  let next = session;
  for (let count = 0; next.queue.length || next.clearCard; count++) {
    if (count > 80) throw new Error('Dialogue loop');
    next = controller.reduce(next, '<CR>');
  }
  return next;
}
const keys = (session: Session, route: readonly string[]) => route.reduce(controller.reduce, session);
const start = () => dismiss(controller.init());
const saveTask = (session: Session) => tasksFor('log.book', session.world.script!.engine).at(-1)!;

it('follows the Lighthouse, ends World 1 and opens the Quarry', () => {
  const tower = createSession({ sim, storyEngine, content, stages, stage: lighthouse, legend: lighthouseLegend });
  let session = dismiss(tower.init());
  for (const key of lighthouse.solution) session = tower.reduce(dismiss(session), key);
  session = dismiss(session);
  expect(session.world.stage).toBe('log');
  expect(session.story.quests['lowlands.log']).toEqual({ step: 0, done: false });
  expect(book.solution).toHaveLength(book.par);
  const solved = keys(session, book.solution);
  expect(solved.queue[0]).toMatchObject({ cutscene: 'log.end' });
  expect(content.cutscenes.find(item => item.id === 'log.end')!.beats.at(-1)).toMatchObject({ line: { text: 'End of World 1.' } });
  const next = dismiss(solved);
  expect(next.world.stage).toBe('quarry-road');
  expect(next.story.quests['quarry.road']).toEqual({ step: 0, done: false });
});

it('uses only keys taught by then', () => {
  let state = createEngine().init(book.startLines, book.startCursor);
  for (const key of book.solution) {
    const result = createEngine().step(state, key, { allowedCommands: LOG_COMMANDS });
    expect(result.error).toBeNull();
    state = result.state;
  }
});

it('stays open until the text is saved', () => {
  const written = keys(start(), typed);
  expect(written.world.status).toBe('playing');
  expect(written.world.script).not.toBeNull();
  expect(saveTask(written).done).toBe(false);
  expect(keys(written, parseKeys(':w<CR>')).world.status).toBe('cleared');
});

it.each(stages.filter(item => item.stage.type === 'text'))('$stage.id closes only when its page is saved', item => {
  const game = createSession({ sim, storyEngine, content, stages, ...item });
  const route = item.stage.scripts[0]!.solution;
  const written = route.slice(0, -3).reduce(game.reduce, dismiss(game.init()));
  expect(written.world.status).toBe('playing');
  expect(tasksFor(written.world.script!.id, written.world.script!.engine).filter(task => !task.done).map(task => task.task)).toEqual(['Save it']);
  expect(route.slice(-3).reduce(game.reduce, written).world.status).toBe('cleared');
});

it('does not take an early save for the last one', () => {
  const early = keys(start(), parseKeys(':w<CR>'));
  expect(early.world.status).toBe('playing');
  expect(saveTask(early).done).toBe(true);
  const written = keys(early, typed);
  expect(written.world.status).toBe('playing');
  expect(saveTask(written).done).toBe(false);
});

it('opens for a save that had already left World 1, without moving Continue', () => {
  let session = dismiss(controller.init());
  session = dismiss(keys(session, book.solution));
  const { 'lowlands.log': _quest, ...quests } = session.story.quests;
  const { 'log.intro-seen': _seen, ...flags } = session.story.flags;
  const old = { ...session.story, flags, quests, clearedStages: ['margin', 'lowlands', 'lighthouse'],
    unlockedStages: session.story.unlockedStages.filter(id => id !== 'log'),
    firedReactions: [...session.story.firedReactions.filter(id => !id.startsWith('log.')), 'quarry.start'] };
  const later = { ...old, clearedStages: [...old.clearedStages, 'quarry-road'], unlockedStages: [...old.unlockedStages, 'cut'] };
  const saved: Progress = { stage: 'cut', story: later, entries: { 'quarry-road': old, cut: later } };
  const storage = { getItem: () => JSON.stringify(saved), setItem: () => {}, removeItem: () => {} };
  const read = readProgress(() => storage, stages.map(item => item.stage.id))!;
  expect(read.stage).toBe('cut');
  expect(read.entries?.cut).toEqual(later);
  const entry = read.entries!.log!;
  const replay = dismiss(controller.resume({ stage: 'log', story: entry }));
  expect(replay.world.script?.id).toBe('log.book');
  expect(dismiss(keys(replay, book.solution)).world.stage).toBe('quarry-road');
});

it.each([[lighthouse, lighthouseLegend, 'Command not available yet: :w'],
  [quarry, quarryLegend, 'Only a page can be saved. On a map, :e! takes you back.']])('a map refuses :w in words that fit what was taught', (map, legend, message) => {
  const game = createSession({ sim, storyEngine, content, stages, stage: map, legend });
  const refused = parseKeys(':w<CR>').reduce(game.reduce, dismiss(game.init()));
  expect(refused.lastEvents).toEqual([{ type: 'engine-error', error: { code: 'not-allowed', message } }]);
});
