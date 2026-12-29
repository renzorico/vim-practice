import { expect, it, vi } from 'vitest';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, solveStage, stageReplayIssue } from '@escape/world';
import { lintStage } from '../../../../tools/maps/lint.js';
import { content, gallery, galleryLegend, mouth, stages } from './content.js';
import { createSession, GALLERY_COMMANDS, stageCommands, type Session } from './session.js';
import { sessionSolver } from './solver.js';
import { learnedKeycaps } from './PlayScreen.js';
import { readProgress, saveProgress } from './progress.js';
import { darknessAlpha, darknessFor } from '../scene/darkness.js';
import { tileGrid } from '../scene/tiles.js';
import { loose } from '../scene/fine/tiles.js';
import { proof } from './proof.js';

vi.mock('../scene/FieldView.js', () => ({ FieldView: () => null }));
const sim = createWorldSim(createEngine());
const storyEngine = createStoryEngine();
const dependencies = { sim, storyEngine, content, stage: gallery, legend: galleryLegend };
const controller = createSession({ ...dependencies, stages: stages.slice(0, stages.findIndex(entry => entry.stage.id === 'gallery') + 1) });
function dismiss(session: Session): Session {
  let next = session;
  for (let count = 0; (next.queue.length || next.clearCard); count++) {
    if (count > 80) throw new Error('Dialogue loop');
    next = controller.reduce(next, '<CR>');
  }
  return next;
}
const start = () => dismiss(controller.init());
const keys = (session: Session, input: string) => parseKeys(input).reduce(controller.reduce, session);
const route = (session: Session, input: readonly string[]) => input.reduce((current, key) => controller.reduce(dismiss(current), key), session);

it('follows whole words past the decoys, including the keyword after punctuation', () => {
  let session = keys(start(), '*');
  expect(session.world.engine.cursor).toEqual({ line: 3, col: 7 });
  expect(keys(session, '#').world.engine.cursor).toEqual(gallery.start);
  // On the ledge before a word, `*` takes the word ahead.
  session = keys(session, 'w');
  expect(session.world.engine.cursor).toEqual({ line: 3, col: 10 });
  expect(keys(session, '2*').world.engine.cursor).toEqual({ line: 7, col: 6 });
});
it.each([
  ['*w', '*', 5, 2], ['*w2*2b', '*', 9, 2], ['*w2*2b', '#', 13, 15], ['*w2*2b2*w', '*', 9, 9],
])('after %s a plain %s lands in a closed room, on a blot', (before, key, line, col) => {
  const good = keys(start(), before);
  expect(good.world.hearts).toBe(gallery.hearts);
  const hit = keys(good, key);
  expect(hit.world.engine.cursor).toEqual({ line, col });
  expect(hit.world.hearts).toBe(gallery.hearts - 1);
});
it.each([['*2b', 5, 17], ['*w2*w', 9, 17]])('a wrong word (%s) leads to a closed room, and # comes back from it', (before, line, col) => {
  const at = keys(start(), before);
  const wrong = keys(at, '*');
  expect(wrong.world.engine.cursor).toEqual({ line, col });
  expect(wrong.world.hearts).toBe(gallery.hearts);
  expect(keys(wrong, '#').world.engine.cursor.line).toBe(at.world.engine.cursor.line);
});
it('the good lamp is above: # lands on it, and every road round costs more', () => {
  const atLamp = keys(start(), '*w2*2b2*w');
  expect(keys(atLamp, '#').world.engine.cursor).toEqual({ line: 11, col: 7 });
  expect(keys(atLamp, '2*').world.engine.cursor).toEqual({ line: 11, col: 7 });
});
it('ends every chamber on a word, so no punctuation search links the chambers', () => {
  // With chambers ending in `=#`, the solver cleared in 7: `2#` on the last `=` searched `=#` down to row 11.
  for (const row of gallery.map.filter(line => !/^#+$/.test(line))) expect(row, row).not.toMatch(/=#$/);
  expect(dismiss(route(start(), parseKeys('w#w2#b#w<CR>'))).world.status).toBe('playing');
});
it('keeps the inkwell decoy sealed: nothing from the start lands where there is no way out', () => {
  // With a ledge after the first ink, `w#` searched inkwell from it and left the player in a chamber with no other word.
  expect(gallery.map[1]).toMatch(/^#=ink#/);
  for (const input of ['w#', 'e#', 'e*', 'ew#']) expect(keys(start(), input).world.engine.cursor.line, input).not.toBe(1);
});
it('replays the par route with three hearts, then dialogue, flag and ending in order', () => {
  const atEcho = route(start(), gallery.solution);
  expect(atEcho.queue[0]).toMatchObject({ dialogue: 'gallery.talk' });
  expect(atEcho.world.flags['gallery.through']).not.toBe(true);
  let session = controller.reduce(atEcho, '<CR>');
  expect(session.world.status).toBe('playing');
  session = controller.reduce(session, '<CR>');
  expect(session.queue[0]).toMatchObject({ cutscene: 'gallery.end' });
  expect(session.world.flags['gallery.through']).toBe(true);
  session = dismiss(session);
  expect(session.world.status).toBe('cleared');
  expect(session.world.turn).toBe(gallery.parTurns);
  expect(session.world.hearts).toBe(3);
});
it('keeps the Mouth ending ahead of gallery entry and carries story and quest progress', () => {
  const mouthEntry = dismiss(controller.resume({ stage: 'mouth', story: storyEngine.init(content) }));
  let session = route(mouthEntry, mouth.solution);
  while (session.queue[0] && session.queue[0].type !== 'cutscene') session = controller.reduce(session, '<CR>');
  expect(session.world.stage).toBe('mouth');
  expect(session.queue[0]).toMatchObject({ cutscene: 'mouth.end' });
  session = controller.reduce(session, '<CR>');
  expect(session.clearCard).toBe(true);
  session = controller.reduce(session, '<CR>');
  expect(session.world.stage).toBe('gallery');
  expect(session.queue[0]).toMatchObject({ dialogue: 'gallery.intro' });
  expect(session.story.flags['mouth.through']).toBe(true);
  expect(session.story.quests['caves.gallery']).toEqual({ step: 0, done: false });
  session = dismiss(route(dismiss(session), gallery.solution));
  expect(session.story.quests['caves.gallery']).toEqual({ step: 1, done: true });
});
it('offers gallery search keys immediately while the Mouth rejects star', () => {
  expect(stageCommands(gallery)).toEqual(GALLERY_COMMANDS);
  expect(learnedKeycaps({}, false, 'gallery')).toEqual(expect.arrayContaining(['*', '#', 'n', 'N']));
  // The status bar shows only keys that work here.
  expect(learnedKeycaps({}, false, 'gallery').filter(key => !gallery.allowedCommands?.includes(key))).toEqual([]);
  const before = dismiss(controller.resume({ stage: 'mouth', story: storyEngine.init(content) }));
  const after = keys(before, '*');
  expect(after.world.turn).toBe(0);
  expect(after.lastEvents).toContainEqual(expect.objectContaining({ type: 'engine-error', error: expect.objectContaining({ code: 'not-allowed' }) }));
});
it('Continue restores gallery and the world lists both cave stages', () => {
  let stored = '';
  const storage = { getItem: () => stored, setItem: (_key: string, value: string) => { stored = value; }, removeItem: () => {} };
  const session = start();
  expect(saveProgress(() => storage, session.stageEntry)).toBe(true);
  const progress = readProgress(() => storage, stages.map(entry => entry.stage.id));
  if (!progress) throw new Error('Missing save');
  expect(controller.resume(progress).world.stage).toBe('gallery');
  expect(controller.resume(progress).story).toEqual(session.stageEntry.story);
  expect(content.worlds.find(world => world.id === 'echo-caves')?.stages).toEqual(['mouth', 'gallery', 'marked', 'labyrinth', 'study', 'program', 'roll']);
});
it('lints gallery and replays every bundled stage', () => {
  expect(lintStage(gallery, galleryLegend)).toEqual([]);
  for (const { stage, legend } of stages) expect(stageReplayIssue(
    sessionSolver({ sim, storyEngine, content, stage, legend }), stage, legend,
    { learnedCommands: stageCommands(stage), flags: {} }), stage.id).toBeNull();
});
it('draws carved letters and darkness without lights', () => {
  const darkness = darknessFor(gallery, {});
  expect(darkness).toEqual({ radius: 3, lights: [] });
  expect(darknessAlpha({ line: 7, col: 2 }, gallery.start, darkness)).toBe(0);
  const grid = tileGrid(gallery.map, galleryLegend);
  for (const tile of galleryLegend.tiles.filter(tile => tile.sprite === 'echo-rune')) {
    expect(loose(`echo-rune-${tile.char}`)?.rects()).toBeDefined();
  }
  expect(grid[1]?.[2]).toBe('echo-rune-i');
});
it('refuses / and ?: a typed search found the lone . of the exit in one turn', () => {
  // Every character on the map, searched either way, leaves the cursor where it was.
  const chars = new Set(gallery.map.join('').replace(/\s/g, ''));
  for (const input of [...[...chars].flatMap(char => [`/${char}<CR>`, `?${char}<CR>`]), '/key<CR>']) {
    expect(keys(start(), input).world.engine.cursor, input).toEqual(gallery.start);
  }
  // Learned in the Mouth, so the toast says it is off here, not that it is still to come.
  expect(keys(start(), '/.<CR>').lastEvents).toEqual([{ type: 'engine-error', error: { code: 'not-allowed', message: '/ does nothing here.' } }]);
});
it('none of the counted shortcuts Codex found clears it early', () => {
  for (const input of ['23e', '8Ge', '22we', '80%e', '6<C-d>e']) {
    const tried = dismiss(keys(start(), `${input}<CR>`));
    expect(tried.world.status, input).toBe('playing');
  }
});
proof('par is the true optimum: the first clear over every key the Gallery allows is at par', () => {
  // Uniform-cost search: a clear found at par means every shorter route was tried first. (A null under par could
  // also mean the budget ran out, so it proves nothing on its own.)
  const best = solveStage(sessionSolver(dependencies), gallery, galleryLegend,
    { learnedCommands: [...stageCommands(gallery)], flags: {} }, { maxTurns: gallery.parTurns, maxExpanded: 30_000 });
  expect(best?.turns).toBe(gallery.parTurns);
}, 120_000);
it('stepping onto the blots instead of counting costs moves and hearts', () => {
  const session = dismiss(route(start(), parseKeys('*w**2b**w#w*w<CR>')));
  expect(session.world.status).toBe('cleared');
  expect(session.world.turn).toBe(gallery.parTurns + 2);
  expect(session.world.hearts).toBe(gallery.hearts - 2);
});
