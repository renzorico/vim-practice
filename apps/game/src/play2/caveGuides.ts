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

/** How many matches of `char` a search goes through to land on `target`, round the end of the buffer if it must. */
function matchesTo(world: WorldState, char: string, target: Position, forward: boolean): number {
  const here = world.engine.cursor;
  const found = cellsOf(world, char);
  const ahead = [...found.filter(at => isBefore(here, at)), ...found.filter(at => !isBefore(here, at))];
  const behind = [...found.filter(at => isBefore(at, here)).reverse(), ...found.filter(at => !isBefore(at, here)).reverse()];
  return (forward ? ahead : behind).findIndex(at => same(at, target)) + 1;
}

/** The search that lands on `target`: `n` or `N` when the last search was for it, else the stage's own direction first. */
function seek(world: WorldState, char: string, target: Position, forward: boolean): Guide {
  const last = world.engine.lastSearch;
  if (last?.pattern === char) {
    const next = matchesTo(world, char, target, last.forward);
    const back = matchesTo(world, char, target, !last.forward);
    return back < next ? counted(back, 'N') : counted(next, 'n');
  }
  const way = matchesTo(world, char, target, forward) === 1 || matchesTo(world, char, target, !forward) !== 1 ? forward : !forward;
  return press(way ? '/' : '?', char, '<CR>');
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
  { flag: 'labyrinth.x', char: 'x', at: { line: 2, col: 9 } },
  { flag: 'labyrinth.y', char: 'y', at: { line: 2, col: 2 } },
  { flag: 'labyrinth.z', char: 'z', at: { line: 16, col: 3 } },
];
const LOWER_PULLS: readonly Rune[] = [
  { flag: 'labyrinth.u', char: 'u', at: { line: 10, col: 2 } },
  { flag: 'labyrinth.v', char: 'v', at: { line: 12, col: 8 } },
  { flag: 'labyrinth.w', char: 'w', at: { line: 14, col: 5 } },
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

/** The word to leave each gallery room by, and how many copies on the next good room is. */
const LEAVE_BY: Readonly<Record<number, { readonly word: string; readonly copies: number }>> = {
  1: { word: 'ink', copies: 1 }, 3: { word: 'map', copies: 1 }, 5: { word: 'key', copies: 1 },
  7: { word: 'lamp', copies: 2 }, 9: { word: 'lamp', copies: 1 }, 11: { word: 'pen', copies: 1 },
};
const GALLERY_ECHO: Position = { line: 13, col: 6 };

function gallery(world: WorldState): Guide | null {
  const here = world.engine.cursor;
  if (here.line === GALLERY_ECHO.line) {
    return here.col === GALLERY_ECHO.col - 1 ? press('<CR>') : here.col < GALLERY_ECHO.col ? press('w') : press('b');
  }
  const leave = LEAVE_BY[here.line];
  const text = world.engine.lines[here.line];
  if (!leave || text === undefined) return null;
  const from = text.indexOf(leave.word);
  // On the word, or on the ledge right before it: `*` takes the word ahead.
  if (here.col >= from - 1 && here.col < from + leave.word.length) return leave.copies === 1 ? press('*') : press(String(leave.copies), '*');
  if (here.col < from) return press('w');
  // A counted jump can end in the closed room on the right, and no way back crosses its rock.
  return text.slice(from, here.col).includes('#') ? RESTART : press('b');
}

/** The Marked's tunnel, corner by corner, from the fork beside the Echo to the glass. The crystal's branch leaves it at its row. */
const TUNNEL: readonly Position[] = [
  { line: 3, col: 9 }, { line: 3, col: 6 }, { line: 1, col: 6 }, { line: 1, col: 13 }, { line: 5, col: 13 },
  { line: 7, col: 13 }, { line: 7, col: 6 }, { line: 9, col: 6 }, { line: 9, col: 14 },
];
const FORK = 0; const BRANCH = 4; const LOWER_FORK = 6; const GLASS = 8;
const CRYSTAL: Position = { line: 5, col: 2 };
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
  const fork = TUNNEL[FORK]; const branch = TUNNEL[BRANCH]; const lower = TUNNEL[LOWER_FORK];
  if (!fork || !branch || !lower) return null;
  const first = world.engine.marks['a']; const second = world.engine.marks['b'];
  const home = same(first, fork) ? press('`a') : undefined;
  const walk = (corner: number): Guide => run(here, corner) ?? home ?? RESTART;
  if (!home) return same(here, fork) ? press('ma') : walk(FORK);
  if (!has(world, 'marked.crystal')) {
    return here.line === CRYSTAL.line && here.col <= branch.col ? towards(here, CRYSTAL) : walk(BRANCH);
  }
  if (!has(world, 'marked.lower')) {
    if (here.line === CRYSTAL.line && here.col < branch.col) return towards(here, branch);
    if (second?.line !== lower.line) return same(here, lower) ? press('mb') : walk(LOWER_FORK);
    return has(world, 'marked.glass') ? press("'b") : walk(GLASS);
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
const SEARCHED_FOR: Readonly<Record<string, string>> = { mouth: 'xo', labyrinth: 'xyzuvw' };
/** Where a stage is searched, each find shows its letter; the Marked's finds say what they are, ticked once fetched. */
export function caveSigns(world: WorldState): readonly FieldSign[] {
  const letters = SEARCHED_FOR[world.stage];
  return [...letters ?? Object.keys(FINDS)].flatMap(char => cellsOf(world, char).map(at => ({
    line: at.line, from: at.col, to: at.col, text: letters ? char : FINDS[char] ?? char,
    ...(!letters && has(world, `marked.${FINDS[char]}`) ? { done: true } : {}),
  })));
}
