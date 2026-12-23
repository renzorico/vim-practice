import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, stageReplayIssue } from '@escape/world';
import { lintStage } from '../../../../tools/maps/lint.js';
import { archive, archiveLegend, content, reading, readingLegend, stages } from './content.js';
import { ARCHIVE_COMMANDS, createSession, stageCommands, type Session } from './session.js';
import { sessionSolver } from './solver.js';
import { learnedKeycaps, PlayScreen } from './PlayScreen.js';
import { readProgress, saveProgress } from './progress.js';
import { activeGuide } from './guides.js';
import { signsFor } from './stageGuides.js';
import { tileGrid } from '../scene/tiles.js';
import { bufferSize, cameraTarget } from '../scene/camera.js';
import { plainText, visibleText } from '../test-utils/visibleText';

vi.mock('../scene/FieldView.js', () => ({ FieldView: () => null }));
const sim = createWorldSim(createEngine());
const storyEngine = createStoryEngine();
const controller = createSession({ sim, storyEngine, content, stages: stages.slice(0, stages.findIndex(entry => entry.stage.id === 'archive') + 1), stage: archive, legend: archiveLegend });
function dismiss(session: Session): Session {
  let next = session;
  for (let count = 0; (next.queue.length || next.clearCard); count++) {
    if (count > 80) throw new Error('Dialogue loop');
    next = controller.reduce(next, '<CR>');
  }
  return next;
}
const start = () => {
  const story = storyEngine.init(content);
  return dismiss(controller.resume({ stage: 'archive', story: { ...story, quests: { 'library.archive': { step: 0, done: false } } } }));
};
const keys = (session: Session, input: string) => parseKeys(input).reduce(controller.reduce, session);
const route = (session: Session, input: readonly string[]) => input.reduce((current, key) => controller.reduce(dismiss(current), key), session);
const markup = (session: Session) => renderToStaticMarkup(createElement(PlayScreen, {
  session, stage: archive, legend: archiveLegend, content, objectives: [], showSource: false, onAdvance: () => {},
}));
it('enters archive only after reading.end, preserving story and starting its quest', () => {
  const previous = createSession({ sim, storyEngine, content, stages, stage: reading, legend: readingLegend });
  let session = route(dismiss(previous.init()), reading.solution);
  while (session.queue[0]?.type !== 'cutscene') session = controller.reduce(session, '<CR>');
  expect(session.world.stage).toBe('reading');
  expect(session.queue[0]).toMatchObject({ cutscene: 'reading.end' });
  session = controller.reduce(session, '<CR>');
  expect(session.clearCard).toBe(true);
  session = controller.reduce(session, '<CR>');
  expect(session.world.stage).toBe('archive');
  expect(session.queue[0]).toMatchObject({ dialogue: 'archive.intro' });
  expect(session.story.clearedStages).toContain('reading');
  expect(session.story.flags['reading.through']).toBe(true);
  expect(session.story.quests['library.archive']).toEqual({ step: 0, done: false });
  expect(content.worlds.find(world => world.id === 'library')?.stages).toEqual(['stacks', 'reading', 'archive', 'notary', 'contract']);
});
const letters = (session: Session) => session.world.engine.lines.map(line => line.charAt(0) || '.').join('');
const guideNow = (session: Session) => activeGuide(content, session.story, session.world);
const settled = (input: string) => route(start(), parseKeys(input));

it('fits one screen, with one shelf per paragraph', () => {
  expect(letters(start())).toBe('|.xx.aa.bb..|');
  expect(new Set(archive.map.filter(line => line !== '').map(line => line.length))).toEqual(new Set([26]));
});
it('moves the shelf, then copies the blue one: the goal, the keys and the label agree at every stop', () => {
  const stops = [['', ['d', 'a', 'p'], 2, 'one paragraph'], ['dap', ['p'], 7, 'it goes here'],
    ['dap2}p', ['y', 'i', 'p'], 2, 'copy this one'], ['dap2}p3Gyip', ['p'], 10, 'the copy goes here']] as const;
  for (const [input, keycaps, line, text] of stops) {
    const session = settled(input);
    expect(guideNow(session)?.keys, input).toEqual(keycaps);
    expect(guideNow(session)?.standAt?.[0]?.line, input).toBe(line);
    expect(signsFor(session.world), input).toEqual([{ line, from: 0, to: 25, text }]);
  }
  expect(settled('dap2}p').story.quests['library.archive']).toEqual({ step: 1, done: false });
});
it.each([
  ['the authored route', 'dap2}p3Gyip11Gp', 7],
  ['the shelf put with P', 'dap9GP3Gyip12GP', 7],
  ['the copy made first', '6Gyip11Gp3Gdap2}p', 8],
  ['the keys from before', '3G3ddjjj2jp3G2yy11Gp', 11],
] as const)('clears by %s', (_label, input, turns) => {
  const session = settled(input);
  expect(letters(session)).toBe('|.aa.bb.xx.aa.|');
  expect(session.world.status).toBe('cleared');
  expect(session.world.turn).toBe(turns);
  expect(session.queue.map(item => item.type === 'dialogue' ? item.dialogue : item.type === 'cutscene' ? item.cutscene : item.type))
    .toEqual(['archive.done', 'archive.end']);
  expect(session.story.quests['library.archive']?.done).toBe(true);
});
it.each([
  // `dip` leaves the empty row behind, `yap` brings one too many, and a put in the wrong gap: `u` is the way back.
  // `dl` thins a shelf, and three `dd` leave nothing worth putting back.
  'dip', 'dap2}p3Gyap11Gp', 'dap}p', 'dd', 'dldap2}p', '3Gddkdddd',
])('asks for undo after %s, and undo brings the guide back', input => {
  const wrong = settled(input);
  expect(wrong.world.status).toBe('playing');
  expect(guideNow(wrong)?.keys).toEqual(['u']);
  expect(signsFor(wrong.world)).toEqual([]);
  let back = wrong;
  for (let count = 0; count < 4 && guideNow(back)?.keys[0] === 'u'; count++) back = route(back, ['u']);
  expect(guideNow(back)?.keys).not.toEqual(['u']);
});
it('asks for the copy again when something else was copied', () => {
  expect(guideNow(settled('dap2}p3Gyy'))?.keys).toEqual(['y', 'i', 'p']);
  expect(guideNow(settled('dap3Gyip'))?.keys).toEqual(['u']);
});
it('draws an empty row across the whole room: the first cell to stand on, the rest dark', () => {
  const grid = tileGrid(archive.map, archiveLegend);
  expect(grid[1]).toEqual(['archive-aisle', ...Array<string>(25).fill('aisle-bare')]);
  expect(grid[2]).toEqual(Array<string>(26).fill('misfiled-shelf'));
});
it('plays the exact intro, filed dialogue and ending in order', () => {
  let session = controller.init();
  for (const line of content.dialogues.find(item => item.id === 'archive.intro')!.lines) {
    expect(visibleText(markup(session))).toContain(plainText(line.text));
    session = controller.reduce(session, '<CR>');
  }
  for (const [keys, id] of [['dap', 'archive.lifted'], ['2}p', 'archive.moved'], ['3Gyip11Gp', 'archive.done']] as const) {
    session = route(session, parseKeys(keys));
    for (const line of content.dialogues.find(item => item.id === id)!.lines) {
      expect(visibleText(markup(session))).toContain(plainText(line.text));
      session = controller.reduce(session, '<CR>');
    }
  }
  for (const beat of content.cutscenes.find(item => item.id === 'archive.end')!.beats) {
    if (beat.type !== 'line') throw new Error('Expected line');
    expect(visibleText(markup(session))).toContain(plainText(beat.line.text));
    session = controller.reduce(session, '<CR>');
  }
  expect(markup(session)).toContain('cleared');
  session = controller.reduce(session, '<CR>');
  expect(markup(session)).toContain('To be continued.');
});
it('gates paragraph objects, exposes the keycaps and restores Archive through Continue', () => {
  expect(stageCommands(archive)).toEqual(ARCHIVE_COMMANDS);
  expect(learnedKeycaps({}, false, 'archive')).toEqual(expect.arrayContaining(['dap', 'yap', '}', 'G', 'P']));
  const before = dismiss(controller.resume({ stage: 'reading', story: start().story }));
  const rejected = keys(before, 'dap');
  expect(rejected.world.engine.lines).toEqual(reading.map);
  expect(rejected.lastEvents).toContainEqual(expect.objectContaining({ type: 'engine-error', error: expect.objectContaining({ code: 'not-allowed' }) }));
  let stored = '';
  const storage = { getItem: () => stored, setItem: (_key: string, value: string) => { stored = value; }, removeItem: () => {} };
  const session = keys(start(), 'dap');
  expect(saveProgress(() => storage, session.stageEntry)).toBe(true);
  const progress = readProgress(() => storage, stages.map(entry => entry.stage.id));
  if (!progress) throw new Error('Missing save');
  expect(controller.resume(progress).world.engine.lines).toEqual(archive.map);
  expect(controller.resume(progress).world.stage).toBe('archive');
});
it('keeps the cursor visible after }, gg and G as the buffer grows from 13 to 15 rows', () => {
  for (const session of [keys(start(), '}'), keys(start(), 'gg'), keys(start(), 'G'), keys(start(), 'dap}}p')]) {
    const cursor = session.world.engine.cursor;
    const target = cameraTarget(bufferSize(session.world.engine.lines), { width: 480, height: 192 }, cursor, 3);
    expect((cursor.line + 0.5) * 16).toBeGreaterThanOrEqual(target.y - 32);
    expect((cursor.line + 0.5) * 16).toBeLessThanOrEqual(target.y + 32);
  }
});
it('lints Archive and passes every stage replay', () => {
  expect(lintStage(archive, archiveLegend)).toEqual([]);
  for (const { stage, legend } of stages) expect(stageReplayIssue(
    sessionSolver({ sim, storyEngine, content, stage, legend }), stage, legend,
    { learnedCommands: stageCommands(stage), flags: {} }), stage.id).toBeNull();
});
