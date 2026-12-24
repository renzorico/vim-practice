import { describe, expect, it } from 'vitest';
import { createEngine, type Position } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim } from '@escape/world';
import { activeGuide, GUIDES, guideFor, keysOf } from './guides.js';
import { content, stages } from './content.js';
import { createSession, stageCommands, type Session } from './session.js';

const engine = createEngine();
const sim = createWorldSim(engine);
const storyEngine = createStoryEngine();
const stageForQuest: Readonly<Record<string, string>> = {
  'margin.warning': 'margin', 'lowlands.lighthouse': 'lowlands', 'quarry.road': 'quarry-road',
  'quarry.cut': 'cut', 'quarry.mason': 'shaft', 'wordwood.ferry': 'canopy',
  'wordwood.glades': 'glades', 'wordwood.gates': 'gates', 'port.jetty': 'jetty',
  'port.warehouse': 'warehouse', 'port.customs': 'customs', 'port.counterfeiter': 'counter',
  'library.stacks': 'stacks', 'library.reading': 'reading', 'library.archive': 'archive',
  'library.notary': 'notary', 'library.contract': 'contract', 'caves.mouth': 'mouth',
  'caves.gallery': 'gallery', 'caves.marked': 'marked', 'caves.labyrinth': 'labyrinth',
  'caves.study': 'study', 'last.page': 'last-page',
};
function entryFor(id: string) {
  const entry = stages.find(item => item.stage.id === id);
  if (!entry) throw new Error(`Unknown stage ${id}`);
  return entry;
}
function gameFor(id: string) {
  return createSession({ sim, storyEngine, content, stages, ...entryFor(id) });
}
function dismiss(game: ReturnType<typeof gameFor>, initial: Session): Session {
  let next = initial;
  for (let count = 0; next.queue.length && count < 100; count += 1) next = game.reduce(next, '<CR>');
  return next;
}
/** As `dismiss`, but a cleared stage stays open. */
function dismissOpen(game: ReturnType<typeof gameFor>, initial: Session): Session {
  let next = initial;
  for (let count = 0; next.queue.length && next.world.status === 'playing' && count < 100; count += 1) next = game.reduce(next, '<CR>');
  return next;
}
function play(game: ReturnType<typeof gameFor>, initial: Session, keys: readonly string[]): Session {
  return keys.reduce((session, key) => game.reduce(dismiss(game, session), key), initial);
}
function move(initial: Session, at: Position): Session {
  const { stage, legend } = entryFor(initial.world.stage);
  return { ...initial, world: sim.apply(initial.world, [{ type: 'move-player', to: at }], stage, legend).state };
}
function start(id: string, quest: string) {
  const game = gameFor(id);
  const story = storyEngine.apply(storyEngine.init(content), [{ type: 'start-quest', quest }], content).state;
  return { game, session: dismiss(game, game.resume({ stage: id, story })) };
}

describe('authored objective guides', () => {
  it('only names real main quest steps, and leaves puzzle-only objectives alone', () => {
    for (const [questId, steps] of Object.entries(GUIDES)) {
      const quest = content.quests.find(item => item.id === questId && item.kind === 'main');
      expect(quest, questId).toBeDefined();
      for (const stepId of Object.keys(steps)) expect(quest?.steps.some(step => step.id === stepId), `${questId}/${stepId}`).toBe(true);
    }
    expect(guideFor('wordwood.manifest', 'manifest')).toBeNull();
    expect(guideFor('quarry.ledger', 'ledger')).toBeNull();
    expect(guideFor('missing', 'missing')).toBeNull();
  });
  it('uses commands accepted by each objective stage, checked by the engine', () => {
    for (const [questId, steps] of Object.entries(GUIDES)) {
      const { stage } = entryFor(stageForQuest[questId] ?? '');
      for (const [stepId, guide] of Object.entries(steps)) {
        let state = engine.init(['one two (three) [four] {five} <b>six</b>', 'next']);
        for (const key of guide.keys.flatMap(keysOf)) {
          // Interact and save are app/world controls rather than stage Vim commands.
          const allowed = stageCommands(stage).filter(command => stage.allowedCommands?.includes(command) ?? true);
          const result = engine.step(state, key, { allowedCommands: [...allowed, ':w'] });
          expect(result.error?.code, `${questId}/${stepId}: ${guide.keys.join(' ')}`).not.toBe('not-allowed');
          state = result.state;
        }
      }
    }
  });
  it('only shows tools the objective names, so a puzzle guide never spells out its solution', () => {
    for (const [questId, steps] of Object.entries(GUIDES)) for (const [stepId, guide] of Object.entries(steps)) {
      if (guide.kind !== 'use') continue;
      const objective = content.quests.find(item => item.id === questId)?.steps.find(step => step.id === stepId)?.objective ?? '';
      const plain = objective.replaceAll('`', '').replaceAll('`a', 'a');
      for (const cap of guide.keys) {
        const named = cap === '<CR>' ? /Enter/.test(objective) : cap.startsWith('<C-')
          ? objective.toLowerCase().includes(`ctrl-${cap[3]}`) : plain.includes(cap.replaceAll('`', ''));
        expect(named, `${questId}/${stepId}: ${cap}`).toBe(true);
      }
    }
  });
  it('derives only the current unfinished main objective', () => {
    const story = storyEngine.init(content);
    const { world } = gameFor('margin').init();
    expect(activeGuide(content, story, world)).toBe(guideFor('margin.warning', 'meet-elder'));
    expect(activeGuide(content, { ...story, quests: { 'margin.warning': { step: 3, done: true } } }, world)).toBeNull();
  });
  it('offers walkable cells at each tutorial step, including after the quarry deletion', () => {
    const tutorialRoutes: Readonly<Record<string, readonly string[]>> = {
      'margin.warning': entryFor('margin').stage.solution,
      'lowlands.lighthouse': entryFor('lowlands').stage.solution,
      'quarry.road': entryFor('quarry-road').stage.solution,
    };
    for (const [questId, route] of Object.entries(tutorialRoutes)) {
      const id = stageForQuest[questId] ?? '';
      const { game, session: initial } = start(id, questId);
      const checked = new Set<string>();
      let session = initial;
      for (const key of [...route, '<CR>']) {
        session = dismiss(game, session);
        const progress = session.story.quests[questId];
        const quest = content.quests.find(item => item.id === questId);
        const step = progress && quest?.steps[progress.step];
        // The last Lowlands step is done inside the Lighthouse, which has its own test below.
        if (step && step.id !== 'lamp' && !checked.has(step.id)) {
          const { legend } = entryFor(id);
          const guide = guideFor(questId, step.id);
          for (const at of guide?.standAt ?? []) {
            const char = session.world.engine.lines[at.line]?.[at.col];
            expect(legend.tiles.find(tile => tile.char === char)?.walkable, `${questId}/${step.id} ${at.line}:${at.col}`).toBe(true);
            expect(session.world.entities.some(entity => entity.def.solid && entity.at.line === at.line && entity.at.col === at.col), `${questId}/${step.id}`).toBe(false);
          }
          checked.add(step.id);
        }
        session = game.reduce(session, key);
      }
      expect([...checked]).toContain(questId === 'quarry.road' ? 'river' : questId === 'margin.warning' ? 'cross' : 'lighthouse');
    }
  });
  it.each([
    ['margin', 'margin.warning'], ['lowlands', 'lowlands.lighthouse'], ['lighthouse', 'lowlands.lighthouse'],
    ['quarry-road', 'quarry.road'], ['cut', 'quarry.cut'], ['last-page', 'last.page'],
  ])('%s: following the note from the start clears it with every heart', (stageId, questId) => {
    const { game, session: initial } = start(stageId, questId);
    const { stage } = entryFor(stageId);
    let session = initial;
    let turnsOnFoot = 0;
    for (let count = 0; count < 40 && session.world.status === 'playing'; count += 1) {
      const guide = activeGuide(content, session.story, session.world);
      if (!guide) throw new Error(`No note at ${JSON.stringify(session.world.engine.cursor)}`);
      const { cursor } = session.world.engine;
      const at = guide.standAt?.[0];
      if (at && !guide.standAt?.some(place => place.line === cursor.line && place.col === cursor.col)) { session = dismiss(game, move(session, at)); turnsOnFoot += 1; }
      session = play(game, session, guide.keys.flatMap(keysOf));
      session = dismissOpen(game, session);
    }
    expect(session.world.status).toBe('cleared');
    expect(session.world.hearts).toBe(stage.hearts);
    expect(session.world.turn + turnsOnFoot).toBeLessThanOrEqual(stage.parTurns + 1);
  });
});
