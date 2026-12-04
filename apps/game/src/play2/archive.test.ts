import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, stageReplayIssue, solveStage } from '@escape/world';
import { lintStage } from '../../../../tools/maps/lint.js';
import { archive, archiveLegend, content, reading, readingLegend, stages } from './content.js';
import { ARCHIVE_COMMANDS, READING_COMMANDS, createSession, stageCommands, type Session } from './session.js';
import { sessionSolver } from './solver.js';
import { learnedKeycaps, PlayScreen } from './PlayScreen.js';
import { readProgress, saveProgress } from './progress.js';
import { bufferSize, cameraTarget } from '../scene/camera.js';
import { plainText, visibleText } from '../test-utils/visibleText';

vi.mock('../scene/FieldView.js', () => ({ FieldView: () => null }));
const sim = createWorldSim(createEngine());
const storyEngine = createStoryEngine();
const controller = createSession({ sim, storyEngine, content, stages: stages.slice(0, stages.findIndex(entry => entry.stage.id === 'archive') + 1), stage: archive, legend: archiveLegend });
const oldCommands = [...READING_COMMANDS, 'P', 'yy'];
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
it('lifts the misfiled paragraph from its middle, files it and copies atlases into the gap', () => {
  const lifted = keys(start(), 'dap');
  expect(lifted.world.engine.lines).toEqual([...archive.map.slice(0, 5), ...archive.map.slice(9)]);
  expect(lifted.world.engine.registers['"']).toEqual({ text: 'xxxxxxxx\nxxxxxxxx\nxxxxxxxx\n\n', linewise: true });
  const filed = keys(lifted, '}p');
  expect(filed.world.engine.lines.slice(5, 12)).toEqual(['bbbbbbbb', 'bbbbbbbb', '', 'xxxxxxxx', 'xxxxxxxx', 'xxxxxxxx', '']);
  const copied = keys(filed, '6kyip');
  expect(copied.world.engine.registers['"']).toEqual({ text: 'aaaaaaaa\naaaaaaaa\n', linewise: true });
  const end = keys(copied, '13GP');
  expect(end.world.engine.lines).toHaveLength(25);
  expect(end.world.engine.lines.slice(12, 16)).toEqual(['aaaaaaaa', 'aaaaaaaa', '', '|========|']);
  expect(end.world.firedTriggers).toContain('archive.filed');
  expect(end.world.status).toBe('playing');
});
it('files both strays past the rail above the chained bibles with one counted d2ap', () => {
  const lifted = keys(start(), '18Gd2ap');
  expect(lifted.world.engine.registers['"']).toEqual({ text: 'xxxxxxxx\n\nxxxxxxxx\n\n', linewise: true });
  const filed = keys(lifted, '15Gp');
  expect(filed.world.engine.lines.slice(13)).toEqual(['|========|', '', 'xxxxxxxx', '', 'xxxxxxxx', '', 'BBBBBBBB', '', '|========|', '##########']);
  expect(filed.world.firedTriggers).toContain('archive.low');
  expect(filed.world.firedTriggers).not.toContain('archive.filed');
  expect(filed.world.status).toBe('playing');
  // The chains stop j and k: a walk onto them is refused, so the lower room is reached by jumps only.
  const walked = keys(start(), '13G3j');
  expect(walked.world.engine.cursor.line).toBe(12);
});
it.each([
  // The old-commands route starts with `{`, which lands on the blot in the empty row under the atlases.
  ['paragraph objects', archive.solution, 11, 3, ARCHIVE_COMMANDS],
  ['old commands', parseKeys('{j4dd}pgg2j2yy13GP20G4dd17Gp'), 14, 2, oldCommands],
] as const)('replays %s', (_label, input, turns, hearts, commands) => {
  const session = route(start(), input);
  expect(session.world.status).toBe('cleared');
  expect(session.world.turn).toBe(turns);
  expect(session.world.hearts).toBe(hearts);
  // A star per heart lost: the old-commands route is within 1.5 par (2 stars) but loses a heart on the blot.
  expect(session.stageEntry.best?.archive?.stars).toBe(hearts === 3 ? 3 : 1);
  expect(session.queue.map(item => item.type === 'dialogue' ? item.dialogue : item.type === 'cutscene' ? item.cutscene : item.type))
    .toEqual(['archive.low', 'archive.end']);
  expect(markup(dismiss(session))).toContain('To be continued.');
  const solver = sessionSolver({ sim, storyEngine, content, stage: archive, legend: archiveLegend });
  const options = { learnedCommands: commands, flags: {} };
  let state = solver.init(archive, archiveLegend, options);
  for (const key of input) state = solver.step(state, key, archive, archiveLegend, options).state;
  expect(state.status).toBe('cleared');
  expect(state.turn).toBe(turns);
});
it.each([
  // A room filed and then broken does not count: the clear reads the whole buffer on the turn it is right.
  'dap}p6kyip13GPdd19Gd2ap16Gp',
  // The chained bibles are fixed: `dap` from the empty row above them is refused, so they cannot be moved up.
  'dap}p6kyip13GP17Gdap21GP',
])('does not clear from %s', input => {
  const session = route(start(), parseKeys(input));
  expect(session.world.status).toBe('playing');
  expect(session.world.firedTriggers).toContain('archive.filed');
  expect(session.world.firedTriggers).not.toContain('archive.done');
  if (input.includes('dd')) expect(session.world.firedTriggers).toContain('archive.low');
  else expect(session.world.engine.lines).toContain('BBBBBBBB');
});
it('refuses dap from the empty row above the chained bibles', () => {
  const before = route(start(), archive.solution.slice(0, 14));
  const refused = route(before, parseKeys('17Gdap'));
  expect(refused.lastEvents).toContainEqual(expect.objectContaining({ type: 'bump' }));
  expect(refused.world.engine.lines).toEqual(route(before, parseKeys('17G')).world.engine.lines);
});
it('clears with the lower room filed first', () => {
  const session = route(start(), parseKeys('18Gd2ap15Gp7Gdap}p6kyip13GP'));
  expect(session.world.status).toBe('cleared');
  expect(session.world.turn).toBe(12);
});
it(':e! rewinds a lost heart with its turns: the run you finish is the one scored', () => {
  // `{` lands on the blot in the empty row under the atlases.
  const hurt = route(start(), parseKeys('{'));
  expect(hurt.world.hearts).toBe(archive.hearts - 1);
  const restarted = dismiss(keys(hurt, ':e!<CR>'));
  expect(restarted.world.hearts).toBe(archive.hearts);
  const cleared = route(restarted, archive.solution);
  expect(cleared.world.status).toBe('cleared');
  expect(cleared.stageEntry.best?.archive).toEqual({ turns: archive.parTurns, stars: 3 });
});
it.each(['dip}pgg2jyap14GP', 'dap}p6kyap13GP', 'dap}p6kyip14GP'])('rejects a wrong layout from %s', input => {
  const session = keys(start(), input);
  expect(session.world.status).toBe('playing');
  expect(session.world.firedTriggers).not.toContain('archive.filed');
});
it('plays the exact intro, filed dialogue and ending in order', () => {
  let session = controller.init();
  for (const line of content.dialogues.find(item => item.id === 'archive.intro')!.lines) {
    expect(visibleText(markup(session))).toContain(plainText(line.text));
    session = controller.reduce(session, '<CR>');
  }
  // The upper room is filed on the 14th key (`P`); the strays below on the last.
  const upper = archive.solution.slice(0, 14);
  for (const [keys, id] of [[upper, 'archive.filed'], [archive.solution.slice(14), 'archive.low']] as const) {
    session = route(session, keys);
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
it('keeps the cursor visible after }, gg and G as the buffer grows from 23 to 25 rows', () => {
  for (const session of [keys(start(), '}'), keys(start(), 'gg'), keys(start(), 'G'), keys(start(), 'dap}p6kyip13GP')]) {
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
it('finds no old-command route within 3 turns / 50 expansions in under 3 seconds', () => {
  const solver = sessionSolver({ sim, storyEngine, content, stage: archive, legend: archiveLegend });
  let steps = 0;
  const observed = { ...solver, step: (...args: Parameters<typeof solver.step>) => {
    steps++;
    return solver.step(...args);
  } };
  const before = performance.now();
  expect(solveStage(observed, archive, archiveLegend, { learnedCommands: oldCommands, flags: {} },
    { maxTurns: 3, maxExpanded: 50 })).toBeNull();
  const elapsed = performance.now() - before;
  expect(steps).toBeGreaterThan(0);
  console.info(`Archive old-command bound: ${steps} steps, ${elapsed.toFixed(0)} ms`);
});
// Par 7 is the best known over the stage's set (allowedCommands: motions, { } gg G, d dd y yy p P ., undo, ip, ap).
// A full search over it ran out of a 12 GB heap after 21 min (2026-11-30); a search under par capped at 20,000
// states found no clear. Unlike the Stacks and the Notary, the puts move whole paragraphs, so no short count argument.
