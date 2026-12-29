import type { Key } from '@escape/engine';
import type { LevelRun } from '../contracts.js';
import { createRng, int } from '../generators/rng.js';
import type { Difficulty } from '../phase3.js';
import { countKey } from '../keyCount.js';
import { checkGoals, startLevel, stepLevel } from '../runner/index.js';
import { OVER_PAR_FACTOR } from '../session/index.js';
import type { Mastery, SkillId } from '../types.js';
import { exerciseOf } from './exercise.js';
import { generateRep } from './generators.js';
import { repStartState } from './rep.js';
import { earlierSkills } from './skills.js';
import type { ApplySetResultFn, DrillRep, DrillSet, DrillState, RepResult, SetResult } from './types.js';

export const REPS_PER_SET = 10;
const DIFFICULTIES: readonly Difficulty[] = [1, 1, 1, 2, 2, 2, 2, 3, 3, 3];
/** Reps 8-10 ("choose"): this many of them come from earlier skills when there are any. */
const INTERLEAVED = 2;
const FIRST_CHOOSE_REP = 7;
const SEED_STRIDE = 101;
/** Other draws tried before a set may show the same exercise twice, and how far apart their seeds lie. */
const MAX_REDRAWS = 24;
const REDRAW_STRIDE = 7919;
export const PASS_COMPLETED = 8;
export const PASS_CLEAN = 6;
const MAX_BOX = 5;

/**
 * Reps 1-7 drill the skill; of reps 8-10, two (at random places) bring back earlier skills at difficulty 2:
 * the ones in `recall` first, which the caller orders by how much they need it, then any.
 */
export function buildDrillSet(skill: SkillId, seed: number, recall: readonly SkillId[] = []): DrillSet {
  const pool = earlierSkills(skill).map(entry => entry.id);
  const rng = createRng(seed >>> 0);
  const interleavedAt = new Set<number>();
  while (pool.length > 0 && interleavedAt.size < INTERLEAVED) interleavedAt.add(int(rng, FIRST_CHOOSE_REP, REPS_PER_SET - 1));
  const wanted = recall.filter(id => pool.includes(id));
  const shown = new Set<string>();
  const reps: DrillRep[] = DIFFICULTIES.map((difficulty, index) => {
    const repSeed = seed * SEED_STRIDE + index;
    const older = interleavedAt.has(index) ? wanted.shift() ?? pool[int(rng, 0, pool.length - 1)] ?? skill : null;
    const draw = (attempt: number): DrillRep => generateRep(older ?? skill, repSeed + attempt * REDRAW_STRIDE, older === null ? difficulty : 2);
    let rep = draw(0);
    for (let attempt = 1; attempt <= MAX_REDRAWS && shown.has(exerciseOf(rep)); attempt += 1) rep = draw(attempt);
    shown.add(exerciseOf(rep));
    return rep;
  });
  return { skill, seed, reps };
}

function loadRep(rep: DrillRep): LevelRun {
  const run = startLevel(rep.level);
  const state = repStartState(rep);
  return { ...run, state, goalsMet: checkGoals(rep.level.goals, state) };
}

function currentRep(state: DrillState): DrillRep {
  const rep = state.set.reps[state.index];
  if (rep === undefined) throw new Error(`Drill has no rep ${state.index}`);
  return rep;
}

/** A rep nobody has pressed a key on. */
const UNTOUCHED = { keys: [], typed: 0 } as const;

export function startDrill(set: DrillSet): DrillState {
  const first = set.reps[0];
  if (first === undefined) throw new Error('Empty drill set');
  return { set, index: 0, run: loadRep(first), ...UNTOUCHED, spoiled: [], results: [], retry: false, phase: 'playing', feedback: null };
}

const spoil = (state: DrillState): readonly number[] => state.spoiled.includes(state.index) ? state.spoiled : [...state.spoiled, state.index];

/** Records the rep's result and loads the next rep, or finishes the set. */
function finishRep(state: DrillState, result: RepResult, keys: readonly Key[]): DrillState {
  const rep = currentRep(state);
  const feedback = result === 'clean' ? null : { result, keys, par: rep.level.solution };
  const results = [...state.results, result];
  const spoiled = result === 'clean' ? state.spoiled : spoil(state);
  const next = state.set.reps[state.index + 1];
  if (next === undefined) return { ...state, keys, spoiled, results, feedback, retry: false, phase: 'finished' };
  return { ...state, index: state.index + 1, run: loadRep(next), ...UNTOUCHED, spoiled, results, feedback, retry: false, phase: 'playing' };
}

function miss(state: DrillState): DrillState {
  // First miss: show the par solution, then one retry. A missed retry ends the rep as missed.
  if (state.retry) return finishRep(state, 'missed', state.keys);
  return { ...state, spoiled: spoil(state), phase: 'replay', feedback: { result: 'missed', keys: state.keys, par: currentRep(state).level.solution } };
}

/** The right text is only half of an edit: a rep ends back in Normal mode, as an edit does in a real file. */
export function stepRep(run: LevelRun, key: Key): LevelRun {
  const next = stepLevel(run, key);
  return next.status === 'won' && next.state.mode === 'insert' ? { ...next, status: 'playing' } : next;
}

export function stepDrill(state: DrillState, key: Key): DrillState {
  if (state.phase !== 'playing') return state;
  const run = stepRep(state.run, key);
  const { keys: count, typed } = countKey({ keys: state.keys.length, typed: state.typed }, state.run.state, key);
  const keys = [...state.keys, key].slice(0, count);
  const par = currentRep(state).level.par;
  if (run.status === 'won') {
    // A won retry counts as done, never clean: the solution was shown first, and missing it spoiled the rep.
    return finishRep(state, !state.spoiled.includes(state.index) && count <= par ? 'clean' : 'done', keys);
  }
  const next = { ...state, run, keys, typed };
  if (run.status === 'failed' || count > par * OVER_PAR_FACTOR) return miss(next);
  return next;
}

export function giveUpRep(state: DrillState): DrillState {
  return state.phase === 'playing' ? miss(state) : state;
}

/** The same rep from its first key, for a player who has lost the way. */
export function restartRep(state: DrillState): DrillState {
  if (state.phase !== 'playing' || state.keys.length === 0) return state;
  return { ...state, run: loadRep(currentRep(state)), ...UNTOUCHED, spoiled: spoil(state) };
}

/** The same reps from the first. What has gone wrong once stays so: its answer may have been shown. */
export function restartSet(state: DrillState): DrillState {
  const begun = state.phase === 'playing' && state.keys.length > 0;
  return { ...startDrill(state.set), spoiled: begun ? spoil(state) : state.spoiled };
}

/** Leaves the replay: the missed rep reloads once for its retry. */
export function continueDrill(state: DrillState): DrillState {
  if (state.phase !== 'replay') return state;
  return { ...state, run: loadRep(currentRep(state)), ...UNTOUCHED, retry: true, phase: 'playing' };
}

export function scoreSet(results: readonly RepResult[]): SetResult {
  const clean = results.filter(result => result === 'clean').length;
  const done = results.filter(result => result === 'done').length;
  const missed = results.filter(result => result === 'missed').length;
  return { clean, done, missed, passed: clean + done >= PASS_COMPLETED && clean >= PASS_CLEAN };
}

/** Leitner: a passed set lifts the skill one box (max 5), a failed one drops it one (min 0). */
export const applySetResult: ApplySetResultFn = (mastery: Mastery | undefined, skill, passed, now) => {
  const box = mastery?.box ?? 0;
  const next = passed ? Math.min(MAX_BOX, box + 1) : Math.max(0, box - 1);
  return {
    skill,
    box: next as Mastery['box'],
    lastPracticed: now,
    successes: (mastery?.successes ?? 0) + (passed ? 1 : 0),
    failures: (mastery?.failures ?? 0) + (passed ? 0 : 1),
  };
};
