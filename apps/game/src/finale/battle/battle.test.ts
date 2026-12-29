import { afterEach, expect, it, vi } from 'vitest';
import { createEngine, parseKeys } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim } from '@escape/world';
import { content, lastPage, lastPageLegend, stages } from '../../play2/content.js';
import { currentQuest } from '../../play2/currentQuest.js';
import { createSession, type Session } from '../../play2/session.js';
import { figureFrames } from '../../scene/fine/people.js';
import { paintArena } from './arena.js';
import { HEIGHT, WIDTH, type BattleLayers } from './art.js';
import { paintClimb } from './climb.js';
import { beatFor, beatMs, CLIMB, phaseOf, ROUNDS, roundsWon, stillAt, turnsLeft, type Beat } from './model.js';
import { paintHome, paintPage, paintWipe } from './page.js';
import { FRIENDS, type Scene } from './scene.js';

const controller = createSession({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(), content, stages, stage: lastPage, legend: lastPageLegend });
const dismiss = (session: Session): Session => session.queue.length || session.clearCard ? dismiss(controller.reduce(session, '<CR>')) : session;
const start = (): Session => { const opened = dismiss(controller.init()); return { ...opened, story: { ...opened.story, quests: { 'last.page': { step: 0, done: false } } } }; };
interface Turn { readonly before: Session; readonly after: Session; readonly beat: Beat | null }
function play(route: string | readonly string[], from = start()): readonly Turn[] {
  let session = from;
  return (typeof route === 'string' ? parseKeys(route) : route).map(key => {
    const before = dismiss(session); session = controller.reduce(before, key);
    return { before, after: session, beat: beatFor(session.lastEvents, before.world, session.world) };
  });
}
const stepOf = (session: Session): string | undefined => currentQuest(content, session.story)?.step.id;
const kinds = (turns: readonly Turn[]): readonly string[] => turns.flatMap(({ beat }) => beat ? [beat.kind === 'strike' ? beat.round.step : beat.kind] : []);
const SOLVED = play(lastPage.solution);
const CLIMBED = '?echo<CR>2k{kff3k2k0gg';
afterEach(() => vi.unstubAllGlobals());

it('shows every round once, in order, between reaching the village and coming home', () => {
  expect(kinds(SOLVED)).toEqual(['stand', ...ROUNDS.map(round => round.step), 'home']);
  expect(kinds(play(`${CLIMBED}llllll`))).toEqual(['stand', 'grab']);
});
it('shows the rows and the place of the moment each round is won', () => {
  for (const { before, beat } of SOLVED) if (beat?.kind === 'strike') {
    const round = beat.round; const kept = round.rows.slice(round.mended);
    // What is not won yet lies right under it, before and after.
    expect(lastPage.map.join('\n'), round.step).toContain(kept.join('\n'));
    expect(round.rows[round.stand.line - 1]?.length, round.step).toBeGreaterThan(round.stand.col);
    expect(stepOf(before)).toBe(round.step);
    expect(round.wants.test(before.world.engine.lines[1] ?? '') || ['lamp', 'nets', 'order'].includes(round.step), round.step).toBe(true);
  }
});
it('knows everybody it draws, and gives every round and every climb a friend who is there', () => {
  const names = FRIENDS.map(([name]) => name);
  for (const { who } of [...ROUNDS, ...CLIMB]) expect(names).toContain(who);
  for (const name of [...names, 'player', 'dot', 'author']) expect(figureFrames(name), name).toBeGreaterThan(0);
  for (const { line, col } of CLIMB) expect(lastPage.map[line]?.length ?? 0).toBeGreaterThanOrEqual(col);
});
it('counts from when the hand came', () => {
  const stood = play(CLIMBED).at(-1)?.after;
  if (!stood) throw new Error('No battle');
  expect(turnsLeft(stood.world)).toBe(6);
  expect(turnsLeft(play('l', stood).at(-1)?.after.world ?? stood.world)).toBe(5);
  expect(roundsWon(SOLVED.at(-1)?.after.world ?? stood.world)).toBe(6);
});

it('is a few still pictures with reduced motion', () => {
  for (const { beat } of SOLVED) if (beat) {
    const shown = new Set(Array.from({ length: 200 }, (_, part) => stillAt(beat, beatMs(beat) * part / 200)));
    expect(shown.size, beat.kind).toBeLessThanOrEqual(4);
    for (const at of shown) expect(at).toBeLessThan(beatMs(beat));
  }
});
function brush() {
  const values: number[] = [];
  const record = (...given: readonly unknown[]): void => { for (const value of given) if (typeof value === 'number') values.push(value); };
  const context = { fillStyle: '', globalAlpha: 1, font: '', textAlign: 'left', imageSmoothingEnabled: true, measureText: (text: string) => ({ width: text.length * 5 }),
    ...Object.fromEntries(['fillRect', 'fillText', 'drawImage', 'scale', 'setTransform', 'translate', 'save', 'restore', 'beginPath', 'rect', 'arc', 'clip', 'moveTo', 'lineTo', 'closePath', 'fill', 'stroke'].map(name => [name, record])) };
  return { context: context as unknown as CanvasRenderingContext2D, values };
}
it.each([false, true])('paints every moment of it without a hole, and leaves the brush as it found it (reduced motion: %s)', reduced => {
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => brush().context }) });
  const layer = { width: WIDTH * 2, height: HEIGHT * 2 } as HTMLCanvasElement;
  const art: BattleLayers = { day: layer, field: layer, worlds: ROUNDS.map(() => layer), boulder: layer, heap: layer, dark: layer, lit: layer, ground: layer, body: layer, arm: layer };
  const check = (turn: Turn, beat: Beat | null, at: number): void => {
    const { context, values } = brush(); const { world } = turn.after; const { cursor, lines } = world.engine;
    const scene: Scene = { world, step: stepOf(turn.after), talking: false, beat, at, now: 4321 + at, reduced, line: cursor.line, col: cursor.col, hop: 0, camera: cursor.line, floor: lines.length - 1 };
    if (world.status === 'cleared') paintHome(context, art, scene);
    else if (beat?.kind === 'strike') (at < 3600 ? paintArena : paintWipe)(context, art, scene);
    else ({ climb: paintClimb, arena: paintArena, page: paintPage })[phaseOf(world)](context, art, scene);
    expect(values.length).toBeGreaterThan(20);
    expect(values.every(Number.isFinite), `${stepOf(turn.after)} ${at}`).toBe(true);
    expect(context.globalAlpha, `${stepOf(turn.after)} ${beat?.kind} ${at}`).toBe(1);
  };
  for (const turn of [...SOLVED, ...play(`${CLIMBED}llllll`)]) {
    check(turn, null, 0);
    if (turn.beat) for (const part of [0, 0.1, 0.3, 0.5, 0.75, 0.99]) check(turn, turn.beat, beatMs(turn.beat) * part);
  }
});
