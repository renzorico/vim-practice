import { HelpHere } from './help/HelpHere.js';
import { helpKeyFor } from './help/helpKey.js';
import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createEngine } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim } from '@escape/world';
vi.mock('../scene/FieldView.js', () => ({ FieldView: () => null }));
vi.mock('./objectiveTarget.js', () => ({ objectiveTarget: vi.fn(() => null) }));
import { objectiveTarget } from './objectiveTarget.js';
import { deathHint, keycapAllowed, learnedKeycaps, PlayScreen, stageKeycaps } from './PlayScreen.js';
import { createSession } from './session.js';
import { stages, stage, legend, content, lighthouse, lighthouseLegend, quarry, quarryLegend, ledger, ledgerLegend } from './content.js';
import { plainText, visibleText } from '../test-utils/visibleText';
const storyEngine = createStoryEngine();
const controller = createSession({ sim: createWorldSim(createEngine()), storyEngine, stage, legend, content });
it('renders the story objective rather than the stage goal', () => {
  const session = controller.init(false);
  const html = renderToStaticMarkup(createElement(PlayScreen, {
    session, stage, legend, content, showSource: false,
    objectives: storyEngine.objectives(session.story, content), onAdvance: () => {},
  }));
  expect(visibleText(html)).toContain(plainText('Meet the Elder: walk `h` `j` `k` `l`, talk `Enter`.'));
});
it('shows the authored death hint and any-key recovery', () => {
  const session = controller.init(false);
  const html = renderToStaticMarkup(createElement(PlayScreen, {
    session: { ...session, world: { ...session.world, status: 'dead', hearts: 0 } },
    stage, legend, content, showSource: false, objectives: [], onAdvance: () => {},
  }));
  expect(html).toContain('You were unwritten.');
  expect(visibleText(html)).toContain(plainText('`12l`: one move'));
  expect(html).toContain('Press any key to return');
});
it('shows keys and hearts on clear, with no unteachable best score', () => {
  const session = controller.init(false);
  const html = renderToStaticMarkup(createElement(PlayScreen, {
    session: { ...session, keys: 42, world: { ...session.world, status: 'cleared' } },
    stage, legend, content, showSource: false, objectives: [], onAdvance: () => {},
  }));
  expect(html).toContain('To be continued.');
  expect(html).toContain('42 keys typed.');
  expect(html).toContain('3 of 3 hearts left.');
  expect(html).not.toContain('best');
});
it('renders Mira’s dedicated 32px portrait at 96px', () => {
  const session = controller.init(false);
  const html = renderToStaticMarkup(createElement(PlayScreen, {
    session: { ...session, queue: [{ type: 'dialogue', dialogue: 'margin.mira', index: 0 }] },
    stage, legend, content, showSource: false, objectives: [], onAdvance: () => {},
  }));
  expect(html).toContain('<svg width="96" height="96"');
  expect(html).toContain('Mira');
});

it('reveals keycaps only as story flags are learned', () => {
  expect(learnedKeycaps({})).toEqual(['h', 'j', 'k', 'l']);
  expect(learnedKeycaps({ 'margin.knows-counts': true, 'lowlands.knows-w': true }))
    .toEqual(['h', 'j', 'k', 'l', '3l', 'w', 'b']);
  expect(learnedKeycaps({ 'lowlands.knows-e': true, 'lowlands.knows-dollar': true }).slice(-2)).toEqual(['e', '$']);
  expect(learnedKeycaps({ 'lighthouse.knows-zero': true }).slice(-1)).toEqual(['0']);
});

it('shows the Lighthouse death hint and Lamplighter portrait', () => {
  const session = controller.init(false);
  const dead = renderToStaticMarkup(createElement(PlayScreen, {
    session: { ...session, world: { ...session.world, stage: 'lighthouse', status: 'dead', hearts: 0 } },
    stage: lighthouse, legend: lighthouseLegend, content, showSource: false, objectives: [], onAdvance: () => {},
  }));
  expect(visibleText(dead)).toContain(plainText('Climb in big jumps: `7k` goes up seven rows.\n`w` and `0` jump along a row.'));
  const talking = renderToStaticMarkup(createElement(PlayScreen, {
    session: { ...session, queue: [{ type: 'dialogue', dialogue: 'lighthouse.lamplighter', index: 0 }] },
    stage: lighthouse, legend: lighthouseLegend, content, showSource: false, objectives: [], onAdvance: () => {},
  }));
  expect(talking).toContain('The Lamplighter');
  expect(talking).toContain('<svg width="96" height="96"');
});

it('reveals Quarry keycaps from flags and selects its authored death hint', () => {
  expect(learnedKeycaps({ 'quarry.knows-x': true }).slice(-2)).toEqual(['x', '4x']);
  expect(learnedKeycaps({ 'quarry.knows-r': true }).slice(-2)).toEqual(['r', '5r=']);
  expect(deathHint(content, 'quarry-road')).toBe('Road: `4x` on the gravel slides it west.\nRiver: `5r=` from the bank.');
  expect(deathHint(content, 'unknown')).toBe(deathHint(content, 'margin'));
});

it('help lists start over only after Ash teaches it, and the file view except on a page of text', () => {
  const help = (current: typeof stage, restartTaught: boolean) => renderToStaticMarkup(createElement(HelpHere, { stage: current, restartTaught }));
  expect(help(quarry, false)).not.toContain(':e!');
  expect(help(quarry, true)).toContain(':e!');
  expect(help(quarry, true)).toContain('<kbd>Tab</kbd>');
  expect(help(ledger, true)).not.toContain('<kbd>Tab</kbd>');
});

it('offers ? for help except where it is the backward search', () => {
  const keyIn = (id: string) => helpKeyFor(stages.find(entry => entry.stage.id === id)!.stage);
  expect(keyIn('margin')).toBe('?');
  expect(keyIn('stacks')).toBe('?');
  expect(keyIn('mouth')).toBe(':h');
  expect(keyIn('labyrinth')).toBe(':h');
});

it('hides HUD par for text stages and announces only blocked reasons', () => {
  const session = controller.init(false);
  const render = (blocked: boolean) => renderToStaticMarkup(createElement(PlayScreen, {
    session: { ...session, lastEvents: blocked ? [{ type: 'bump', reason: 'edge', at: { line: 0, col: 0 } }] : [] },
    stage: ledger, legend: ledgerLegend, content, objectives: [], showSource: false, onAdvance: () => {},
  }));
  expect(render(false)).not.toContain('par 0');
  expect(render(false)).toContain('aria-live="off"');
  expect(render(true)).toContain('aria-live="polite"');
  expect(render(true)).toContain('The edge of the world.');
});


it('shows no turn count or par during play, and puts the note away while somebody speaks', () => {
  const session = controller.init(false);
  const render = (queue: typeof session.queue) => renderToStaticMarkup(createElement(PlayScreen, {
    session: { ...session, queue }, stage: lighthouse, legend: lighthouseLegend, content, objectives: ['Climb up'], showSource: false, onAdvance: () => {},
  }));
  expect(render([])).toContain('Climb up');
  expect(render([])).not.toMatch(/par \d|Turn \d/);
  expect(render([{ type: 'dialogue', dialogue: 'margin.mira', index: 0 }])).not.toContain('Climb up');
});

it('resolves objective targets only when an arrow can show', () => {
  const session = controller.init(false);
  const render = (changes: Partial<typeof session>, selectedStage = stage) => {
    vi.mocked(objectiveTarget).mockClear();
    renderToStaticMarkup(createElement(PlayScreen, {
      session: { ...session, ...changes }, stage: selectedStage, legend, content,
      objectives: [], showSource: false, onAdvance: () => {},
    }));
  };
  render({});
  expect(objectiveTarget).toHaveBeenCalledOnce();
  render({}, { ...stage, id: 'mouth' });
  expect(objectiveTarget).not.toHaveBeenCalled();
  render({}, ledger);
  expect(objectiveTarget).not.toHaveBeenCalled();
  render({ queue: [{ type: 'dialogue', dialogue: 'margin.mira', index: 0 }] });
  expect(objectiveTarget).not.toHaveBeenCalled();
  render({ clearCard: true });
  expect(objectiveTarget).not.toHaveBeenCalled();
  render({ world: { ...session.world, status: 'dead' } });
  expect(objectiveTarget).not.toHaveBeenCalled();
});

it('keeps Quarry visible without pages before Ash or on a cleared replay', () => {
  const quarryGame = createSession({ sim: createWorldSim(createEngine()), storyEngine, stage: quarry, legend: quarryLegend, content });
  const session = quarryGame.init(false);
  const render = (current: typeof session) => renderToStaticMarkup(createElement(PlayScreen, {
    session: current, stage: quarry, legend: quarryLegend, content, showSource: false, objectives: [], onAdvance: () => {},
  }));
  const html = render(session);
  expect(html).not.toContain("From the Scribe&#x27;s notebook");
  expect(html).not.toContain('Delete the character under you.');
  expect(html).not.toContain('Replace one character');
  expect(html).not.toContain('Delete the whole line.');
  expect(render({ ...session, queue: [{ type: 'dialogue', dialogue: 'quarry-road.intro', index: 0 }] })).not.toContain('Your new keys');
  expect(render({ ...session, story: { ...session.story, clearedStages: ['quarry-road'] } })).not.toContain('Your new keys');
  const replayed = renderToStaticMarkup(createElement(PlayScreen, {
    session, stage: quarry, legend: quarryLegend, content, showSource: false, objectives: [], onAdvance: () => {}, clearedStages: ['quarry-road'],
  }));
  expect(replayed).not.toContain('Your new keys');
  expect(session.world.turn).toBe(0);
});
it('renders the current guide as keycaps under the objective', () => {
  const session = controller.init(false);
  const html = renderToStaticMarkup(createElement(PlayScreen, {
    session: { ...session, story: { ...session.story, clearedStages: ['margin'] } },
    stage, legend, content, showSource: false,
    objectives: storyEngine.objectives(session.story, content), onAdvance: () => {},
  }));
  expect(html).toContain('Stand on ');
  expect(html).toContain('the marker');
  expect(html).toContain('<kbd>Enter</kbd>');
});

it('shows only keycaps a stage accepts: hand-written lists match allowedCommands, learned ones are filtered', () => {
  const every = new Proxy({}, { get: () => true }) as Readonly<Record<string, boolean>>;
  // Hand-written lists ignore flags, so every keycap in them must be a key the stage accepts.
  for (const id of ['gallery', 'marked', 'labyrinth']) {
    const { stage: entry } = stages.find(item => item.stage.id === id)!;
    for (const keycap of learnedKeycaps({}, false, id)) expect(keycapAllowed(keycap, entry.allowedCommands ?? []), `${id} ${keycap}`).toBe(true);
  }
  const jetty = stages.find(entry => entry.stage.id === 'jetty')!.stage;
  expect(stageKeycaps(jetty, every)).toEqual(expect.arrayContaining(['d', 'db', '.', 'Ctrl-u']));
  expect(stageKeycaps(jetty, every)).not.toContain('x');
  expect(stageKeycaps(jetty, every)).not.toContain('5r=');
});
