import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createEngine, parseKeys } from '@escape/engine';
import { findPattern } from '../../../../packages/engine/src/motions/search.js';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, solveStage, stageReplayIssue } from '@escape/world';
import { lintStage } from '../../../../tools/maps/lint.js';
import { content, labyrinth, labyrinthLegend, marked, stages } from './content.js';
import { createSession, LABYRINTH_COMMANDS, MARKED_COMMANDS, stageCommands, type Session } from './session.js';
import { sessionSolver } from './solver.js';
import { learnedKeycaps, PlayScreen } from './PlayScreen.js';
import { hoofprints } from './HoofprintGauge.js';
import { readProgress, saveProgress } from './progress.js';
import { darknessFor } from '../scene/darkness.js';
import { tileGrid } from '../scene/tiles.js';
import { figureFrames } from '../scene/fine/people.js';
import { loose } from '../scene/fine/tiles.js';
import { plainText, visibleText } from '../test-utils/visibleText';

vi.mock('../scene/FieldView.js', () => ({ FieldView: () => null }));
const sim = createWorldSim(createEngine());
const storyEngine = createStoryEngine();
const dependencies = { sim, storyEngine, content, stage: labyrinth, legend: labyrinthLegend };
const controller = createSession({ ...dependencies, stages });
function dismiss(session: Session): Session {
  let next = session;
  for (let count = 0; (next.queue.length || next.clearCard) && next.world.status !== 'dead'; count++) {
    if (count > 80) throw new Error('Dialogue loop');
    next = controller.reduce(next, '<CR>');
  }
  return next;
}
const start = () => dismiss(controller.init());
const keys = (session: Session, input: string) => parseKeys(input).reduce(controller.reduce, session);
const route = (session: Session, input: readonly string[]) => input.reduce((current, key) =>
  current.world.status === 'dead' || current.queue.some(item => item.type === 'dialogue' && item.dialogue === 'labyrinth.fuse')
    ? current : controller.reduce(dismiss(current), key), session);
const markup = (session: Session) => renderToStaticMarkup(createElement(PlayScreen, {
  session, stage: labyrinth, legend: labyrinthLegend, content, objectives: [], showSource: false, onAdvance: () => {},
}));
const flags = (session: Session, runes = ['x', 'y', 'z']) => runes.map(rune => Boolean(session.story.flags[`labyrinth.${rune}`]));

it('replays ma /x ?y ?z `a ?u ?v /w `a in nine turns, three hearts and four prints; A lights after the ending', () => {
  const home = route(start(), labyrinth.solution.slice(0, 13));
  expect(home.world.status).toBe('playing');
  expect(home.story.flags['labyrinth.home']).toBe(true);
  expect(home.queue[0]).toMatchObject({ dialogue: 'labyrinth.home' });
  const result = route(start(), labyrinth.solution);
  expect(result.world.status).toBe('cleared');
  expect(result.world.turn).toBe(9);
  expect(result.world.hearts).toBe(3);
  expect(hoofprints(result.world)).toBe(4);
  expect(flags(result, ['x', 'y', 'z', 'u', 'v', 'w'])).toEqual([true, true, true, true, true, true]);
  expect(result.queue).toEqual([{ type: 'dialogue', dialogue: 'labyrinth.out', index: 0 },
    { type: 'cutscene', cutscene: 'labyrinth.end', index: 0 }]);
  expect(result.story.statues).not.toContain('A');
  const end = dismiss(result);
  expect(end.story.statues).toContain('A');
  expect(end.world.stage).toBe('study');
  expect(end.world.script?.id).toBe('study.book');
});
it('for each lever one direction reaches the true one and the other lands on a blot', () => {
  let session = keys(start(), 'ma');
  for (const [way, rune, line, col] of [['/', 'x', 1, 8], ['?', 'y', 12, 3], ['?', 'z', 10, 4], ['?', 'u', 8, 11], ['?', 'v', 8, 8], ['/', 'w', 10, 13]] as const) {
    if (rune === 'u') session = route(session, ['`', 'a']);
    const wrong = keys(dismiss(session), `${way === '/' ? '?' : '/'}${rune}<CR>`);
    expect(wrong.world.engine.cursor, rune).toEqual({ line, col });
    expect(wrong.world.hearts, rune).toBe(2);
    expect(flags(wrong, [rune])).toEqual([false]);
    session = route(session, parseKeys(`${way}${rune}<CR>`));
    expect(flags(session, [rune]), rune).toEqual([true]);
    expect(session.world.hearts, rune).toBe(3);
  }
});
it('the directions change: always / or always ? loses hearts on the way', () => {
  for (const way of ['/', '?']) {
    const result = route(start(), parseKeys(`ma${['x', 'y', 'z'].map(rune => `${way}${rune}<CR>`).join('')}`));
    expect(result.world.hearts, way).toBeLessThan(3);
  }
});
it('lights levers only in order, and requires a return to the stair', () => {
  let session = route(start(), parseKeys('ma?y<CR>?z<CR>'));
  expect(flags(session)).toEqual([false, false, false]);
  session = route(start(), parseKeys('ma/x<CR>?y<CR>?z<CR>'));
  expect(session.world.engine.cursor).toEqual({ line: 12, col: 13 });
  expect(flags(session)).toEqual([true, true, true]);
  expect(session.world.status).toBe('playing');
  session = dismiss(keys(dismiss(session), '`a'));
  expect(session.story.flags['labyrinth.home']).toBe(true);
  expect(route(session, parseKeys('?u<CR>?v<CR>/w<CR>`a')).world.status).toBe('cleared');
});
it('all real and false rune chambers are sealed against walking, gg and G', () => {
  // Use the real simulation; deduplicate positions so the fuse cannot hide reachability.
  for (const input of ['?x<CR>', '?y<CR>', '?z<CR>', '/x<CR>', '/y<CR>', '/z<CR>', '/u<CR>', '/v<CR>', '/w<CR>', '?u<CR>', '?v<CR>', '?w<CR>']) {
    const pocket = dismiss(keys(start(), input));
    const pending = [pocket];
    const visited = new Set<string>();
    while (pending.length) {
      const session = pending.pop()!;
      const at = session.world.engine.cursor;
      const id = `${at.line}:${at.col}`;
      if (visited.has(id)) continue;
      visited.add(id);
      expect(at.line).toBe(pocket.world.engine.cursor.line);
      expect(Math.abs(at.col - pocket.world.engine.cursor.col)).toBeLessThanOrEqual(1);
      for (const command of ['gg', 'G', '0']) expect(keys(session, command).world.engine.cursor).toEqual(at);
      for (const command of ['h', 'j', 'k', 'l']) pending.push(keys(session, command));
    }
    // Real runes sit between two ledges; the false ones are single cells under a blot.
    expect(visited.size).toBe(pocket.world.hearts < 3 ? 1 : 3);
  }
});
it('loses without a mark on turn 12; each retry resets levers, marks, story reactions and prints', () => {
  let attempt = start();
  for (let index = 0; index < 2; index++) {
    let session = dismiss(keys(attempt, '/x<CR>'));
    expect(flags(session)).toEqual([true, false, false]);
    for (let turn = 2; turn <= 12; turn++) session = keys(session, turn % 2 ? 'l' : 'h');
    expect(session.world.turn).toBe(12);
    expect(session.queue[0]).toMatchObject({ dialogue: 'labyrinth.fuse' });
    expect(markup(session)).toContain('Hooves, right behind you. He found you.');
    session = controller.reduce(session, '<CR>');
    expect(markup(session)).toContain('...walked too far. ...too far.');
    const dead = dismiss(session);
    expect(dead.world.status).toBe('dead');
    expect(dead.world.hearts).toBe(0);
    expect(visibleText(markup(dead))).toContain(plainText('whichever misses the blot. Home: `` `a ``.'));
    attempt = controller.reduce(dead, 'j');
    expect(attempt.world.turn).toBe(0);
    expect(attempt.world.hearts).toBe(3);
    expect(attempt.world.engine.lines).toEqual(labyrinth.map);
    expect(attempt.world.engine.cursor).toEqual(labyrinth.start);
    expect(attempt.world.engine.marks).toEqual({});
    expect(flags(attempt)).toEqual([false, false, false]);
    expect(hoofprints(attempt.world)).toBe(0);
  }
  expect(route(attempt, labyrinth.solution).world.status).toBe('cleared');
});
it('fills six gauge slots on idle turns and narrates death at turn 12', () => {
  let session = start();
  for (let turn = 1; turn <= 12; turn++) {
    session = keys(session, turn % 2 ? 'k' : 'j');
    expect(session.world.turn).toBe(turn);
    expect(hoofprints(session.world)).toBe(Math.floor(turn / 2));
    expect(markup(session)).toContain(`Time: ${Math.floor(turn / 2)} of 6 hoofprints`);
  }
  expect(markup(session)).toContain('data-full="true"');
  expect(dismiss(session).world.status).toBe('dead');
});
it('clearing on print six wins over the fuse', () => {
  // Two safe movements and an extra mark before the nine-turn solution: all complete on turn 12.
  const result = route(keys(start(), 'kjma'), labyrinth.solution);
  expect(result.world.turn).toBe(12);
  expect(hoofprints(result.world)).toBe(6);
  expect(result.world.status).toBe('cleared');
  // The Minotaur walks the stair room: three turns spent there cost a heart.
  expect(result.world.hearts).toBe(2);
  expect(result.queue.some(item => item.type === 'dialogue' && item.dialogue === 'labyrinth.fuse')).toBe(false);
  expect(dismiss(result).story.statues).toContain('A');
});
it('restarts a partial attempt cleanly with :e!', () => {
  const reset = keys(dismiss(keys(start(), 'ma/x<CR>')), ':e!<CR>');
  expect(reset.world.engine.lines).toEqual(labyrinth.map);
  expect(reset.world.engine.marks).toEqual({});
  expect(flags(reset)).toEqual([false, false, false]);
  expect(route(reset, labyrinth.solution).world.status).toBe('cleared');
});
it('marked leads into labyrinth, keeping story and starting the main quest; Continue restores it', () => {
  let session = dismiss(controller.resume({ stage: 'marked', story: storyEngine.init(content) }));
  session = dismiss(route(session, marked.solution));
  expect(session.world.stage).toBe('labyrinth');
  expect(session.story.clearedStages).toContain('marked');
  expect(session.story.flags['marked.through']).toBe(true);
  expect(session.story.quests['caves.labyrinth']).toEqual({ step: 0, done: false });
  let stored = '';
  const storage = { getItem: () => stored, setItem: (_key: string, value: string) => { stored = value; }, removeItem: () => {} };
  saveProgress(() => storage, session.stageEntry);
  const progress = readProgress(() => storage, stages.map(entry => entry.stage.id));
  if (!progress) throw new Error('Missing save');
  session = dismiss(controller.resume(progress));
  expect(session.world.stage).toBe('labyrinth');
  expect(session.world.engine.lines).toEqual(labyrinth.map);
  const end = dismiss(route(session, labyrinth.solution));
  expect(end.story.quests['caves.labyrinth']?.done).toBe(true);
  expect(content.worlds.find(world => world.id === 'echo-caves')).toMatchObject({
    stages: ['mouth', 'gallery', 'marked', 'labyrinth', 'study', 'program', 'roll'], castle: 'labyrinth', statue: 'A',
  });
});
it('inherits the marked commands and keycaps, uses darker caves, and supplies distinct rune art', () => {
  expect(stageCommands(labyrinth)).toBe(LABYRINTH_COMMANDS);
  expect(LABYRINTH_COMMANDS).toBe(MARKED_COMMANDS);
  expect(learnedKeycaps({}, false, 'labyrinth')).toEqual(expect.arrayContaining(['ma', '`a', '?']));
  // Every keycap shown is a key the stage accepts.
  const allowed = new Set(labyrinth.allowedCommands);
  for (const cap of learnedKeycaps({}, false, 'labyrinth')) expect(allowed.has(cap[0]!) || allowed.has(cap), cap).toBe(true);
  expect(darknessFor(labyrinth, {})).toEqual({ radius: 2, lights: [] });
  expect(darknessFor(labyrinth, { 'labyrinth.x': true })).toEqual({ radius: 2, lights: [{ line: 10, col: 9 }] });
  const tiles = tileGrid(labyrinth.map, labyrinthLegend);
  for (const [line, col, rune] of [[10, 9, 'x'], [8, 3, 'y'], [12, 13, 'z'], [1, 2, 'u'], [12, 7, 'v'], [2, 12, 'w']] as const) {
    expect(tiles[line]?.[col]).toBe(`rune-lever-${rune}`);
    expect(loose(`rune-lever-${rune}-lit`)?.rects()).toBeDefined();
  }
  expect(loose('rune-lever-x')?.rects()).not.toEqual(loose('rune-lever-y')?.rects());
  expect(loose('rune-lever-y')?.rects()).not.toEqual(loose('rune-lever-z')?.rects());
  expect(new Set(['x', 'y', 'z', 'u', 'v', 'w'].map(rune => JSON.stringify(loose(`rune-lever-${rune}`)?.rects()))).size).toBe(6);
});
it('lints labyrinth with no errors and replays every bundled stage', () => {
  expect(lintStage(labyrinth, labyrinthLegend)).toEqual([]);
  for (const sprite of [...labyrinthLegend.tiles.map(tile => tile.sprite), ...labyrinth.entities.map(entity => entity.sprite)]) {
    // A lever shows its own letter; the minotaur is only heard.
    if (sprite !== 'rune-lever' && sprite !== 'minotaur') expect(loose(sprite) !== undefined || figureFrames(sprite) > 0, sprite).toBe(true);
  }
  for (const { stage, legend } of stages) expect(stageReplayIssue(
    sessionSolver({ sim, storyEngine, content, stage, legend }), stage, legend,
    { learnedCommands: stageCommands(stage), flags: {} }), stage.id).toBeNull();
});
// The stage allows only h j k l, marks, search and n N, so the solver searches every key the player can press (single-
// character patterns). Longer patterns are covered by the brute force below: the stair ends its row, so the only pattern
// starting there is "." and the nearest "." either way is another floor cell. Counts before / and ? are ignored.
it('no search pattern reaches the stair from the last rune of either level', () => {
  const lines = labyrinth.map;
  const patterns = new Set(lines.flatMap(line => Array.from(line, (_, from) => Array.from(line.slice(from), (_, length) =>
    line.slice(from, from + length + 1))).flat()));
  for (const from of [{ line: 12, col: 13 }, { line: 2, col: 12 }]) {
    for (const pattern of patterns) for (const forward of [true, false]) {
      expect(findPattern(lines, from, pattern, forward), `${forward ? '/' : '?'}${pattern}`).not.toEqual(labyrinth.start);
    }
  }
  // Codex's route: a long pattern used to land on the stair and skip ma.
  const skip = route(start(), parseKeys('/x<CR>?y<CR>?z<CR>?...########<CR>?u<CR>?v<CR>/w<CR>?...########<CR>'));
  expect(skip.world.status).not.toBe('cleared');
  // Codex's second route: a counted G kept the column and the short stair row clamped it home. G is switched off here.
  const jump = route(start(), parseKeys('/x<CR>?y<CR>?z<CR>6G?u<CR>?v<CR>/w<CR>6G'));
  expect(jump.world.status).not.toBe('cleared');
  expect(labyrinth.allowedCommands).not.toContain('G');
});
// Par 9 follows from the tests above: every rune is sealed, so six levers take six searches; the stair must be entered
// again after z and after w, which only a mark does; and the mark itself takes a turn. The search over every key is opt-in.
//   PROVE=1 npx vitest run apps/game/src/play2/labyrinth.test.ts
it.skipIf(process.env.PROVE === undefined)('proof: par 9 over every allowed command', () => {
  const vocabulary = { learnedCommands: [...labyrinth.allowedCommands ?? []], flags: {} };
  // Without the blots: they only take hearts, so a route that is too long without them is too long with them.
  const empty = { ...labyrinth, entities: labyrinth.entities.filter(entity => entity.kind !== 'blot') };
  const result = solveStage(sessionSolver({ ...dependencies, stage: empty }), empty, labyrinthLegend, vocabulary, { maxTurns: labyrinth.parTurns, maxExpanded: 5_000_000 });
  expect(result?.turns).toBe(labyrinth.parTurns);
}, 1_800_000);
