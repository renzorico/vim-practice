import { createEngine, parseKeys, type Position } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim } from '@escape/world';
import { expect, it } from 'vitest';
import { content, stages } from './content.js';
import { activeGuide, keysOf } from './guides.js';
import { createSession, type Session } from './session.js';
import { signsFor } from './stageGuides.js';

const sim = createWorldSim(createEngine());
const storyEngine = createStoryEngine();
const MAX_NOTES = 60;
const WANDERED = [['margin', 'margin.warning'], ['lowlands', 'lowlands.lighthouse'], ['lighthouse', 'lowlands.lighthouse'], ['quarry-road', 'quarry.road'], ['cut', 'quarry.cut'], ['last-page', 'last.page'],
  ['canopy', 'wordwood.ferry'], ['glades', 'wordwood.glades'], ['mouth', 'caves.mouth'], ['gallery', 'caves.gallery'], ['marked', 'caves.marked'], ['labyrinth', 'caves.labyrinth'],
  ['shaft', 'quarry.mason'], ['gates', 'wordwood.gates'], ['jetty', 'port.jetty'], ['warehouse', 'port.warehouse'],
  ['customs', 'port.customs'], ['counter', 'port.counterfeiter'], ['stacks', 'library.stacks'], ['reading', 'library.reading'],
  ['archive', 'library.archive'], ['notary', 'library.notary']] as const;

function open(stageId: string, questId: string) {
  const entry = stages.find(item => item.stage.id === stageId);
  if (!entry) throw new Error(`Unknown stage ${stageId}`);
  const game = createSession({ sim, storyEngine, content, stages, ...entry });
  const dismiss = (session: Session): Session => {
    let next = session;
    for (let count = 0; next.queue.length && next.world.status === 'playing' && count < 100; count += 1) next = game.reduce(next, '<CR>');
    return next;
  };
  const initial = game.init();
  const start = dismiss({ ...initial, story: { ...initial.story, quests: { [questId]: { step: 0, done: false } } } });
  const put = (session: Session, to: Position): Session => dismiss({ ...session, world: sim.apply(session.world, [{ type: 'move-player', to }], entry.stage, entry.legend).state });
  return { entry, start, put, press: (session: Session, key: string) => dismiss(game.reduce(session, key)) };
}
/** A fixed sequence, so a failure can be replayed. */
function sequence(seed: number): () => number {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
}
const WANDER: Readonly<Record<string, readonly (readonly string[])[]>> = {
  shaft: [['h'], ['j'], ['k'], ['l'], ['w'], ['b'], ['0'], ['$'], ['u'], ['<C-r>'], ['<CR>'], ['2', 'j'], ['2', 'k'], ['3', 'l'], ['x'], ['d', 'd'], ['d', 'w'], ['D']],
  gates: [['h'], ['j'], ['k'], ['l'], ['w'], ['b'], ['0'], ['$'], ['u'], ['<C-r>'], ['<CR>'], ['2', 'j'], ['2', 'k'], ['3', 'l'], ['%'], ['f', ')'], ['f', '('], [';'], [', ']],
  jetty: [['h'], ['j'], ['k'], ['l'], ['w'], ['b'], ['0'], ['$'], ['u'], ['<C-r>'], ['<CR>'], ['2', 'j'], ['2', 'k'], ['3', 'l'], ['x'], ['d', 'w'], ['d', '$'], ['d', 'd'], ['d', 'e'], ['D']],
  warehouse: [['h'], ['j'], ['k'], ['l'], ['w'], ['b'], ['0'], ['$'], ['u'], ['<C-r>'], ['<CR>'], ['2', 'j'], ['2', 'k'], ['3', 'l'], ['y', 'y'], ['y', 'w'], ['y', 'e'], ['p'], ['P'], ['d', 'w'], ['x']],
  customs: [['h'], ['j'], ['k'], ['l'], ['w'], ['b'], ['0'], ['$'], ['u'], ['<C-r>'], ['<CR>'], ['2', 'j'], ['2', 'k'], ['3', 'l'], ['y', 'w'], ['d', 'w'], ['d', 'e'], ['p'], ['P'], ['x'], ['d', 'd']],
  counter: [['h'], ['j'], ['k'], ['l'], ['w'], ['b'], ['0'], ['$'], ['u'], ['<C-r>'], ['<CR>'], ['2', 'j'], ['2', 'k'], ['3', 'l'], ['y', 'w'], ['y', 'i', 'w'], ['d', 'w'], ['p'], ['P'], ['x']],
  stacks: [['h'], ['j'], ['k'], ['l'], ['w'], ['b'], ['0'], ['$'], ['u'], ['<C-r>'], ['<CR>'], ['2', 'j'], ['2', 'k'], ['3', 'l'], ['d', 'i', 'w'], ['d', 'a', 'w'], ['.'], ['d', 'w'], ['x']],
  reading: [['h'], ['j'], ['k'], ['l'], ['w'], ['b'], ['0'], ['$'], ['u'], ['<C-r>'], ['<CR>'], ['2', 'j'], ['2', 'k'], ['3', 'l'], ['d', 'a', '('], ['d', 'i', '('], ['d', 'a', '['], ['.'], ['x']],
  archive: [['h'], ['j'], ['k'], ['l'], ['w'], ['b'], ['0'], ['$'], ['u'], ['<C-r>'], ['<CR>'], ['2', 'j'], ['2', 'k'], ['3', 'l'], ['d', 'd'], ['y', 'y'], ['p'], ['P'], ['d', 'a', 'p'], ['y', 'i', 'p'], ['d', 'i', 'p'], ['y', 'a', 'p'], ['}'], ['{']],
  notary: [['h'], ['j'], ['k'], ['l'], ['w'], ['b'], ['0'], ['$'], ['u'], ['<C-r>'], ['<CR>'], ['2', 'j'], ['2', 'k'], ['3', 'l'], ['c', 'i', 'w'], ['d', 'i', 'w'], ['x'], ['d', 'a', 'w'], ['<Esc>'], ['a']],
  margin: [['h'], ['j'], ['k'], ['l'], ['4', 'h'], ['3', 'j'], ['3', 'k'], ['<CR>']],
  lowlands: [['h'], ['j'], ['k'], ['l'], ['w'], ['b'], ['e'], ['$'], ['2', 'j'], ['2', 'k'], ['2', 'e'], ['3', 'w'], ['2', 'b'], ['<CR>']],
  lighthouse: [['h'], ['j'], ['k'], ['l'], ['9', 'h'], ['7', 'k'], ['3', 'k'], ['w'], ['4', 'w'], ['b'], ['0'], ['$'], ['<CR>']],
  'quarry-road': [['h'], ['l'], ['3', 'j'], ['7', 'k'], ['5', 'l'], ['7', 'j'], ['x'], ['4', 'x'], ['w'], ['b'], ['$'], ['0'], ['<CR>']],
  cut: [['h'], ['l'], ['3', 'j'], ['k'], ['3', 'k'], ['d', 'd'], ['2', 'd', 'd'], ['u'], ['<C-r>'], ['0'], ['2', '0', 'l'], ['j'], ['<CR>']],
  'last-page': [['h'], ['j'], ['k'], ['l'], ['w'], ['b'], ['f', 'O'], ['x'], ['p'], ['u'], ['<C-r>'], ['d', 'd'], ['d', 'a', 'w'], ['3', 'j'], ['A', 'l', '<Esc>'], ['i', 'What', '<Esc>'], ['r', 'a']],
  canopy: [['h'], ['l'], ['w'], ['b'], ['e'], ['$'], ['0'], ['f', 'H'], ['f', '='], ['t', 'H'], ['t', '@'], [';'], [','], ['2', 'j'], ['j'], ['k'], ['2', 'k'], ['3', 'f', '=']],
  glades: [['h'], ['l'], ['j'], ['k'], ['$'], ['0'], ['}'], ['{'], ['2', '}'], ['2', '{'], ['4', '}'], ['5', '}'], ['g', 'g'], ['G'], ['<CR>'], ['w']],
  mouth: [['h'], ['j'], ['k'], ['l'], ['n'], ['N'], ['/', 'x', '<CR>'], ['?', 'o', '<CR>'], ['/', 'o', '<CR>'], ['<CR>']],
  gallery: [['h'], ['l'], ['w'], ['3', 'w'], ['5', 'w'], ['b'], ['e'], ['$'], ['0'], ['*'], ['#'], ['n'], ['N']],
  marked: [['h'], ['j'], ['k'], ['l'], ['w'], ['b'], ['m', 'a'], ['m', 'b'], ['`', 'a'], ["'", 'a'], ['$']],
  labyrinth: [['h'], ['j'], ['k'], ['l'], ['m', 'a'], ['`', 'a'], ['n'], ['/', 'x', '<CR>'], ['?', 'y', '<CR>'], ['/', 'u', '<CR>']],
};

it.each(WANDERED)('%s: after any wandering, the note still leads out', (stageId, questId) => {
  const { entry, start, press, put } = open(stageId, questId);
  let cleared = 0;
  for (let seed = 1; seed <= 60; seed += 1) {
    const random = sequence(seed);
    const pressed: string[] = [];
    let session = start;
    const moves = WANDER[stageId] ?? [];
    for (let count = 0; count < 1 + seed % 8; count += 1) {
      for (const key of moves[Math.floor(random() * moves.length)] ?? []) if (session.world.status === 'playing') { session = press(session, key); pressed.push(key); }
    }
    pressed.push('|');
    for (let count = 0; count < MAX_NOTES && session.world.status === 'playing' && session.world.stage === stageId; count += 1) {
      const guide = activeGuide(content, session.story, session.world);
      if (!guide) break;
      // Starting over is the App's to run; the note may ask for it when a sealed room was entered with no mark.
      if (guide.keys[0] === ':e!') { session = start; pressed.push(':e!'); continue; }
      // The marker on the map is the player's to walk to.
      const { cursor } = session.world.engine;
      const at = guide.standAt?.[0];
      // Talking to somebody needs no place in the note: the arrow on the map marks them, and the step is named after them.
      const step = Object.values(session.story.quests)[0]?.step ?? 0;
      const person = session.world.entities.find(entity => entity.id === content.quests.find(quest => quest.id === questId)?.steps[step]?.id);
      if (!at && person && guide.keys.join() === '<CR>' && Math.abs(person.at.line - cursor.line) + Math.abs(person.at.col - cursor.col) !== 1)
        session = [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([line = 0, col = 0]) => ({ line: person.at.line + line, col: person.at.col + col }))
          .filter(near => entry.legend.tiles.some(tile => tile.walkable && tile.char === session.world.engine.lines[near.line]?.[near.col]))
          .slice(0, 1).reduce(put, session);
      if (at && !guide.standAt?.some(place => place.line === cursor.line && place.col === cursor.col)) session = put(session, at);
      for (const key of guide.keys.flatMap(keysOf)) session = press(session, key);
      pressed.push(...guide.keys, ' ');
    }
    // Wandering may cost every heart; it may not leave the note without an answer.
    expect(['cleared', 'dead'], pressed.join('') + JSON.stringify(session.world.engine.cursor)).toContain(session.world.status);
    if (session.world.status === 'cleared') cleared += 1;
  }
  expect(cleared).toBeGreaterThan(40);
}, 30_000);

it.each([
  ['lowlands', 'lowlands.lighthouse', ['2', 'l', '2', 'k', '2', 'l'], 'h'],
  ['lowlands', 'lowlands.lighthouse', [...'3w2j2e2j2b2jw'], '13h'],
  ['lowlands', 'lowlands.lighthouse', [...'3w2j2e2j2b2jw13h'], '<CR>'],
  ['quarry-road', 'quarry.road', [...'3j4x7k5l7j5l3k5r=4l5k', '<CR>'], '5j'],
  ['quarry-road', 'quarry.road', [...'3j4x7k5l7j5l3k5r=4l5k', '<CR>', ...'5j'], '8h'],
  ['glades', 'wordwood.glades', ['}', '2', '}', '2', '}'], '{'],
  ['canopy', 'wordwood.ferry', ['3', 'f', '=', 'f', 'v', 'l'], 'fH'],
  ['gallery', 'caves.gallery', ['*', '2', 'b', '*'], '*'],
  ['labyrinth', 'caves.labyrinth', ['/', 'x', '<CR>', 'm', 'a'], ':e!<CR>'],
] as const)('%s: names a way on, not a wall', (stageId, questId, route, keys) => {
  const { start, press } = open(stageId, questId);
  const session = route.reduce(press, start);
  expect(activeGuide(content, session.story, session.world)?.keys.join('')).toBe(keys);
});

it.each([
  ['lowlands', 'lowlands.lighthouse', '3w2j2e2j2b2jw'], ['lowlands', 'lowlands.lighthouse', '2l2k2l'],
  ['quarry-road', 'quarry.road', '3j4x7k5l7j5l3k5r=4l5k\n'],
] as const)('%s: whoever skipped a lesson is led back to it, and out', (stageId, questId, route) => {
  const { start, press, put } = open(stageId, questId);
  let session = [...route].map(key => key === '\n' ? '<CR>' : key).reduce(press, start);
  for (let count = 0; count < 30 && session.world.status === 'playing'; count += 1) {
    const guide = activeGuide(content, session.story, session.world);
    const at = guide?.standAt?.[0];
    if (at) session = put(session, at);
    session = (guide?.keys ?? []).flatMap(keysOf).reduce(press, session);
  }
  expect(session.world.status).toBe('cleared');
});

it('labels what a search can find, and what the lamp needs', () => {
  const letters = (stageId: string) => signsFor(open(stageId, `caves.${stageId}`).start.world).map(sign => sign.text).sort().join(' ');
  expect(letters('mouth')).toBe('o o o o o x x x x x x');
  expect(letters('labyrinth')).toBe('u u v v w w x x y y z z');
  expect(letters('marked')).toBe('crystal glass oil wick');
});

it.each([
  ['mouth', 'caves.mouth', '?x<CR>3n2nl<CR>?o=<CR>'],
  ['mouth', 'caves.mouth', '?x<CR>3n2nl<CR>?o=<CR>/=<CR>'],
  ['mouth', 'caves.mouth', '/x<CR>'],
  ['labyrinth', 'caves.labyrinth', 'ma/z<CR>'],
  ['labyrinth', 'caves.labyrinth', 'ma/x<CR>/u<CR>'],
  ['labyrinth', 'caves.labyrinth', 'ma/v=<CR>'],
])('%s: the note never searches onto a blot (%s, after %s)', (stageId, questId, route) => {
  const { start, press } = open(stageId, questId);
  let session = parseKeys(route).reduce(press, start);
  for (let count = 0; count < 20 && session.world.status === 'playing'; count += 1) {
    const { hearts } = session.world;
    const named = activeGuide(content, session.story, session.world)?.keys ?? [];
    session = named.flatMap(keysOf).reduce(press, session);
    // Coming home late is another matter: the Minotaur may stand on the stair.
    if (named.join('') !== '`a') expect(session.world.hearts, named.join('')).toBe(hearts);
  }
  expect(session.world.status).toBe('cleared');
});
