import { createEngine, type Position } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim } from '@escape/world';
import { expect, it } from 'vitest';
import { content, stages } from './content.js';
import { activeGuide, keysOf } from './guides.js';
import { createSession, type Session } from './session.js';
import { signsFor } from './stageGuides.js';

const sim = createWorldSim(createEngine());
const storyEngine = createStoryEngine();
const MAX_STEPS = 40;

function playAsTold(stageId: string, questId: string): { readonly session: Session; readonly told: readonly string[] } {
  const entry = stages.find(item => item.stage.id === stageId);
  if (!entry) throw new Error(`Unknown stage ${stageId}`);
  const game = createSession({ sim, storyEngine, content, stages, ...entry });
  const dismiss = (session: Session): Session => {
    let next = session;
    for (let count = 0; next.queue.length && next.world.status === 'playing' && count < 100; count += 1) next = game.reduce(next, '<CR>');
    return next;
  };
  const initial = game.init();
  let session = dismiss({ ...initial, story: { ...initial.story, quests: { ...initial.story.quests, [questId]: { step: 0, done: false } } } });
  const told: string[] = [];
  for (let count = 0; session.world.status === 'playing' && count < MAX_STEPS; count += 1) {
    const guide = activeGuide(content, session.story, session.world);
    // Beside a person the marker is theirs to give: the arrow points at them.
    const goal = session.story.flags['shaft.mason-cured'] ? 'door' : 'mason';
    const person = session.world.entities.find(entity => ['ream', 'tare', 'shut', 'ope', 'quire', 'folio', goal].includes(entity.id));
    const here = session.world.engine.cursor;
    const stands: readonly Position[] = guide?.standAt ?? [];
    const walkable = (cell: Position): boolean => session.world.engine.lines[cell.line] === '' && cell.col === 0
      ? Boolean(entry.legend.emptyRow?.walkable) : Boolean(entry.legend.tiles.find(item =>
      item.char === session.world.engine.lines[cell.line]?.[cell.col])?.walkable);
    const beside = (at: Position): number => Math.abs(at.line - here.line) + Math.abs(at.col - here.col);
    const at = [...stands].sort((left, right) => beside(left) - beside(right))[0]
      ?? (person ? [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([line, col]) => ({ line: person.at.line + line!, col: person.at.col + col! }))
        .find(cell => walkable(cell) && !session.world.entities.some(entity => entity.at.line === cell.line && entity.at.col === cell.col)) : here);
    if (!guide || !at) throw new Error(`${stageId}: nothing to do after ${told.join(' ')}\n${session.world.engine.lines.join('\n')}`);
    for (const stand of stands) {
      expect(walkable(stand), `${stageId}: stand at ${stand.line}:${stand.col}`).toBe(true);
    }
    // A guide without a place starts from where the player is.
    if (guide.standAt || guide.keys.join('') === '<CR>' && at !== here) {
      const moved = sim.apply(session.world, [{ type: 'move-player', to: at }], entry.stage, entry.legend);
      session = dismiss({ ...session, world: moved.state, lastEvents: moved.events });
    }
    for (const key of guide.keys.flatMap(keysOf)) session = dismiss(game.reduce(session, key));
    told.push(`${at.line}:${at.col} ${guide.keys.join('')}`);
  }
  return { session, told };
}

for (const [stage, quest] of [['warehouse', 'port.warehouse'], ['customs', 'port.customs'], ['counter', 'port.counterfeiter'], ['canopy', 'wordwood.ferry'], ['glades', 'wordwood.glades'], ['gates', 'wordwood.gates'], ['jetty', 'port.jetty'], ['stacks', 'library.stacks'], ['reading', 'library.reading'], ['archive', 'library.archive'], ['shaft', 'quarry.mason'], ['notary', 'library.notary'], ['mouth', 'caves.mouth'], ['gallery', 'caves.gallery'], ['marked', 'caves.marked'], ['labyrinth', 'caves.labyrinth']] as const) {
  it(`${stage}: doing only what the screen says clears it`, () => {
    const { session, told } = playAsTold(stage, quest);
    expect(session.world.status, told.join('\n')).toBe('cleared');
  });
}

it('labels every pile and shelf, and ticks a shelf once it is right', () => {
  const entry = stages.find(item => item.stage.id === 'warehouse')!;
  const before = createSession({ sim, storyEngine, content, stages, ...entry }).init();
  expect(signsFor(before.world).map(sign => sign.text)).toEqual(['oil', 'rope', 'shelf 1: 4 oil', 'shelf 2: 8 oil', 'shelf 3: 3 rope']);
  expect(signsFor(before.world).some(sign => sign.done)).toBe(false);
  const lines = before.world.engine.lines.map((line, index) => index === 1 ? '#[oooo]___[oooo]#' : line);
  const signs = signsFor({ ...before.world, engine: { ...before.world.engine, lines } });
  expect(signs.filter(sign => sign.done).map(sign => sign.text)).toEqual(['shelf 1: 4 oil']);
});

it.each([
  ['a shelf with too much on it', '#[oooo]___[oooooooo]#', '#[rrr]____[]#'],
  ['a shelf with the wrong goods', '#[oooo]___[rrr]#', '#[rrr]____[]#'],
  ['a pile with a jar missing', '#[ooo]___[]#', '#[rrr]____[]#'],
] as const)('says `u` after a slip: %s', (_, top, bottom) => {
  const entry = stages.find(item => item.stage.id === 'warehouse')!;
  const session = createSession({ sim, storyEngine, content, stages, ...entry }).init();
  const lines = session.world.engine.lines.map((line, index) => index === 1 ? top : index === 5 ? bottom : line);
  const world = { ...session.world, engine: { ...session.world.engine, lines } };
  const story = { ...session.story, quests: { 'port.warehouse': { step: 0, done: false } } };
  expect(activeGuide(content, story, world)?.keys).toEqual(['u']);
});

it('every key a dynamic guide can show is one its stage accepts', async () => {
  const { createEngine, parseKeys } = await import('@escape/engine');
  const { stages } = await import('./content.js');
  const { stageCommands } = await import('./session.js');
  // The key sequences stageGuides.ts can return, per stage (Enter is the world's interact, not a Vim command).
  const shown: Readonly<Record<string, readonly string[]>> = {
    jetty: ['db', '2db', '3db', 'dw', 'dt.', 'u'], warehouse: ['yw', 'p', '2p', 'u'], customs: ['db', 'yw', '"0p', '"byw', '"bp', 'u'],
    counter: ['"ayl', '"byl', '"a8p', '"b8p', '"a4p', '"b4p', 'u'], gates: ['%', '12<C-d>', '6<C-u>'],
    stacks: ['daw', '2daw', 'diw', 'u'], reading: ['da(', 'di(', 'u'],
    notary: ['da[', 'di[', 'di{', 'dit', 'da{', 'dat', 'u'],
    archive: ['dap', 'p', 'yip', 'u'], shaft: ['3dd', '2dd', '.', '2.'],
  };
  const engine = createEngine();
  for (const [id, sequences] of Object.entries(shown)) {
    const { stage } = stages.find(entry => entry.stage.id === id)!;
    const allowed = stageCommands(stage).filter(command => stage.allowedCommands?.includes(command) ?? true);
    for (const sequence of sequences) {
      let state = engine.init(['oooo rrrr [] x'], { line: 0, col: 0 });
      for (const key of parseKeys(sequence)) {
        const result = engine.step(state, key, { allowedCommands: allowed });
        expect(result.error?.code, `${id}: ${sequence}`).not.toBe('not-allowed');
        state = result.state;
      }
    }
  }
});
