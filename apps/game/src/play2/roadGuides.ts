import type { Position } from '@escape/engine';
import type { WorldState } from '@escape/world';
import type { FieldSign } from '../scene/labelLayout.js';
import type { Guide } from './guides.js';

/** The first five stages. The note names one move at a time, counted from where the player is. */
const cell = (line: number, col: number): Position => ({ line, col });
const press = (...keys: readonly string[]): Guide => ({ kind: 'do', keys });
const row = (world: WorldState, line: number): string => world.engine.lines[line] ?? '';
const times = (count: number, ...keys: readonly string[]): Guide => count === 1 ? press(...keys) : press(...String(count), ...keys);
/** Straight along the row, or straight along the column. */
const across = (from: number, to: number): Guide => times(Math.abs(to - from), to > from ? 'l' : 'h');
const along = (from: number, to: number): Guide => times(Math.abs(to - from), to > from ? 'j' : 'k');
const RETRY = press(':e!', '<CR>');

// The Margin: a road of twelve tiles, and a gate at the end of it.
const ROAD = { line: 7, from: 15, gate: 27 } as const;
function margin(world: WorldState): Guide {
  const at = world.engine.cursor;
  return at.line === ROAD.line ? across(at.col, ROAD.gate)
    : { ...times(ROAD.gate - ROAD.from, 'l'), standAt: [cell(ROAD.line, ROAD.from)] };
}

// The Lowlands: one row of stones per hop, and the ladder down from it.
const LOW = { w: 3, e: 5, b: 7, jetty: 9 } as const;
const LADDERS: Readonly<Record<number, number>> = { [LOW.w]: 12, [LOW.e]: 23, [LOW.b]: 10 };
const ROAD_END = 5;
const NOTE_COLS: readonly number[] = [10, 12];
/** The first and the last tile of every stone in a row. */
const stones = (text: string): readonly { readonly from: number; readonly to: number }[] =>
  [...text.matchAll(/o+/g)].map(match => ({ from: match.index, to: match.index + match[0].length - 1 }));

/** The door waits for Wren's lesson. Whoever ran past climbs back, ladder by ladder. */
function backToWren(line: number, col: number, words: ReturnType<typeof stones>): Guide {
  const up = LADDERS[line - 2];
  if (up === undefined) return press('k');
  if (col === up) return press('2', 'k');
  if (line === LOW.jetty) return across(col, up);
  return up < col ? times(words.filter(word => word.from < col && word.from >= up).length, 'b')
    : times(words.filter(word => word.from > col && word.from <= up).length, 'w');
}

function lowlands(step: string, world: WorldState): Guide | null {
  const { line, col } = world.engine.cursor;
  const words = stones(row(world, line));
  const ladder = LADDERS[line];
  if (line < LOW.w) {
    // Wren stands in the last column of the grass.
    const below = world.entities.some(entity => entity.def.solid && entity.at.col === col && entity.at.line > line && entity.at.line <= LOW.w);
    return below ? press('h') : along(line, LOW.w);
  }
  // Wren calls from the end of the road; past it, the way back is stone by stone.
  if (step === 'wren' && line > LOW.w) {
    // The Scribe's note blocks the jetty until it is read, from this side too.
    const past = line === LOW.jetty && col >= NOTE_COLS[1]! && world.entities.some(entity => entity.id === 'scribe-note');
    return !past ? backToWren(line, col, words) : col === NOTE_COLS[1] ? press('<CR>') : across(col, NOTE_COLS[1]!);
  }
  if (step === 'wren') return col < ROAD_END ? press('e') : times(words.filter(word => word.from < col).length, 'b');
  if (line === LOW.jetty) {
    if (step === 'lighthouse') return press('$');
    return NOTE_COLS.includes(col) ? press('<CR>') : across(col, col < NOTE_COLS[0]! ? NOTE_COLS[0]! : NOTE_COLS[1]!);
  }
  // On a ladder there is only down.
  if (ladder === undefined) return press('j');
  if (col === ladder) return press('2', 'j');
  if (line === LOW.w) return col > ladder ? press('b') : times(words.filter(word => word.from > col && word.from <= ladder).length, 'w');
  if (line === LOW.e) return times(words.filter(word => word.to > col).length, 'e');
  return col < ladder ? press('w') : times(words.filter(word => word.from < col && word.from >= ladder).length, 'b');
}

// The Lighthouse: up the left wall, along the stones, up the right wall, back to the left, up to the lamp.
const TOWER = { stairs: 1, stones: 7, far: 19, landing: 4, lamp: 2, keeper: 10, hall: 10 } as const;
function lighthouse(world: WorldState): Guide {
  const { line, col } = world.engine.cursor;
  if (line >= TOWER.hall) {
    if (col === TOWER.stairs) return along(line, TOWER.stones);
    return row(world, line).slice(TOWER.stairs, col).trim() === '' ? across(col, TOWER.stairs) : press('k');
  }
  if (line > TOWER.stones) return along(line, TOWER.stones);
  if (line === TOWER.stones && col < TOWER.far) return times(stones(row(world, line)).filter(word => word.from > col).length, 'w');
  if (line > TOWER.landing) return along(line, TOWER.landing);
  if (line === TOWER.landing) return col === 0 ? along(line, TOWER.lamp) : press('0');
  if (line !== TOWER.lamp) return along(line, TOWER.lamp);
  const beside = col < TOWER.keeper ? TOWER.keeper - 1 : TOWER.keeper + 1;
  return col === beside ? press('<CR>') : across(col, beside);
}

// The Quarry Road: slide the gravel four tiles, go round by the shaft, bridge the river, climb to the gate.
const QUARRY = { road: 9, gravel: 5, slide: 4, top: 2, shaft: 10, bank: 15, river: 6, stairs: 23, gate: 24, width: 28 } as const;
function quarry(world: WorldState, readNote: boolean): Guide | null {
  const { line, col } = world.engine.cursor;
  const text = row(world, line);
  const river = row(world, QUARRY.river);
  // `x` pulled the far bank, or the road, further than the way through allows.
  const slid = QUARRY.width - row(world, QUARRY.road).length;
  if (river.length !== QUARRY.width || slid > QUARRY.slide) return RETRY;
  if (col > QUARRY.bank || (line === QUARRY.river && col === QUARRY.bank)) {
    if (line === QUARRY.road) return across(col, QUARRY.bank);
    // Over the bridge without the note: the gate stays shut until it is read, so back the same way.
    if (!readNote && col > QUARRY.bank) {
      if (line === QUARRY.river) return across(col, QUARRY.bank);
      return col === QUARRY.stairs ? along(line, QUARRY.river) : across(col, QUARRY.stairs);
    }
    if (line === QUARRY.river) {
      if (col === QUARRY.bank && !readNote) return press('<CR>');
      const water = river.lastIndexOf('~');
      if (water > col) return press(...String(water - col + 1), 'r', '=');
      return col === QUARRY.stairs ? along(line, 1) : across(col, QUARRY.stairs);
    }
    if (line === 1 && Math.abs(col - QUARRY.gate) === 1) return press('<CR>');
    if (line === 2 && col === QUARRY.gate) return press('<CR>');
    if (line === 1 && col === QUARRY.gate) return press('h');
    return col === QUARRY.stairs ? along(line, 1) : across(col, QUARRY.stairs);
  }
  if (line === QUARRY.road && col >= QUARRY.shaft) return col === QUARRY.bank ? along(line, QUARRY.river) : across(col, QUARRY.bank);
  if (col === QUARRY.bank) return along(line, QUARRY.river);
  if (slid < QUARRY.slide) return { ...times(QUARRY.slide - slid, 'x'), standAt: [cell(QUARRY.road, QUARRY.gravel)] };
  if (col === QUARRY.shaft) return along(line, QUARRY.road);
  if (line === QUARRY.top) return across(col, QUARRY.shaft);
  if (col === QUARRY.gravel) return along(line, QUARRY.top);
  if (col > QUARRY.gravel) return across(col, QUARRY.gravel);
  // The tents stand between the west wall and the column with the way up.
  const clear = text.slice(col + 1, QUARRY.gravel).trim() === '';
  return clear ? across(col, QUARRY.gravel) : press('k');
}

// The Cut: two ledges. Wipe the row with the Blots on it, bring it back without them, and cross.
const CUT = { start: 3, upper: 5, pit: 6, end: 23, west: 7, rows: 13 } as const;
const LEDGE = '.'.repeat(24);
const isBlot = (world: WorldState, line: number): boolean => world.entities.some(entity => entity.def.kind === 'blot' && entity.at.line === line);
/** Back to where the row under the ledge has ground to land on. */
const landing = (col: number): Guide | null => col === 0 ? press('l') : col > CUT.west ? press('0') : null;

function cut(world: WorldState): Guide {
  const { line, col } = world.engine.cursor;
  const { lines, redoStack } = world.engine;
  const free = world.flags['cut.dot-free'] === true;
  const whole = lines.length === CUT.rows;
  if (!free) {
    if (!whole) return press('u');
    if (line < CUT.upper) return col === CUT.end || col !== 6 ? along(line, CUT.upper) : press('h');
    if (line > CUT.upper) return col === CUT.end ? press('<CR>') : press('k');
    if (isBlot(world, line)) return col > CUT.west ? press('0') : press('d', 'd');
    return col === CUT.end ? press('j') : across(col, CUT.end);
  }
  const lower = lines.lastIndexOf(LEDGE);
  // Both lower rows are wiped: nothing is left to walk on until they come back.
  if (lines.length < CUT.rows - 1) return press('u');
  if (line > lower) return press('<CR>');
  if (line === lower) {
    if (isBlot(world, lower) || isBlot(world, lower + 1)) return landing(col) ?? press('2', 'd', 'd');
    return col === CUT.end ? press('j') : across(col, CUT.end);
  }
  if (col === CUT.end && line !== CUT.upper) return whole && redoStack.length > 0 ? press('<C-r>') : along(line, CUT.upper);
  if (col > CUT.west) return press('0');
  if (col !== CUT.start) return across(col, CUT.start);
  return along(line, lower);
}

/** Undefined: not one of these steps. */
export function roadGuide(questId: string, step: string, world: WorldState): Guide | null | undefined {
  if (questId === 'margin.warning') return step === 'cross' ? margin(world) : undefined;
  if (questId === 'lowlands.lighthouse') return world.stage === 'lighthouse' ? lighthouse(world) : lowlands(step, world);
  if (questId === 'quarry.road') return quarry(world, step !== 'cut' && step !== 'note');
  return questId === 'quarry.cut' ? cut(world) : undefined;
}

/** What the count in the note is counting. */
export function roadSigns(step: string | undefined, world: WorldState): readonly FieldSign[] {
  const { line, col } = world.engine.cursor;
  switch (world.stage) {
    case 'margin': return step === 'cross' ? [{ line: ROAD.line, from: ROAD.from, to: ROAD.gate, text: '12 tiles' }] : [];
    case 'lowlands': {
      const ladder = LADDERS[line];
      if (step === 'wren' || ladder === undefined || col === ladder) return [];
      return stones(row(world, line)).filter(word => word.from <= ladder && ladder <= word.to)
        .map(word => line === LOW.e ? { line, from: word.to, to: word.to, text: 'its end' } : { line, from: word.from, to: word.to, text: 'ladder' });
    }
    case 'quarry-road': {
      if (row(world, QUARRY.road).length === QUARRY.width) return [{ line: QUARRY.road, from: QUARRY.gravel, to: QUARRY.gravel + QUARRY.slide - 1, text: '4 tiles' }];
      return col === QUARRY.bank && row(world, QUARRY.river).charAt(QUARRY.bank + 1) === '~'
        ? [{ line: QUARRY.river, from: QUARRY.bank, to: row(world, QUARRY.river).lastIndexOf('~'), text: '5 tiles' }] : [];
    }
    case 'cut': {
      const lower = world.engine.lines.lastIndexOf(LEDGE);
      return world.flags['cut.dot-free'] === true && line === lower && isBlot(world, lower) ? [{ line: lower, from: 1, to: CUT.west, text: '2 rows' }] : [];
    }
    default: return [];
  }
}
