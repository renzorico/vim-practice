import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, stageReplayIssue } from '@escape/world';
import { lintStage } from '../../../../tools/maps/lint.js';
import { content, stacks, stacksLegend, harbour, harbourLegend, stages } from './content.js';
import { createSession, STACKS_COMMANDS, stageCommands, type Session } from './session.js';
import { sessionSolver } from './solver.js';
import { learnedKeycaps, PlayScreen } from './PlayScreen.js';
import { readProgress, saveProgress } from './progress.js';
import { plainText, visibleText } from '../test-utils/visibleText';

vi.mock('../scene/FieldView.js', () => ({ FieldView: () => null }));
const sim = createWorldSim(createEngine());
const storyEngine = createStoryEngine();
const controller = createSession({ sim, storyEngine, content, stages: stages.slice(0, stages.findIndex(entry => entry.stage.id === 'stacks') + 1), stage: stacks, legend: stacksLegend });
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
function move(session: Session, line: number, col: number): Session {
  const result = sim.apply(session.world, [{ type: 'move-player', to: { line, col } }], stacks, stacksLegend);
  return { ...session, world: result.state, lastEvents: result.events };
}
const queued = (session: Session) => session.queue.flatMap(item => item.type === 'dialogue' ? [item.dialogue] : []);
const screen = (session: Session) => renderToStaticMarkup(createElement(PlayScreen, {
  session, stage: stacks, legend: stacksLegend, content, objectives: [], showSource: false, onAdvance: () => {},
}));

it('enters stacks after all harbour.end lines, keeping story and starting the Library quest', () => {
  const previous = createSession({ sim, storyEngine, content, stages, stage: harbour, legend: harbourLegend });
  let session = route(dismiss(previous.init()), harbour.solution);
  expect(session.world.stage).toBe('harbour');
  expect(session.queue[0]).toMatchObject({ cutscene: 'harbour.end' });
  const ending = content.cutscenes.find(item => item.id === 'harbour.end')!;
  for (const [index] of ending.beats.entries()) {
    expect(session.world.stage).toBe('harbour');
    expect(session.queue[0]?.index).toBe(index);
    session = controller.reduce(session, '<CR>');
  }
  expect(ending.beats.at(-1)).toMatchObject({ line: { text: 'End of World 4.' } });
  expect(session.clearCard).toBe(true);
  session = controller.reduce(session, '<CR>');
  expect(session.world.stage).toBe('stacks');
  expect(queued(session)).toEqual(['stacks.intro']);
  expect(session.story.clearedStages).toContain('harbour');
  expect(session.story.quests['library.stacks']).toEqual({ step: 0, done: false });
  expect(content.worlds.find(world => world.id === 'library')).toEqual({
    id: 'library', order: 5, name: 'The Library', stages: ['stacks', 'reading', 'archive', 'notary', 'contract'], castle: 'notary', statue: 'Q',
  });
});
it('asks for something else on every shelf: the word, a gap to keep, two words, one of each', () => {
  let session = keys(start(), 'jdaw');
  expect(session.world.engine.lines[1]).toBe('|bbb bbbb bb|');
  expect(queued(session)).toEqual(['stacks.down']);
  session = keys(dismiss(session), 'j2bdiw');
  expect(session.world.engine.lines[2]).toBe('|bb  bbb bbbbb|');
  expect(queued(session)).toEqual(['stacks.two']);
  session = keys(dismiss(session), 'jw2daw');
  expect(session.world.engine.lines[3]).toBe('|b bbb bb|');
  expect(queued(session)).toEqual(['stacks.last']);
  session = keys(dismiss(session), 'jbdiw3wdaw');
  expect(session.world.engine.lines[4]).toBe('|bbb  bb bbb|');
  expect(queued(session)).toEqual(['stacks.dusted']);
});
it('no key repeated from shelf to shelf cleans them all', () => {
  for (const object of ['daw', 'diw']) {
    let session = start();
    for (const at of [{ line: 1, col: 10 }, { line: 2, col: 5 }, { line: 3, col: 12 }, { line: 3, col: 8 }, { line: 4, col: 16 }, { line: 4, col: 5 }]) {
      session = dismiss(keys(move(session, at.line, at.col), object));
    }
    expect(session.story.flags['stacks.dusted'], object).not.toBe(true);
  }
});
it.each([[2, 5, '|bb bbb bbbbb|'], [4, 5, '|bbb bb bbb ddd|']])('explains a closed gap on shelf %i, and u then diw recovers', (line, col, closed) => {
  let session = start();
  if (line === 4) session = keys(move(session, 4, 16), 'daw');
  session = keys(move(dismiss(session), line, col), 'daw');
  expect(session.world.engine.lines[line]).toBe(line === 4 ? '|bbb bb bbb|' : closed);
  expect(queued(session)).toEqual(['stacks.closed']);
  session = keys(dismiss(session), 'udiw');
  expect(session.world.firedTriggers).toContain(`stacks.shelf-${line}`);
});
it('explains an extra gap on shelf 1; u then daw, or x, cleans it', () => {
  const wide = keys(move(start(), 1, 12), 'diw');
  expect(queued(wide)).toEqual(['stacks.wide']);
  expect(wide.world.firedTriggers).not.toContain('stacks.shelf-1');
  expect(keys(dismiss(wide), 'udaw').world.firedTriggers).toContain('stacks.shelf-1');
  expect(keys(dismiss(wide), 'x').world.firedTriggers).toContain('stacks.shelf-1');
});
it('says each correction once', () => {
  const wide = dismiss(keys(start(), 'jdiw'));
  expect(queued(keys(wide, 'j'))).toEqual([]);
  expect(queued(keys(wide, 'udiw'))).toEqual([]);
  const closed = dismiss(keys(move(start(), 2, 5), 'daw'));
  expect(queued(keys(closed, 'udaw'))).toEqual([]);
});
it('replays the stored text-object route with 3 hearts at par', () => {
  const session = dismiss(route(start(), stacks.solution));
  expect(session.world.status).toBe('cleared');
  expect(session.world.turn).toBe(stacks.parTurns);
  expect(session.world.hearts).toBe(3);
  expect(session.story.flags['stacks.through']).toBe(true);
  expect(screen(session)).toContain('To be continued.');
});
it('the World 4 route no longer clears: two shelves are not enough', () => {
  const session = dismiss(route(start(), parseKeys('2hjdwjb.jb.<CR>')));
  expect(session.world.status).not.toBe('cleared');
  expect(session.story.flags['stacks.through']).not.toBe(true);
});
const shelfOrders = (items: readonly number[]): number[][] => items.length <= 1 ? [[...items]]
  : items.flatMap((item, index) => shelfOrders(items.filter((_, other) => other !== index)).map(rest => [item, ...rest]));
const shelfSpot = [{ line: 1, col: 12 }, { line: 2, col: 5 }, { line: 3, col: 8 }, { line: 4, col: 5 }];
const shelfKeys = ['daw', 'diw', '2daw', 'diw3wdaw'];
it.each(shelfOrders([1, 2, 3, 4]))('cascades dusted on the fourth shelf only: %i, %i, %i, %i', (...order) => {
  let session = start();
  order.forEach((shelf, index) => {
    const spot = shelfSpot[shelf - 1] ?? { line: 0, col: 0 };
    session = keys(move(dismiss(session), spot.line, spot.col), shelfKeys[shelf - 1] ?? '');
    expect(session.story.flags['stacks.dusted'] === true).toBe(index === 3);
    expect(session.world.flags['stacks.dusted'] === true).toBe(index === 3);
    if (index === 3) expect(queued(session)).toContain('stacks.dusted');
  });
});
it.each([false, true])('presents every Quire line exclusively when dusted=%s', dusted => {
  let session = dusted ? dismiss(route(start(), stacks.solution.slice(0, -1))) : start();
  session = keys(move(session, 4, 4), '<CR>');
  const id = dusted ? 'stacks.quire-through' : 'stacks.quire-wait';
  expect(queued(session)).toEqual([id]);
  for (const line of content.dialogues.find(item => item.id === id)!.lines) {
    expect(visibleText(screen(session))).toContain(plainText(line.text));
    session = controller.reduce(session, '<CR>');
  }
  expect(session.story.flags['stacks.through'] === true).toBe(dusted);
  if (dusted) {
    expect(session.queue[0]).toMatchObject({ cutscene: 'stacks.end' });
    expect(screen(session)).toContain('Past the stacks, the reading room.\nChains across the floor, ( to ).');
    const card = controller.reduce(session, '<CR>');
    expect(card.clearCard).toBe(true);
    expect(screen(controller.reduce(card, '<CR>'))).toContain('To be continued.');
  }
});
it('teaches the HUD objects immediately, rejects insert/change, and keeps earlier stages gated', () => {
  expect(stageCommands(stacks)).toEqual(STACKS_COMMANDS);
  expect(learnedKeycaps({}, false, 'stacks')).toEqual(expect.arrayContaining(['diw', 'daw', '.']));
  for (const input of ['i', 'ciw', 'caw']) {
    const session = keys(start(), input);
    expect(session.world.turn).toBe(0);
    expect(session.world.engine.mode).toBe('normal');
    expect(session.world.engine.lines).toEqual(stacks.map);
  }
  for (const stage of ['counter', 'jetty']) for (const input of ['diw', 'daw']) {
    const before = dismiss(controller.resume({ stage, story: start().story }));
    const after = keys(before, input);
    expect(after.world.turn).toBe(0);
    expect(after.world.engine.lines).toEqual(before.world.engine.lines);
    expect(after.lastEvents).toContainEqual(expect.objectContaining({ type: 'engine-error', error: expect.objectContaining({ code: 'not-allowed' }) }));
  }
});
it('Continue restores stacks with story kept', () => {
  let stored = '';
  const storage = { getItem: () => stored, setItem: (_key: string, value: string) => { stored = value; }, removeItem: () => {} };
  const session = keys(start(), 'jdaw');
  expect(saveProgress(() => storage, session.stageEntry)).toBe(true);
  const progress = readProgress(() => storage, stages.map(entry => entry.stage.id));
  if (!progress) throw new Error('Missing stacks save');
  const continued = controller.resume(progress);
  expect(continued.world.stage).toBe('stacks');
  expect(continued.story).toEqual(session.stageEntry.story);
  expect(continued.world.engine.lines).toEqual(stacks.map);
});
it('lints with zero issues and stageReplayIssue accepts every bundled solution', () => {
  expect(lintStage(stacks, stacksLegend)).toEqual([]);
  for (const { stage, legend } of stages) expect(stageReplayIssue(
    sessionSolver({ sim, storyEngine, content, stage, legend }), stage, legend,
    { learnedCommands: stageCommands(stage), flags: {} }), stage.id).toBeNull();
});
