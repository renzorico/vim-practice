import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine, validateContent } from '@escape/story';
import { createWorldSim, playKeys, stageReplayIssue } from '@escape/world';
import { SKILL_IDS } from '@escape/curriculum';
import { lintLegend, lintStage } from '../../../../tools/maps/lint.js';
import { canopy, content, glades, gladesLegend, stages } from './content.js';
import { createSession, GLADES_COMMANDS, type Session } from './session.js';
import { sessionSolver } from './solver.js';
import { learnedKeycaps, PlayScreen } from './PlayScreen.js';
import { readProgress, saveProgress } from './progress.js';
import { animationSteps } from '../scene/animate.js';
import { tileGrid } from '../scene/tiles.js';
vi.mock('../scene/FieldView.js', () => ({ FieldView: () => null }));
const sim = createWorldSim(createEngine());
const storyEngine = createStoryEngine();
const dependencies = { sim, storyEngine, content, stage: glades, legend: gladesLegend };
const controller = createSession({ ...dependencies, stages });
function dismiss(session: Session): Session {
  let next = session;
  for (let count = 0; (next.queue.length || next.clearCard); count += 1) {
    if (count > 60) throw new Error('Dialogue loop');
    next = controller.reduce(next, '<CR>');
  }
  return next;
}
const keys = (session: Session, route: string) => parseKeys(route).reduce((next, key) => controller.reduce(dismiss(next), key), session);
const start = () => dismiss(controller.init());
function at(route: string, flags: Readonly<Record<string, boolean>> = {}) {
  return keys(dismiss(controller.resume({ stage: 'glades', story: { ...storyEngine.init(content), flags } })), route);
}
it('enters Glades after canopy.end with story and the main quest kept', () => {
  const previous = controller.resume({ stage: canopy.id, story: { ...storyEngine.init(content), flags: { 'shaft.mason-cured': true } } });
  const clear = keys(previous, canopy.solution.join(''));
  expect(clear.world.stage).toBe('canopy');
  expect(controller.reduce(clear, '<CR>').queue[0]).toMatchObject({ cutscene: 'canopy.end' });
  expect(clear.story.quests['wordwood.glades']).toEqual({ step: 0, done: false });
  const entered = dismiss(clear);
  expect(entered.world.stage).toBe('glades');
  expect(entered.story.flags['shaft.mason-cured']).toBe(true);
});
it('paragraph jumps land on each empty row and return from the floor', () => {
  let session = start();
  for (const position of [{ line: 2, col: 0 }, { line: 5, col: 0 }, { line: 8, col: 0 }, { line: 11, col: 0 }, { line: 13, col: 25 }]) {
    session = keys(session, '}');
    expect(session.world.engine.cursor).toEqual(position);
    expect(animationSteps(session.lastEvents)).toContainEqual(expect.objectContaining({ type: 'jump' }));
    session = dismiss(session);
  }
  for (const line of [11, 8, 5, 2, 0]) {
    session = keys(session, '{');
    expect(session.world.engine.cursor).toEqual({ line, col: 0 });
  }
});
it('an empty row has one cell to stand on, drawn as a glade across the map; bramble stops every step', () => {
  const clearing = dismiss(keys(start(), '}'));
  expect(keys(clearing, 'l').lastEvents).toContainEqual(expect.objectContaining({ type: 'bump', reason: 'edge' }));
  for (const step of ['j', 'k', '3j']) expect(keys(clearing, step).world.engine.cursor, step).toEqual({ line: 2, col: 0 });
  expect(tileGrid(glades.map, gladesLegend)[2]).toEqual(['clearing', ...Array<string>(25).fill('glade-bare')]);
});
it('lights the three lamps, swapping the entities; the lowest waits for Pilcrow', () => {
  expect(dismiss(keys(start(), '4}')).story.flags['glades.lamp-low']).toBeUndefined();
  const upper = dismiss(keys(start(), '}2}'));
  expect(upper.story.flags).toMatchObject({ 'glades.lamp-top': true, 'glades.lamp-mid': true });
  expect(upper.story.flags['glades.lamp']).toBeUndefined();
  const lit = dismiss(keys(upper, 'G<CR>{'));
  expect(lit.story.flags['glades.lamp']).toBe(true);
  for (const id of ['lamp-1', 'lamp-3', 'lamp-4']) {
    expect(lit.world.entities.filter(entity => entity.id === id).map(entity => entity.def.sprite)).toEqual(['lamp-lit']);
  }
  expect(lit.world.hearts).toBe(3);
});
it('says once that every lamp burns, whichever is lit last', () => {
  for (const route of ['}2}G<CR>{', 'G2h<CR>{{2{', 'G2h<CR>{gg}2}']) {
    let session = keys(start(), route);
    const heard: string[] = [];
    for (let count = 0; session.queue.length && count < 20; count += 1) {
      const item = session.queue[0];
      if (item?.type === 'dialogue' && item.index === 0) heard.push(item.dialogue);
      session = controller.reduce(session, '<CR>');
    }
    expect(heard.filter(id => id === 'glades.lamps-lit'), route).toHaveLength(1);
  }
});
it('the lamps may be lit in any order', () => {
  expect(dismiss(keys(start(), 'G2h<CR>{{2{')).story.flags['glades.lamp']).toBe(true);
  expect(dismiss(keys(start(), 'G2h<CR>{gg}2}')).story.flags['glades.lamp']).toBe(true);
});
it('the blot costs a heart to `}}` but not to `2}`', () => {
  const first = dismiss(keys(start(), '}'));
  expect(dismiss(keys(first, '}}')).world.hearts).toBe(2);
  expect(dismiss(keys(first, '2}')).world.hearts).toBe(3);
});
it('the gate is shut until the rope is pulled, and says where the rope is', () => {
  const early = keys(start(), '5}');
  expect(early.queue[0]).toMatchObject({ dialogue: 'glades.gate-shut' });
  expect(dismiss(early).world.status).toBe('playing');
  const pulled = dismiss(keys(dismiss(early), 'gg}2}G<CR>{gg<CR>'));
  expect(pulled.world.entities.some(entity => entity.id === 'gate')).toBe(false);
  expect(dismiss(keys(pulled, '5}')).world.stage).toBe('gates');
});
it.each([
  ['G2h<CR>', {}, 'pilcrow-ask'],
  ['G2h<CR>', { 'glades.asked': true }, 'pilcrow-lamp'],
  ['G2h<CR>', { 'glades.asked': true, 'glades.lamp': true }, 'pilcrow-rope'],
  ['G2h<CR>', { 'glades.asked': true, 'glades.lamp': true, 'glades.rope': true }, 'pilcrow-through'],
  ['2h<CR>', {}, 'rope-slack'],
  ['2h<CR>', { 'glades.lamp': true }, 'rope-pull'],
  ['2h<CR>', { 'glades.lamp': true, 'glades.rope': true }, 'rope-done'],
] as const)('selects exactly %s in state %j: %s', (route, flags, dialogue) => {
  expect(at(route, flags).queue).toEqual([{ type: 'dialogue', dialogue: `glades.${dialogue}`, index: 0 }]);
});
it('a one-glade-at-a-time route clears in eight turns but loses a heart to the blot', () => {
  let clear = parseKeys('}}}G<CR>{gg<CR>G<CR>}').reduce((session, key) => controller.reduce(dismiss(session), key), start());
  for (let line = 0; line < 20 && clear.world.status !== 'cleared'; line++) clear = controller.reduce(clear, '<CR>');
  expect(clear.world.status).toBe('cleared');
  expect(clear.world.hearts).toBe(2);
  expect(clear.world.turn).toBe(8);
  const html = renderToStaticMarkup(createElement(PlayScreen, { session: clear, stage: glades, legend: gladesLegend,
    content, objectives: [], showSource: false, onAdvance: () => {} }));
  expect(html).toContain('Past the ferns, two gates face each other.');
  expect(dismiss(clear).world.stage).toBe('gates');
});
it('long jumps reach both ends within the 360 ms jump cap', () => {
  const floor = keys(start(), 'G');
  expect(floor.world.engine.cursor).toEqual({ line: 13, col: 4 });
  const top = keys(floor, 'gg');
  expect(top.world.engine.cursor).toEqual({ line: 0, col: 4 });
  for (const session of [floor, top]) {
    expect(animationSteps(session.lastEvents).find(step => step.type === 'jump')?.durationMs).toBeLessThanOrEqual(360);
  }
});
it('HUD teaches paragraphs immediately and twins after their flags; g is pending', () => {
  expect(learnedKeycaps({}, false, 'glades')).toEqual(expect.arrayContaining(['}', '{']));
  expect(learnedKeycaps({}, false, 'canopy')).not.toContain('}');
  expect(learnedKeycaps({}, false, 'glades')).not.toContain('gg');
  expect(learnedKeycaps({ 'glades.lamp': true }, false, 'glades')).toContain('gg');
  expect(learnedKeycaps({ 'glades.lamp-mid': true }, false, 'glades')).toContain('G');
  expect(keys(start(), 'g').world.engine.pendingKeys.join('')).toBe('g');
});
it('Continue restores Glades entry', () => {
  let stored = '';
  const storage = { getItem: () => stored, setItem: (_key: string, value: string) => { stored = value; }, removeItem: () => {} };
  expect(saveProgress(() => storage, keys(start(), '}').stageEntry)).toBe(true);
  const saved = readProgress(() => storage, stages.map(entry => entry.stage.id));
  if (!saved) throw new Error('Missing Glades save');
  const restored = dismiss(controller.resume(saved));
  expect(restored.world.stage).toBe('glades');
  expect(restored.world.engine.cursor).toEqual(glades.start);
});
it.each(['}', 'G'])('Canopy rejects %s', key => {
  const before = dismiss(controller.resume({ stage: 'canopy', story: storyEngine.init(content) }));
  expect(keys(before, key).lastEvents).toContainEqual(expect.objectContaining({ type: 'engine-error' }));
});
it.each(['j', '}'])('edits cannot change a thicket or clearing reached by %s', route => {
  const before = dismiss(keys(start(), route));
  for (const edit of ['x', '3x', 'dd', 'r.']) {
    const after = keys(before, edit);
    expect(after.world.engine.lines, edit).toEqual(glades.map);
    expect(after.world.entities.map(entity => entity.id), edit).toEqual(before.world.entities.map(entity => entity.id));
  }
});
it('content validates and lints cleanly and its solution replays', () => {
  expect(validateContent(content, { skills: [...SKILL_IDS], worldFlags: [] })).toEqual([]);
  expect(lintLegend(gladesLegend)).toEqual([]);
  expect(lintStage(glades, gladesLegend)).toEqual([]);
  const replay = sessionSolver(dependencies);
  expect(stageReplayIssue(replay, glades, gladesLegend, { learnedCommands: GLADES_COMMANDS, flags: {} })).toBeNull();
  expect(playKeys(replay, glades, gladesLegend, { learnedCommands: GLADES_COMMANDS, flags: {} }, glades.solution).state.hearts).toBe(3);
});
