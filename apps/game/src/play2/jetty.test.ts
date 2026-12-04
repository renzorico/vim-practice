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
function move(session: Session, line: number, col: number): Session {
  const result = sim.apply(session.world, [{ type: 'move-player', to: { line, col } }], jetty, portLegend);
  return { ...session, world: result.state, lastEvents: result.events };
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
it('introduces the ferry, then teaches d and db on the first interaction', () => {
  expect(controller.init().queue[0]).toMatchObject({ dialogue: 'jetty.intro' });
  const asked = keys(start(), '<CR>');
  expect(queued(asked)).toEqual(['jetty.bitt-ask']);
  const taught = dismiss(asked);
  expect(taught.story.flags['jetty.asked']).toBe(true);
  expect(queued(keys(taught, '<CR>'))).toEqual(['jetty.bitt-wait']);
  expect(learnedKeycaps(taught.story.flags, false, 'jetty')).toEqual(expect.arrayContaining(['d', 'db']));
  expect(learnedKeycaps({ 'shaft.knows-dot': true }, false, 'jetty')).toContain('.');
  expect(keys(taught, 'd').world.engine.pendingKeys.join('')).toBe('d');
});
it('db from (3,20) deletes only the nets and lands at (3,14), remapping Bitt and the post', () => {
  const deleted = keys(move(start(), 3, 20), 'db');
  expect(deleted.world.engine.cursor).toEqual({ line: 3, col: 14 });
  expect(deleted.world.engine.lines[3]).toBe('~~~H..ccccc............=~');
  expect(deleted.world.entities.find(entity => entity.id === 'bitt')?.at).toEqual({ line: 3, col: 22 });
  expect(deleted.lastEvents).toContainEqual(expect.objectContaining({ type: 'command', command: expect.objectContaining({ id: 'd', motion: 'b' }) }));
  expect(queued(deleted)).toEqual(['jetty.again']);
});
it.each(['dw', 'de', 'db', 'dt.'])('%s from the start bumps fixed without spending a turn', input => {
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
it.each(['nets', 'crates'])('clears both piles %s first, teaches repeat once, and never rewinds the clear flag', first => {
  const asked = dismiss(keys(start(), '<CR>'));
  const one = keys(move(asked, 3, first === 'nets' ? 20 : 11), 'db');
  expect(queued(one)).toEqual(['jetty.again']);
  const next = first === 'nets' ? 'b.' : 'f=bdb';
  const cleared = route(dismiss(one), next);
  expect(queued(cleared)).toEqual(['jetty.clear']);
  expect(cleared.world.firedTriggers.filter(id => id === 'jetty.clear')).toHaveLength(1);
  const ready = dismiss(cleared);
  expect(ready.story.flags['jetty.clear']).toBe(true);
  expect(ready.story.flags['jetty.knows-dot']).toBe(true);
  expect(ready.world.engine.lines[3]).toBe('~~~H..............=~');
  const undone = keys(ready, 'u');
  expect(undone.story.flags['jetty.clear']).toBe(true);
  expect(queued(undone)).toEqual([]);
  expect(queued(keys(undone, '<C-r>'))).toEqual([]);
  expect(queued(keys(move(ready, 3, 16), '<CR>'))).toEqual(['jetty.bitt-done']);
});
it('keeps Bitt exclusive and sets jetty.asked when clearing before asking him', () => {
  const cleared = dismiss(route(start(), 'bdbb.'));
  expect(cleared.story.flags['jetty.asked']).toBe(true);
  expect(queued(keys(move(cleared, 3, 16), '<CR>'))).toEqual(['jetty.bitt-done']);
});
it('Ream waits before the clear and gives both through lines afterwards', () => {
  expect(queued(keys(move(start(), 1, 5), '<CR>'))).toEqual(['jetty.ream-wait']);
  const ready = dismiss(route(start(), '<CR>bdbb.8l2<C-u>5db'));
  expect(ready.story.flags['jetty.quay']).toBe(true);
  const through = keys(move(ready, 1, 5), '<CR>');
  expect(queued(through)).toEqual(['jetty.ream-through']);
  const lines = content.dialogues.find(item => item.id === 'jetty.ream-through')!.lines;
  let session = through;
  for (const line of lines) {
    expect(visibleText(screen(session))).toContain(plainText(line.text));
    session = controller.reduce(session, '<CR>');
  }
  expect(session.world.status).toBe('cleared');
  expect(session.queue[0]).toMatchObject({ cutscene: 'jetty.end' });
  expect(screen(session)).not.toContain('To be continued.');
  expect(dismiss(session).world.stage).toBe('warehouse');
});
it('the par route clears with all three hearts; one db at a time on the quay takes four turns more', () => {
  const through = route(start(), '<CR>bdbb.7b5dbh<CR>');
  expect(through.world.turn).toBe(jetty.parTurns);
  expect(through.world.hearts).toBe(3);
  expect(dismiss(through).story.clearedStages).toContain('jetty');
  const slow = route(start(), '<CR>bdbb.7bdbb.b.b.b.h<CR>');
  expect(slow.world.turn).toBe(jetty.parTurns + 4);
  // The old par route (Codex found `7b`, 2026-12-04): scrolling to the quay costs a turn more.
  expect(route(start(), '<CR>bdbb.8l2<C-u>5dbh<CR>').world.turn).toBe(jetty.parTurns + 1);
});
it('the quay piles block the way to Ream: walking or jumping past them bumps', () => {
  const quay = dismiss(route(start(), '<CR>bdbb.8l2<C-u>'));
  for (const input of ['h', '9h', 'b', '0']) expect(keys(quay, input).world.engine.cursor, input).toEqual(quay.world.engine.cursor);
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

it.each([
  { id: 'bitt-ask', target: 'bitt', asked: false, clear: false },
  { id: 'bitt-wait', target: 'bitt', asked: true, clear: false },
  { id: 'bitt-done', target: 'bitt', asked: true, clear: true },
  { id: 'ream-wait', target: 'ream', asked: false, clear: false },
  { id: 'ream-ask', target: 'ream', asked: true, clear: true, met: false, quay: false },
  { id: 'quay-ask', target: 'ream', asked: true, clear: true, met: true, quay: false },
  { id: 'ream-through', target: 'ream', asked: true, clear: true, met: true, quay: true },
])('presents every line of $id exclusively in its state', ({ id, target, asked, clear, met = false, quay = false }) => {
  const initial = start();
  const flags = { ...initial.story.flags, 'jetty.asked': asked, 'jetty.clear': clear,
    'jetty.bitt-settled': asked || clear, 'jetty.met-bitt': met, 'jetty.ready': met && clear, 'jetty.quay': quay };
  const ready = { ...initial, story: { ...initial.story, flags }, world: { ...initial.world, flags } };
  let session = keys(move(ready, target === 'bitt' ? 3 : 1, target === 'bitt' ? 27 : 5), '<CR>');
  expect(queued(session)).toEqual([`jetty.${id}`]);
  const dialogue = content.dialogues.find(item => item.id === `jetty.${id}`)!;
  for (const [index, line] of dialogue.lines.entries()) {
    expect(session.queue[0]?.index).toBe(index);
    expect(visibleText(screen(session))).toContain(plainText(line.text));
    session = controller.reduce(session, '<CR>');
  }
  expect(queued(session)).not.toContain(`jetty.${id}`);
});
it('checks the motion after d against the stage: dT. is off because T is (Codex found it deleted the nets)', () => {
  const session = keys(start(), 'b');
  const rejected = keys(session, 'dT.');
  expect(rejected.world.engine.lines).toEqual(session.world.engine.lines);
  expect(rejected.lastEvents).toContainEqual(expect.objectContaining({ type: 'engine-error', error: expect.objectContaining({ code: 'not-allowed' }) }));
});
it('needs Bitt as well as Ream: skip him and Ream sends you back; talk to him after and Ream lets you through', () => {
  const skipped = keys(move(dismiss(route(start(), 'bdbb.8l2<C-u>5db')), 1, 5), '<CR>');
  expect(skipped.world.status).toBe('playing');
  expect(queued(skipped)).toEqual(['jetty.ream-ask']);
  // Bitt's quest step waits for the talk itself: clearing the piles alone does not tick it.
  expect(dismiss(skipped).story.flags['jetty.met-bitt']).not.toBe(true);
  expect(content.quests.find(quest => quest.id === 'port.jetty')?.steps[0]?.completeWhen)
    .toEqual({ type: 'flag', flag: 'jetty.met-bitt', value: true });
  // Back down to Bitt, then up to Ream again.
  // The row shrank when the piles went, so Bitt now stands at (3,17).
  const bitt = keys(move(dismiss(skipped), 3, 16), '<CR>');
  expect(dismiss(bitt).story.flags['jetty.ready']).toBe(true);
  // A turn passes (the quay is checked each turn), then up to Ream.
  const through = keys(move(dismiss(keys(dismiss(bitt), 'h')), 1, 5), '<CR>');
  expect(dismiss(through).story.clearedStages).toContain('jetty');
});
it('the quay counts only once the lower jetty is ready, so Ream never waves you through early (Codex)', () => {
  const early = route(start(), '<CR>bdbb.3h2k<CR>3f.5db');
  expect(early.world.status).not.toBe('cleared');
  // Clear the quay first (up from Bitt's end, walk back to the plank past the piles), then the lower jetty.
  const quayFirst = dismiss(route(start(), '<CR>2<C-u>13h5db'));
  expect(quayFirst.world.engine.lines[1]).toBe('~~~H.................=');
  expect(quayFirst.story.flags['jetty.quay']).not.toBe(true);
  const lower = dismiss(route(move(quayFirst, 3, 27), 'bdbb.'));
  expect(lower.story.flags['jetty.ready']).toBe(true);
  // The quay is checked every turn, so the next one counts it.
  expect(dismiss(keys(lower, 'h')).story.flags['jetty.quay']).toBe(true);
});
