import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim, stageReplayIssue } from '@escape/world';
import { content, lastPage, lastPageLegend, stages, roll } from './content.js';
import { createSession, stageCommands, type Session } from './session.js';
import { activeGuide } from './guides.js';
import { endingProgress, PROGRESS_KEY, readProgress, saveProgress } from './progress.js';
import { PlayScreen } from './PlayScreen.js';
import { FINALE_SCENES, FOLIO_TEXT, isFinaleScene } from '../finale/data.js';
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
/** Every row mended; the third row torn off is put back by the same `u` as the others. */
const MEND = 'jAlit<Esc>jddjuftxjddupjfidawu/@<CR>ra';
const ASK = 'iWhat happens next?<Esc>';
const PEOPLE = ['The Lamplighter', 'Foreman Ash', 'Fern', 'Ream', 'Quire', 'Echo'] as const;
const start = () => dismiss(controller.init());
const mended = () => keys(start(), MEND);
/** The page is empty and everybody is gone. */
const emptied = () => dismiss(mended());
function screen(session: Session): string {
  return renderToStaticMarkup(createElement(PlayScreen, { session, stage: lastPage, legend: lastPageLegend,
    content, objectives: [], showSource: false, onAdvance: () => {} }));
}
const speakers = (session: Session): readonly string[] => {
  const heard: string[] = [];
  for (let next = session; next.queue[0]; next = controller.reduce(next, '<CR>')) {
    const beat = next.queue[0];
    if (beat.type === 'dialogue') {
      const line = content.dialogues.find(item => item.id === beat.dialogue)?.lines[beat.index];
      heard.push(line?.name ?? line?.speaker ?? '');
    }
  }
  return heard;
};

it('the solution clears in par with three hearts, and the ending waits until every picture has been seen', () => {
  const solved = keys(start(), lastPage.solution);
  expect(solved.world).toMatchObject({ status: 'cleared', turn: lastPage.parTurns, hearts: 3 });
  expect(solved.queue[0]).toMatchObject({ type: 'cutscene', cutscene: 'last.saved' });
  const beats = content.cutscenes.find(cutscene => cutscene.id === 'last.saved')?.beats ?? [];
  let next = solved;
  for (const _beat of beats) {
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
it('the person who taught the key comes when their row is mended, and the last one empties the page', () => {
  let session = start();
  const heard: string[] = [];
  for (const key of parseKeys(MEND)) {
    session = controller.reduce(session, key);
    heard.push(...speakers(session));
    if (heard.length < 10) session = dismiss(session);
  }
  expect(heard.filter(name => (PEOPLE as readonly string[]).includes(name))).toEqual([...PEOPLE]);
  const after = dismiss(session);
  expect(after.story.flags['last.gone']).toBe(true);
  expect(after.world.engine.lines.slice(1)).toEqual(['']);
  expect(after.world.entities.map(entity => entity.id).sort()).toEqual(['dot', 'hand', 'margin']);
});
it('the page the player mends is the page the brother reads', () => {
  expect(mended().world.engine.lines.slice(1)).toEqual([...FOLIO_TEXT]);
});
it('tears the last row off every fifth turn, and `u` puts it back', () => {
  const torn = keys(start(), 'jAlit<Esc>jddj');
  expect(torn.world.engine.lines).not.toContain(lastPage.map.at(-1));
  expect(keys(torn, 'u').world.engine.lines.at(-1)).toBe(lastPage.map.at(-1));
});
it('tears the bottom row off however many rows the player has added', () => {
  const grown = keys(start(), 'yyppjj');
  expect(grown.world.turn).toBe(5);
  expect(grown.world.engine.lines).toEqual([lastPage.map[0], lastPage.map[1], lastPage.map[1], lastPage.map[1], ...lastPage.map.slice(2, -1)]);
});
it('undoing the empty page brings back rows for a moment, and the hand takes them again', () => {
  const again = controller.reduce(emptied(), 'u');
  expect(again.queue[0]).toMatchObject({ dialogue: 'last.again' });
  const after = dismiss(again);
  expect(after.world.engine.lines.slice(1)).toEqual(['']);
  expect(dismiss(controller.reduce(after, 'u')).world.engine.lines.slice(1)).toEqual(['']);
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
it('while the hand is stopped the answer is told over the page, with the question still on it', () => {
  const asked = keys(emptied(), ASK);
  expect(asked.queue[0]).toMatchObject({ type: 'dialogue', dialogue: 'last.answer' });
  expect(asked.world.engine.lines[1]).toBe('What happens next?');
  expect(dismiss(asked).world.entities.some(entity => entity.id === 'hand')).toBe(false);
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
it('opens on the picture of Folio, and Continue restores the Last Page mid-attempt', () => {
  const intro = controller.init();
  expect(intro.queue[0]).toMatchObject({ cutscene: 'last-page.intro' });
  expect(screen(intro)).toContain('This is Folio');
  const playing = keys(intro, 'jAlit<Esc>');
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
it('a save finished with the first ending plays the new one from its own beginning', () => {
  const story = storyEngine.init(content);
  const finished = { ...story, ending: 'recover', clearedStages: ['roll', 'last-page'], flags: { 'last-page.intro-seen': true, 'last.whole': true, 'last.recover': true },
    firedReactions: ['last.start', 'last.whole', 'last.door-r', 'last.cleared'], quests: { 'last.page': { step: 2, done: true } } };
  const stored = JSON.stringify({ stage: 'last-page', story: finished, entries: { 'last-page': finished } });
  const progress = readProgress(() => ({ getItem: () => stored, setItem: () => {}, removeItem: () => {} }), stages.map(entry => entry.stage.id));
  expect(progress?.story.ending).toBe('recover');
  const start = progress?.entries?.['last-page'];
  if (!start) throw new Error('Missing start');
  expect(start.clearedStages).toEqual(['roll']);
  const opened = controller.resume({ stage: 'last-page', story: start });
  expect(opened.queue[0]).toMatchObject({ cutscene: 'last-page.intro' });
  expect(dismiss(keys(opened, lastPage.solution)).story.ending).toBe('recover');
});
it('passes stageReplayIssue for every stage with real story content', () => {
  for (const { stage, legend } of stages) expect(stageReplayIssue(
    sessionSolver({ sim, storyEngine, content, stage, legend }), stage, legend,
    { learnedCommands: stageCommands(stage), flags: {} }), stage.id).toBeNull();
});
it.each([['nothing', ''], ['an extra blank row', '4jyyp'], ['a row mended, then undone', `${MEND.slice(0, 12)}uu`], ['a letter cut from a whole row', 'jjjx'],
  ['the wrong row deleted', 'dd'], ['rows left torn off', 'jkjkjkjkjkjk'], ['every row torn off', 'jk'.repeat(30)], ['damage saved', 'x:w<CR>'], ['damage saved and reloaded', 'x:w<CR>:e!<CR>'],
  ['typing left half done', 'jAl'], ['the question misspelt', `${MEND}iWhy<Esc>`], ['the question left half typed', `${MEND}iWhat hap`], ['the empty page undone', `${MEND}u`],
  ['a step onto the margin', `${MEND}k`], ['typing begun on the margin', `${MEND}ki`], ['the question typed on the margin', `${MEND}kiWhat<Esc>`]])(
  'the note leads out after %s', (_, route) => {
    const opened = start();
    let session = keys({ ...opened, story: { ...opened.story, quests: { 'last.page': { step: 0, done: false } } } }, route);
    for (let count = 0; count < 60 && session.world.status === 'playing'; count++) {
      session = dismiss(session);
      session = keys(session, (activeGuide(content, session.story, session.world)?.keys ?? []).flatMap(cap => parseKeys(cap)));
    }
    expect(session.world.status).toBe('cleared');
  });
it('keeps the supplied map and legend free of lint errors', () => {
  expect(lintStage(lastPage, lastPageLegend)).toEqual([]);
});
it('every finale picture is used once by the story, and every picture the story asks for there exists', () => {
  const used = content.cutscenes.flatMap(cutscene => cutscene.beats.flatMap(beat => beat.type === 'image' && isFinaleScene(beat.image) ? [beat.image] : []));
  expect([...used].sort()).toEqual(Object.keys(FINALE_SCENES).sort());
  for (const cutscene of content.cutscenes.filter(item => item.id.startsWith('last')))
    for (const beat of cutscene.beats) if (beat.type === 'image') expect(isFinaleScene(beat.image), beat.image).toBe(true);
});
