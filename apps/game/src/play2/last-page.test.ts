import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, stageReplayIssue } from '@escape/world';
import { content, lastPage, lastPageLegend, stages, roll } from './content.js';
import { createSession, stageCommands, type Session } from './session.js';
import { activeGuide } from './guides.js';
import { currentQuest } from './currentQuest.js';
import { endingProgress, PROGRESS_KEY, readProgress, saveProgress } from './progress.js';
import { PlayScreen } from './PlayScreen.js';
import { FINALE_SCENES, isFinaleScene } from '../finale/data.js';
import { lintStage } from '../../../../tools/maps/lint.js';
import { sessionSolver } from './solver.js';
vi.mock('../scene/FieldView.js', () => ({ FieldView: () => null }));
const sim = createWorldSim(createEngine());
const storyEngine = createStoryEngine();
const controller = createSession({ sim, storyEngine, content, stages, stage: lastPage, legend: lastPageLegend });
function dismiss(session: Session): Session {
  let next = session;
  for (let count = 0; (next.queue.length || next.clearCard); count++) {
    if (count > 100) throw new Error('Presentation loop');
    next = controller.reduce(next, '<CR>');
  }
  return next;
}
function keys(session: Session, route: string | readonly string[]): Session {
  return (typeof route === 'string' ? parseKeys(route) : route).reduce((next, key) => controller.reduce(dismiss(next), key), session);
}
const CLIMB = '?echo<CR>2k{kff3k2k0gg';
const LAMP = 'kfocwlit<Esc>'; const RUBBLE = '2dd'; const LEAP = 'f!'; const NETS = 'yyp'; const ORDER = 'ci"let them go<Esc>'; const DARK = '/here<CR>';
const ROUNDS = [LAMP, RUBBLE, LEAP, NETS, ORDER, DARK] as const;
const ASK = 'iWhat happens next?<Esc>';
const start = (): Session => {
  const opened = dismiss(controller.init());
  return { ...opened, story: { ...opened.story, quests: { 'last.page': { step: 0, done: false } } } };
};
const village = (): Session => dismiss(keys(start(), CLIMB));
const after = (rounds: number): Session => dismiss(keys(village(), ROUNDS.slice(0, rounds).join('')));
const emptied = (): Session => after(ROUNDS.length);
const step = (session: Session): string | undefined => currentQuest(content, session.story)?.step.id;
const hand = (session: Session) => session.world.entities.find(entity => entity.id === 'unwriter');
/** Turns until the hand comes down, counting the one it comes down in. */
const left = (session: Session): number => {
  const entity = hand(session); if (!entity) throw new Error('No hand');
  return entity.def.every - (session.world.turn - (entity.bornAt ?? 0)) % entity.def.every;
};
function screen(session: Session): string {
  return renderToStaticMarkup(createElement(PlayScreen, { session, stage: lastPage, legend: lastPageLegend,
    content, objectives: [], showSource: false, onAdvance: () => {} }));
}
/** Does what the order on the screen says until the stage is over, or a step has begun. */
function follow(from: Session, until?: string): { readonly end: Session; readonly orders: number } {
  let session = from; let orders = 0;
  for (; orders < 90 && session.world.status === 'playing' && step(session) !== until; orders++) {
    session = dismiss(session);
    session = keys(session, (activeGuide(content, session.story, session.world)?.keys ?? []).flatMap(cap => parseKeys(cap)));
  }
  return { end: session, orders };
}

it('the solution clears in par with three hearts, and the ending waits until every picture has been seen', () => {
  const solved = keys(start(), lastPage.solution);
  expect(solved.world).toMatchObject({ status: 'cleared', turn: lastPage.parTurns, hearts: 3 });
  expect(solved.queue[0]).toMatchObject({ type: 'cutscene', cutscene: 'last.saved' });
  let next = solved;
  for (const _beat of content.cutscenes.find(cutscene => cutscene.id === 'last.saved')?.beats ?? []) {
    expect(next.story.ending).toBeNull();
    next = controller.reduce(next, '<CR>');
  }
  expect(next.story.ending).toBe('recover');
  expect(next.queue[0]).toMatchObject({ type: 'ending', ending: 'recover' });
  // The end is the end: no card about turns after it.
  expect(next.clearCard).toBeFalsy();
  expect(screen(next)).toContain('folio.txt written');
  expect(endingProgress(next.stageEntry, next.story).story.ending).toBe('recover');
});
it('the orders alone lead from the first row to the end, losing nothing', () => {
  const { end } = follow(start());
  expect(end.world).toMatchObject({ status: 'cleared', hearts: 3, turn: lastPage.parTurns });
});
it('everybody is picked up on the way, in the order of the worlds, and only then does the village open', () => {
  const steps: (string | undefined)[] = [];
  let session = start();
  for (const key of parseKeys(CLIMB)) { session = keys(session, [key]); const now = step(session); if (steps.at(-1) !== now) steps.push(now); }
  expect(steps).toEqual(['up-echo', 'up-quire', 'up-ream', 'up-fern', 'up-ash', 'up-lamp', 'top', 'lamp']);
  expect(dismiss(session).world.engine.lines).toEqual(lastPage.map.slice(0, 10));
  // Straight to the top without them: nothing begins.
  expect(step(keys(start(), 'gg'))).toBe('up-echo');
});
it('the climb is chased: the last row goes every third turn, and two once somebody is with you', () => {
  expect(keys(start(), 'kkk').world.engine.lines).toEqual(lastPage.map.slice(0, -1));
  expect(keys(start(), '?echo<CR>kk').world.engine.lines).toEqual(lastPage.map.slice(0, -2));
});
it.each([[0, 6], [1, 4], [2, 3], [3, 4], [4, 3], [5, 3]] as const)('round %i begins with a full count of %i and three hearts, however long the one before took', (round, count) => {
  for (const idle of ['', 'l']) {
    const before = round === 0 ? keys(start(), idle ? 'kj' : '') : keys(after(round - 1), idle);
    const begun = round === 0 ? idle ? follow(before, 'lamp').end : village() : dismiss(keys(before, ROUNDS[round - 1] ?? ''));
    expect(left(begun)).toBe(count);
    expect(begun.world.hearts).toBe(3);
  }
});
it.each([0, 1, 2, 3, 4, 5])('round %i: too slow, the row is taken with a heart, and `u` brings it back', round => {
  let session = after(round);
  const row = session.world.engine.lines[1];
  if (round === 0) session = keys(session, 'k');
  while (left(session) > 1) session = keys(session, session.world.engine.cursor.col > 0 ? 'h' : 'l');
  session = keys(session, session.world.engine.cursor.col > 0 ? 'h' : 'l');
  expect(session.world.hearts).toBe(2);
  expect(session.world.engine.lines.length).toBe(after(round).world.engine.lines.length - 1);
  expect(keys(session, 'u').world.engine.lines[1]).toBe(row);
});
it('a round lost begins again with three hearts, and the rounds won stay won', () => {
  let session = after(3);
  for (let count = 0; count < 40 && session.world.status === 'playing'; count++) session = keys(session, count % 2 ? 'h' : 'l');
  expect(session.world.status).toBe('dead');
  const again = controller.reduce(session, '<CR>');
  expect(again.world).toMatchObject({ status: 'playing', hearts: 3 });
  expect(step(again)).toBe('nets');
  expect(follow(again).end.world.status).toBe('cleared');
});
it('beaten, it empties the page', () => {
  const beaten = keys(after(5), DARK);
  expect(beaten.queue[0]).toMatchObject({ dialogue: 'last.alone' });
  expect(beaten.world.engine.lines).toEqual([lastPage.map[0], '']);
  expect(hand(beaten)).toBeUndefined();
});
it('undoing the empty page brings back rows for a moment, and the hand takes them again', () => {
  const again = controller.reduce(emptied(), 'u');
  expect(again.queue[0]).toMatchObject({ dialogue: 'last.again' });
  expect(dismiss(again).world.engine.lines.slice(1)).toEqual(['']);
  expect(dismiss(controller.reduce(dismiss(again), 'u')).world.engine.lines.slice(1)).toEqual(['']);
});
it.each(['What happens next?', 'what happens next?', 'What happens next', 'what happens next'])('accepts "%s"', question => {
  const asked = keys(emptied(), `i${question}<Esc>`);
  expect(asked.story.flags['last.asked']).toBe(true);
  expect(keys(asked, ':w<CR>').world.status).toBe('cleared');
});
it('something else is no question, and saving before asking does not end it', () => {
  const other = keys(emptied(), 'iHello<Esc>:w<CR>');
  expect(other.story.flags['last.asked']).toBeUndefined();
  expect(other.world.status).toBe('playing');
});
it('the hood comes off after the answer, with the question still on the page', () => {
  const asked = keys(emptied(), ASK);
  expect(asked.queue[0]).toMatchObject({ type: 'dialogue', dialogue: 'last.answer' });
  expect(asked.world.flags['last.hood']).toBeFalsy();
  const revealed = controller.reduce(controller.reduce(asked, '<CR>'), '<CR>');
  expect(revealed.world.flags['last.hood']).toBe(true);
  expect(revealed.queue[0]).toMatchObject({ type: 'dialogue', dialogue: 'last.recover' });
  expect(revealed.world.engine.lines[1]).toBe('What happens next?');
});
it('enters the Last Page after roll.end, keeping story and quest', () => {
  const incoming = controller.resume({ stage: 'roll', story: { ...storyEngine.init(content), statues: ['A'] } });
  const solved = keys(incoming, roll.solution);
  expect(solved.queue[0]).toMatchObject({ cutscene: 'roll.end' });
  const entered = dismiss(solved);
  expect(entered.world.stage).toBe('last-page');
  expect(entered.story.statues).toContain('A');
  expect(entered.story.quests['last.page']).toEqual({ step: 0, done: false });
});
it('Continue restores the Last Page mid-attempt', () => {
  const playing = keys(controller.init(), '?echo<CR>');
  let stored = '';
  const storage = { getItem: () => stored, setItem: (_key: string, value: string) => { stored = value; }, removeItem: () => {} };
  expect(saveProgress(() => storage, playing.stageEntry)).toBe(true);
  const progress = readProgress(() => storage, stages.map(entry => entry.stage.id));
  if (!progress) throw new Error('Missing save');
  expect(controller.resume(progress).world.stage).toBe('last-page');
});
it('reads an old save that still carries the stage before', () => {
  const story = storyEngine.init(content);
  const stored = JSON.stringify({ stage: 'last-page', story, previous: { stage: 'roll', story } });
  const storage = { getItem: (key: string) => key === PROGRESS_KEY ? stored : null, setItem: () => {}, removeItem: () => {} };
  const progress = readProgress(() => storage, stages.map(entry => entry.stage.id));
  expect(progress?.stage).toBe('last-page');
  expect(progress).not.toHaveProperty('previous');
});
it.each([['the first ending', { 'last.whole': true, 'last.recover': true }, ['last.whole', 'last.door-r']],
  ['the second ending', { 'last.lamp': true, 'last.dark': true, 'last.gone': true, 'last.asked': true }, ['last.lamp', 'last.road', 'last.dark', 'last.asked']]])(
  'a save finished with %s plays the new one from its own beginning', (_, flags, fired) => {
    const story = storyEngine.init(content);
    const finished = { ...story, ending: 'recover', clearedStages: ['roll', 'last-page'], flags: { 'last-page.intro-seen': true, ...flags },
      firedReactions: ['last.start', ...fired, 'last.cleared'], quests: { 'last.page': { step: 2, done: true } } };
    const stored = JSON.stringify({ stage: 'last-page', story: finished, entries: { 'last-page': finished } });
    const progress = readProgress(() => ({ getItem: () => stored, setItem: () => {}, removeItem: () => {} }), stages.map(entry => entry.stage.id));
    expect(progress?.story.ending).toBe('recover');
    const begin = progress?.entries?.['last-page'];
    if (!begin) throw new Error('Missing start');
    expect(begin.clearedStages).toEqual(['roll']);
    const opened = controller.resume({ stage: 'last-page', story: begin });
    expect(opened.queue[0]).toMatchObject({ dialogue: 'last-page.intro' });
    expect(dismiss(keys(opened, lastPage.solution)).story.ending).toBe('recover');
  });
it('passes stageReplayIssue for every stage with real story content', () => {
  for (const { stage, legend } of stages) expect(stageReplayIssue(
    sessionSolver({ sim, storyEngine, content, stage, legend }), stage, legend,
    { learnedCommands: stageCommands(stage), flags: {} }), stage.id).toBeNull();
});
it.each([['a wrong turn on the climb', 'khl'], ['the friend\'s row torn off', 'lllhhh'], ['a row deleted on the climb', '?echo<CR>kdd'], ['a row added on the climb', 'kyyp'], ['damage saved', 'x:w<CR>'], ['damage saved and reloaded', 'x:w<CR>:e!<CR>'],
  ['the top reached alone', 'gg'], ['typing begun on the margin', 'ggi'], ['typing begun on the climb', 'iab'],
  ['typing left half done', `${CLIMB}kfocwli`], ['the wrong word', `${CLIMB}kfocwlot<Esc>`], ['a won row brought back', `${CLIMB}${LAMP}u`], ['a won row brought back and mended wrong', `${CLIMB}${LAMP}uu`],
  ['one rubble row deleted', `${CLIMB}${LAMP}dd`], ['three rows deleted', `${CLIMB}${LAMP}3dd`], ['the jump walked', `${CLIMB}${LAMP}${RUBBLE}ll`], ['a row added on top', `${CLIMB}${LAMP}${RUBBLE}yyP`],
  ['another row copied', `${CLIMB}${ROUNDS.slice(0, 3).join('')}jyyk`], ['the copy put down in the wrong place', `${CLIMB}${ROUNDS.slice(0, 3).join('')}yyjp`],
  ['the quotes left empty', `${CLIMB}${ROUNDS.slice(0, 4).join('')}ci"<Esc>`], ['past the quotes', `${CLIMB}${ROUNDS.slice(0, 4).join('')}$`], ['lost in the dark', `${CLIMB}${ROUNDS.slice(0, 5).join('')}jx`],
  ['the question misspelt', `${CLIMB}${ROUNDS.join('')}iWhy<Esc>`], ['the question half typed', `${CLIMB}${ROUNDS.join('')}iWhat hap`], ['the empty page undone', `${CLIMB}${ROUNDS.join('')}u`],
  ['a step onto the margin', `${CLIMB}${ROUNDS.join('')}k`], ['the question typed on the margin', `${CLIMB}${ROUNDS.join('')}kiWhat<Esc>`], ['the question undone', `${CLIMB}${ROUNDS.join('')}${ASK}u`]])(
  'the order leads out after %s', (_, route) => {
    const { end, orders } = follow(keys(start(), route));
    expect(end.world.status, `${orders} orders`).toBe('cleared');
  });
it('keeps the supplied map and legend free of lint errors', () => {
  expect(lintStage(lastPage, lastPageLegend)).toEqual([]);
});
it('every finale picture is used once by the story, and every picture the story asks for there exists', () => {
  const used = content.cutscenes.flatMap(cutscene => cutscene.beats.flatMap(beat => beat.type === 'image' && isFinaleScene(beat.image) ? [beat.image] : []));
  expect([...used].sort()).toEqual(Object.keys(FINALE_SCENES).sort());
});
