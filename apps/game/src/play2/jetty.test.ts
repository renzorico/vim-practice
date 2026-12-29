import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, stageReplayIssue } from '@escape/world';
import { lintStage } from '../../../../tools/maps/lint.js';
import { content, jetty, portLegend, manifest, manifestLegend, stages } from './content.js';
import { createSession, PORT_COMMANDS, stageCommands, type Session } from './session.js';
import { sessionSolver } from './solver.js';
import { guideFor } from './guides.js';
import { signsFor, stageGuide } from './stageGuides.js';
import { tileGrid } from '../scene/tiles.js';
import { learnedKeycaps, PlayScreen } from './PlayScreen.js';
import { saveProgress, readProgress } from './progress.js';
import { plainText, visibleText } from '../test-utils/visibleText';

vi.mock('../scene/FieldView.js', () => ({ FieldView: () => null }));
const sim = createWorldSim(createEngine());
const storyEngine = createStoryEngine();
const controller = createSession({ sim, storyEngine, content, stages, stage: jetty, legend: portLegend });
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
function route(session: Session, input: string): Session {
  return parseKeys(input).reduce((current, key) => controller.reduce(dismiss(current), key), session);
}
const queued = (session: Session) => session.queue.flatMap(item => item.type === 'dialogue' ? [item.dialogue] : []);
const screen = (session: Session) => renderToStaticMarkup(createElement(PlayScreen, {
  session, stage: jetty, legend: portLegend, content, objectives: [], showSource: false, onAdvance: () => {},
}));

it('opens Copper Port after every manifest ending beat, keeping the story and starting the quest', () => {
  const previous = createSession({ sim, storyEngine, content, stages, stage: manifest, legend: manifestLegend });
  let session = previous.init();
  for (const key of manifest.solution) session = previous.reduce(dismiss(session), key);
  expect(session.world.stage).toBe('manifest');
  expect(session.queue[0]).toMatchObject({ cutscene: 'manifest.end' });
  const ending = content.cutscenes.find(item => item.id === 'manifest.end')!;
  expect(ending.beats).toContainEqual(expect.objectContaining({ line: expect.objectContaining({ text: expect.stringContaining('End of World 3.') }) }));
  session = dismiss(session);
  expect(session.world.stage).toBe('jetty');
  expect(session.story.clearedStages).toContain('manifest');
  expect(session.story.quests['port.jetty']).toEqual({ step: 0, done: false });
  expect(content.worlds).toContainEqual({ id: 'copper-port', order: 4, name: 'Copper Port', stages: ['jetty', 'warehouse', 'customs', 'counter', 'harbour'], castle: 'counter', statue: 'D' });
});
it.each(['dw', 'de', 'db', 'dh'])('%s from the start bumps fixed without spending a turn', input => {
  const session = start();
  const rejected = keys(session, input);
  expect(rejected.world.turn).toBe(0);
  expect(rejected.world.engine.lines).toEqual(jetty.map);
  expect(rejected.lastEvents).toEqual([{ type: 'bump', reason: 'fixed', at: expect.any(Object) }]);
});
it.each(['x', 'r.'])('%s is switched off here: the piles go only with d, and painting boards is not possible', input => {
  const rejected = keys(start(), input);
  expect(rejected.world.turn).toBe(0);
  expect(rejected.world.engine.lines).toEqual(jetty.map);
  expect(rejected.lastEvents).toContainEqual(expect.objectContaining({ type: 'engine-error', error: expect.objectContaining({ code: 'not-allowed' }) }));
});
it('gates reject d and dd (its allowedCommands); Port rejects y, D and insert', () => {
  const gates = dismiss(controller.resume({ stage: 'gates', story: start().story }));
  const pending = keys(gates, 'd');
  expect(pending.world.engine.pendingKeys).toEqual(['d']);
  expect(keys(pending, 'b').lastEvents).toContainEqual(expect.objectContaining({ type: 'engine-error', error: expect.objectContaining({ code: 'not-allowed' }) }));
  expect(keys(pending, 'd').lastEvents).toContainEqual(expect.objectContaining({ type: 'engine-error', error: expect.objectContaining({ code: 'not-allowed' }) }));
  for (const input of ['yb', 'D', 'i', 'o']) {
    const after = keys(start(), input);
    expect(after.world.turn).toBe(0);
    expect(after.lastEvents).toContainEqual(expect.objectContaining({ type: 'engine-error' }));
  }
  expect(stageCommands(jetty)).toEqual(PORT_COMMANDS);
});
it('Continue restores the Jetty stage entry and story', () => {
  let stored = '';
  const storage = { getItem: () => stored, setItem: (_key: string, value: string) => { stored = value; }, removeItem: () => {} };
  const entered = start();
  expect(saveProgress(() => storage, entered.stageEntry)).toBe(true);
  const progress = readProgress(() => storage, stages.map(entry => entry.stage.id));
  if (!progress) throw new Error('Missing Jetty save');
  const continued = controller.resume(progress);
  expect(continued.world.stage).toBe('jetty');
  expect(continued.world.engine.lines).toEqual(jetty.map);
  expect(continued.story).toEqual(entered.stageEntry.story);
});
it('has no lint findings and every stage solution replays', () => {
  expect(lintStage(jetty, portLegend)).toEqual([]);
  for (const { stage, legend } of stages) {
    const replay = sessionSolver({ sim, storyEngine, content, stage, legend });
    expect(stageReplayIssue(replay, stage, legend, { learnedCommands: stageCommands(stage), flags: {} }), stage.id).toBeNull();
  }
});

const rows = (session: Session) => session.world.engine.lines.slice(2, 6);
const CLEAR = ['=..............=', '=...........=', '=....,,....=', '=.......='];
const TAUGHT = ['jdb', 'jb3db', 'jbdwwdw', 'jhdt.'] as const;
/** Quest steps finish in order, each on its own flag. */
const stepOf = (session: Session) => content.quests.find(quest => quest.id === 'port.jetty')!.steps
  .find(step => step.completeWhen.type !== 'flag' || !session.story.flags[step.completeWhen.flag])!.id;
const guideOf = (session: Session) => stageGuide('port.jetty', stepOf(session), session.world) ?? guideFor('port.jetty', stepOf(session));
const signOf = (session: Session) => signsFor(session.world, stepOf(session)).map(sign => [sign.line, sign.from, sign.to, sign.text]);

it('asks for something else on every row: a word, a count, both ways round what stays, and one long cut', () => {
  expect(controller.init().queue[0]).toMatchObject({ dialogue: 'jetty.intro' });
  const said = ['jetty.again', 'jetty.count', 'jetty.last', 'jetty.clear'];
  let session = start();
  for (const [index, input] of TAUGHT.entries()) {
    session = keys(session, input);
    expect(rows(session)[index], input).toBe(CLEAR[index]);
    expect(queued(session)).toEqual([said[index]]);
    session = dismiss(session);
  }
  session = keys(session, 'j0<CR>');
  expect(queued(session)).toEqual(['jetty.ream-through']);
  expect(session.world.turn).toBe(jetty.parTurns);
  expect(session.world.hearts).toBe(3);
  session = dismiss(session);
  expect(session.story.clearedStages).toContain('jetty');
  expect(session.world.stage).toBe('warehouse');
});
it('the note and the labels follow the next row', () => {
  let session = start();
  const steps = [['db', [[2, 14, 16, 'one word']]], ['3db', [[3, 6, 11, 'all of it']]],
    ['dw', [[4, 5, 8, 'take'], [4, 9, 10, 'leave'], [4, 11, 13, 'take']]], ['dt.', [[5, 6, 15, 'all of it']]]] as const;
  for (const [index, [expected, labels]] of steps.entries()) {
    expect(guideOf(session)?.keys.join('')).toBe(expected);
    expect(signOf(session)).toEqual(labels);
    session = dismiss(keys(session, TAUGHT[index] ?? ''));
  }
  expect(guideOf(session)?.keys).toEqual(['<CR>']);
  expect(signOf(session)).toEqual([]);
});
it('the rope of the third row has to stay: a count takes it too, and the note says u', () => {
  const session = TAUGHT.slice(0, 2).reduce((current, input) => dismiss(keys(current, input)), start());
  const taken = keys(session, 'jb3dw');
  expect(rows(taken)[2]).toBe('=........=');
  expect(taken.world.firedTriggers).not.toContain('jetty.row-3');
  expect(guideOf(taken)?.keys).toEqual(['u']);
});
it('nets and rope carry the player, crates do not', () => {
  const at = (char: string) => portLegend.tiles.find(tile => tile.char === char)?.walkable;
  expect([at('n'), at(','), at('c')]).toEqual([true, true, false]);
});
it('the rows can go in any order, and no lesson speaks of a row that is already clear', () => {
  const seen: string[] = [];
  let session = start();
  for (const input of parseKeys('8wd3b7wdt.8bdb3wdwwdw')) {
    session = controller.reduce(session, input);
    seen.push(...queued(session));
    session = dismiss(session);
  }
  expect(rows(session)).toEqual(CLEAR);
  // Two rows done and the one with the rope still to do: that lesson is about what comes next.
  expect(seen).toEqual(['jetty.count', 'jetty.clear']);
});
it('Ream waits until the jetty is clear; Bitt repeats how, then sends the player on', () => {
  expect(queued(keys(start(), '<CR>'))).toEqual(['jetty.bitt-wait']);
  const early = keys(start(), '5j0<CR>');
  expect(queued(early)).toEqual(['jetty.ream-wait']);
  expect(dismiss(early).world.status).toBe('playing');
  const done = dismiss(route(start(), '8wd3b7wdt.8bdb3wdwwdw'));
  expect(queued(keys(done, '3k10l<CR>'))).toEqual(['jetty.bitt-done']);
});
it.each(content.dialogues.filter(dialogue => dialogue.id.startsWith('jetty.')).map(dialogue => dialogue.id))('presents every line of %s in order', id => {
  const dialogue = content.dialogues.find(item => item.id === id)!;
  let session: Session = { ...start(), queue: [{ type: 'dialogue', dialogue: id, index: 0 }] };
  for (const line of dialogue.lines) {
    expect(visibleText(screen(session))).toContain(plainText(line.text));
    session = controller.reduce(session, '<CR>');
  }
});
it('knows d and db from the intro on', () => {
  expect(learnedKeycaps(start().story.flags, false, 'jetty')).toEqual(expect.arrayContaining(['d', 'db']));
  expect(learnedKeycaps({ 'shaft.knows-dot': true }, false, 'jetty')).toContain('.');
});
it('the planks and the end post stay put when a row gets shorter', () => {
  const grid = tileGrid(['#'.repeat(6), '=..=', '=nn.=', '~'.repeat(6)], portLegend);
  expect(grid[1]).toEqual(['pier-post', 'boards', 'boards', 'boards', 'boards-bare', 'pier-post']);
  expect(grid[3]).toEqual(Array<string>(6).fill('port-water'));
});
// Par 15 is the taught way, not the least: counted words also cross rows (`8wd3b`), which nothing asks for.
it('counting words across the rows takes fewer moves, though nothing asks for it', () => {
  const session = dismiss(route(start(), '8wd3b7wdt.8bdb3wdwwdw2j0<CR>'));
  expect(session.story.clearedStages).toContain('jetty');
  expect(route(start(), jetty.solution.join('')).world.turn).toBe(jetty.parTurns);
});

it('the way back from a cut rope skips an undo that would land on a crate', () => {
  let session = ['jdb', 'jbb', 'jdlk2l', '3db'].reduce(route, start());
  expect(guideOf(session)?.keys).toEqual(['2', 'u']);
  expect(route(session, 'u').world.engine.lines).toEqual(session.world.engine.lines);
  for (let count = 0; guideOf(session)?.keys.at(-1) === 'u'; count += 1) {
    if (count > 5) throw new Error('The note never leads back');
    session = route(session, guideOf(session)!.keys.join(''));
  }
  expect(session.world.engine.lines[4]).toContain('nnnn,,nnn');
});
