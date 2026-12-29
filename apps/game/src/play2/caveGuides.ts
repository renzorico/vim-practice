import type { Position } from '@escape/engine';
import type { WorldState } from '@escape/world';
import type { FieldSign } from '../scene/labelLayout.js';
import type { Guide } from './guides.js';

/** The caves: rooms sealed in rock, reached by search and by marks. The note names the next move from where the player is. */
/** A mark is two presses, `m` then its letter, so it is drawn as two keys. `:e!` stays the word it is typed as. */
const press = (...keys: readonly string[]): Guide => ({ keys: keys.flatMap(key => /^[m`'][a-z]$/.test(key) ? [...key] : [key]) });
const RESTART = press(':e!', '<CR>');
const same = (left: Position | undefined, right: Position): boolean => left?.line === right.line && left.col === right.col;
const counted = (count: number, key: string): Guide => count === 1 ? press(key) : press(...String(count), key);
const has = (world: WorldState, flag: string): boolean => world.flags[flag] === true;

const cellsOf = (world: WorldState, char: string): readonly Position[] => world.engine.lines.flatMap((text, line) =>
  [...text].flatMap((found, col) => found === char ? [{ line, col }] : []));
const isBefore = (left: Position, right: Position): boolean => left.line < right.line || left.line === right.line && left.col < right.col;

/** The letters a stage is searched for. */
const SEARCHED_FOR: Readonly<Record<string, string>> = { mouth: 'xo', labyrinth: 'xyzuvw' };
/** Where a search for plain text can land, in buffer order. */
const matchesOf = (world: WorldState, text: string): readonly Position[] => text === '' ? [] : world.engine.lines.flatMap((row, line) =>
  [...row].flatMap((_, col) => row.startsWith(text, col) ? [{ line, col }] : []));

/** The matches a search from `from` goes through, in its order, round the end of the buffer. */
function matchesFrom(world: WorldState, text: string, from: Position, forward: boolean): readonly Position[] {
  const found = matchesOf(world, text);
  return forward
    ? [...found.filter(at => isBefore(from, at)), ...found.filter(at => !isBefore(from, at))]
    : [...found.filter(at => isBefore(at, from)).reverse(), ...found.filter(at => !isBefore(at, from)).reverse()];
}
const onBlot = (world: WorldState, at: Position): boolean => world.entities.some(entity => entity.def.kind === 'blot' && same(entity.at, at));

/** The search that lands on `target`: `n` or `N` when the last search finds it, else `/` or `?`, the stage's own direction first. */
function seek(world: WorldState, char: string, target: Position, forward: boolean): Guide {
  const here = world.engine.cursor;
  const last = world.engine.lastSearch;
  const directions = [forward, !forward];
  const lands = (from: Position): boolean | undefined => directions.find(way => same(matchesFrom(world, char, from, way)[0], target));
  const direct = lands(here);
  if (last && (last.pattern === char || direct === undefined)) {
    const steps = (way: boolean): number => matchesFrom(world, last.pattern, here, way).findIndex(at => same(at, target)) + 1;
    const next = steps(last.forward); const back = steps(!last.forward);
    if (next > 0) return back < next ? counted(back, 'N') : counted(next, 'n');
  }
  if (direct !== undefined) return press(direct ? '/' : '?', char, '<CR>');
  // Both ways meet another match first. Go round by a letter with nothing on it, from where one search does it.
  for (const letter of SEARCHED_FOR[world.stage] ?? '') for (const way of directions) {
    const landing = matchesFrom(world, letter, here, way)[0];
    if (landing && !onBlot(world, landing) && lands(landing) !== undefined) return press(way ? '/' : '?', letter, '<CR>');
  }
  return press(forward ? '/' : '?', char, '<CR>');
}

interface Rune { readonly flag: string; readonly char: string; readonly at: Position }
const nextRune = (world: WorldState, runes: readonly Rune[]): Rune | undefined => runes.find(rune => !has(world, rune.flag));

const CRYSTALS: readonly Rune[] = [
  { flag: 'mouth.deep', char: 'x', at: { line: 5, col: 14 } },
  { flag: 'mouth.middle', char: 'x', at: { line: 3, col: 13 } },
  { flag: 'mouth.top', char: 'x', at: { line: 1, col: 13 } },
];
const STONES: readonly Rune[] = [
  { flag: 'mouth.stone-low', char: 'o', at: { line: 7, col: 6 } },
  { flag: 'mouth.stone-back', char: 'o', at: { line: 1, col: 10 } },
  { flag: 'mouth.stone-deep', char: 'o', at: { line: 11, col: 4 } },
];
const BESIDE_CAVE_ECHO: Position = { line: 1, col: 14 };

function mouth(step: string, world: WorldState): Guide | null {
  if (step === 'echo') {
    const here = world.engine.cursor;
    if (same(here, BESIDE_CAVE_ECHO)) return press('<CR>');
    return same(here, { line: 1, col: 13 }) ? press('l', '<CR>') : seek(world, 'x', { line: 1, col: 13 }, false);
  }
  const rune = nextRune(world, step === 'crystals' ? CRYSTALS : STONES);
  return rune ? seek(world, rune.char, rune.at, step === 'stones') : null;
}

const PULLS: readonly Rune[] = [
  { flag: 'labyrinth.x', char: 'x', at: { line: 10, col: 9 } },
  { flag: 'labyrinth.y', char: 'y', at: { line: 8, col: 3 } },
  { flag: 'labyrinth.z', char: 'z', at: { line: 12, col: 13 } },
];
const LOWER_PULLS: readonly Rune[] = [
  { flag: 'labyrinth.u', char: 'u', at: { line: 1, col: 2 } },
  { flag: 'labyrinth.v', char: 'v', at: { line: 12, col: 7 } },
  { flag: 'labyrinth.w', char: 'w', at: { line: 2, col: 12 } },
];
const STAIR: Position = { line: 5, col: 3 };

/** Along the row, then along the column. */
function towards(here: Position, target: Position): Guide {
  if (here.line === target.line) return counted(Math.abs(target.col - here.col), target.col > here.col ? 'l' : 'h');
  return counted(Math.abs(target.line - here.line), target.line > here.line ? 'j' : 'k');
}

function labyrinth(step: string, world: WorldState): Guide | null {
  const here = world.engine.cursor;
  const mark = world.engine.marks['a'];
  const inStairRoom = Math.abs(here.line - STAIR.line) <= 1;
  const markInStairRoom = mark !== undefined && Math.abs(mark.line - STAIR.line) <= 1;
  if (!same(mark, STAIR)) {
    if (!inStairRoom) return markInStairRoom ? press('`a') : RESTART;
    if (same(here, STAIR)) return press('ma');
    return towards(here, STAIR);
  }
  const rune = nextRune(world, step === 'levers' ? PULLS : LOWER_PULLS);
  if (rune) return seek(world, rune.char, rune.at, step === 'down');
  return press('`a');
}

interface Leave { readonly word: string; readonly to: Position }
/** Each gallery room by its row and the column it starts at: the word to leave it by, and where the good copy is. */
const TO_MAP: Leave = { word: 'map', to: { line: 7, col: 6 } };
const TO_KEY: Leave = { word: 'key', to: { line: 13, col: 2 } };
const TO_LAMP: Leave = { word: 'lamp', to: { line: 11, col: 7 } };
const LEAVE_BY: Readonly<Record<string, Leave>> = {
  '1:1': { word: 'ink', to: { line: 3, col: 7 } }, '3:1': TO_MAP, '7:1': TO_KEY, '13:1': TO_LAMP,
  '11:1': { word: 'pen', to: { line: 15, col: 2 } },
  // The closed rooms: back by the word that led there, or on by it.
  '5:1': TO_MAP, '5:8': { word: 'wine', to: { line: 11, col: 2 } }, '5:16': { word: 'lake', to: { line: 3, col: 2 } },
  '9:1': TO_KEY, '13:14': TO_KEY, '9:8': TO_LAMP, '9:16': { word: 'nail', to: { line: 7, col: 10 } },
};
const GALLERY_ECHO: Position = { line: 15, col: 6 };

const wordsOf = (text: string): readonly { readonly word: string; readonly col: number }[] =>
  [...text.matchAll(/[a-z]+/g)].map(match => ({ word: match[0], col: match.index }));

/** `*` or `#`, with the count that lands on `to`: the shorter way round, forward on a tie. */
function wholeWord(world: WorldState, word: string, from: Position, to: Position): Guide {
  const copies = world.engine.lines.flatMap((text, line) => wordsOf(text).filter(found => found.word === word).map(({ col }) => ({ line, col })));
  const steps = copies.findIndex(at => same(at, to)) - copies.findIndex(at => same(at, from));
  const forward = (steps + copies.length) % copies.length;
  const back = copies.length - forward;
  return back < forward ? counted(back, '#') : counted(forward, '*');
}

function gallery(world: WorldState): Guide | null {
  const here = world.engine.cursor;
  if (here.line === GALLERY_ECHO.line) {
    return here.col === GALLERY_ECHO.col - 1 ? press('<CR>') : here.col < GALLERY_ECHO.col ? press('w') : press('b');
  }
  const text = world.engine.lines[here.line];
  if (text === undefined) return null;
  const room = text.lastIndexOf('#', here.col) + 1;
  const leave = LEAVE_BY[`${here.line}:${room}`];
  // A counted jump can end in a room whose word is nowhere else, and no way back crosses its rock.
  if (!leave) return RESTART;
  const words = wordsOf(text).filter(({ col }) => col >= room);
  const goal = words.findIndex(({ word }) => word === leave.word);
  const from = words[goal]?.col ?? here.col;
  // On the word, or on the ledge right before it: `*` takes the word ahead.
  if (here.col >= from - 1 && here.col < from + leave.word.length) return wholeWord(world, leave.word, { line: here.line, col: from }, leave.to);
  // To `w` and `b` a ledge between two words is a word too.
  const stops = [...text.matchAll(/[a-z]+|=+/g)].map(match => match.index);
  return here.col < from
    ? counted(stops.filter(col => col > here.col && col <= from).length, 'w')
    : counted(stops.filter(col => col < here.col && col >= from).length, 'b');
}

/** The Marked's tunnel, corner by corner, from the fork beside the Echo to the glass. The crystal is sealed in on the row of its fifth corner. */
const TUNNEL: readonly Position[] = [
  { line: 3, col: 9 }, { line: 3, col: 6 }, { line: 1, col: 6 }, { line: 1, col: 13 }, { line: 5, col: 13 },
  { line: 7, col: 13 }, { line: 7, col: 6 }, { line: 9, col: 6 }, { line: 9, col: 14 },
];
const FORK = 0; const CRYSTAL_ROW = 4; const LOWER_FORK = 6; const GLASS = 8;
const between = (at: number, one: number, other: number): boolean => at >= Math.min(one, other) && at <= Math.max(one, other);
const onSegment = (at: Position, from: Position, to: Position): boolean =>
  between(at.line, from.line, to.line) && between(at.col, from.col, to.col);

/** The next straight run along the tunnel towards one of its corners; undefined outside it. */
function run(here: Position, corner: number): Guide | undefined {
  const goal = TUNNEL[corner];
  if (!goal || same(here, goal)) return undefined;
  for (let index = 0; index < TUNNEL.length - 1; index += 1) {
    const from = TUNNEL[index]; const to = TUNNEL[index + 1];
    if (!from || !to || !onSegment(here, from, to)) continue;
    // On a corner the run that counts is the one on the goal's side.
    if (corner > index ? same(here, to) : same(here, from)) continue;
    return towards(here, corner > index ? to : from);
  }
  return undefined;
}

function marked(world: WorldState): Guide | null {
  const here = world.engine.cursor;
  const fork = TUNNEL[FORK]; const crystalRow = TUNNEL[CRYSTAL_ROW]; const lower = TUNNEL[LOWER_FORK];
  if (!fork || !crystalRow || !lower) return null;
  const { marks } = world.engine;
  // A mark in the tunnel is a way out of the rock. The pockets are at the start of their rows.
  const inTunnel = (at: Position | undefined): boolean => at !== undefined && at.col > 1;
  const home = same(marks['a'], fork) ? press('`a') : undefined;
  const wayOut = home ?? (inTunnel(marks['b']) ? press('`b') : inTunnel(marks['c']) ? press('`c') : RESTART);
  const walk = (corner: number): Guide => run(here, corner) ?? wayOut;
  if (!home) return same(here, fork) ? press('ma') : walk(FORK);
  if (!has(world, 'marked.crystal')) {
    if (marks['b']?.line === crystalRow.line) return press("'b");
    return same(here, crystalRow) ? press('mb') : walk(CRYSTAL_ROW);
  }
  if (!has(world, 'marked.lower')) {
    if (marks['c']?.line !== lower.line) {
      // Out of the rock by the nearer mark.
      if (here.col === 1 && same(marks['b'], crystalRow)) return press('`b');
      return same(here, lower) ? press('mc') : walk(LOWER_FORK);
    }
    if (has(world, 'marked.glass')) return press("'c");
    return here.col === 1 && same(marks['c'], lower) ? press('`c') : walk(GLASS);
  }
  if (!has(world, 'marked.oil')) return press("'a");
  return same(here, fork) ? press('<CR>') : home;
}

export function caveGuide(questId: string, step: string, world: WorldState): Guide | null | undefined {
  switch (questId) {
    case 'caves.mouth': return mouth(step, world);
    case 'caves.gallery': return gallery(world);
    case 'caves.marked': return marked(world);
    case 'caves.labyrinth': return labyrinth(step, world);
    default: return undefined;
  }
}

const FINDS: Readonly<Record<string, string>> = { x: 'crystal', o: 'oil', w: 'wick', g: 'glass' };
/** Where a stage is searched, each find shows its letter; the Marked's finds say what they are, ticked once fetched. */
export function caveSigns(world: WorldState): readonly FieldSign[] {
  const letters = SEARCHED_FOR[world.stage];
  return [...letters ?? Object.keys(FINDS)].flatMap(char => cellsOf(world, char).map(at => ({
    line: at.line, from: at.col, to: at.col, text: letters ? char : FINDS[char] ?? char,
    ...(!letters && has(world, `marked.${FINDS[char]}`) ? { done: true } : {}),
  })));
}
