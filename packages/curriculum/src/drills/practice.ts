import { createRng, int } from '../generators/rng.js';
import type { Difficulty } from '../phase3.js';
import { effectiveBox } from '../skills/index.js';
import type { Mastery, SkillId } from '../types.js';
import { exerciseOf } from './exercise.js';
import { generateRep } from './generators.js';
import { applySetResult } from './session.js';
import type { DrillRep, DrillSet, RepResult } from './types.js';

export type MasteryBook = Readonly<Record<SkillId, Mastery>>;

/** Sets that belong to no single skill. */
export const REVIEW_SET: SkillId = 'set.review';
export const DAILY_SET: SkillId = 'set.daily';

/** Days a skill rests in each box before it is asked again. */
const REST_DAYS = [0, 1, 2, 4, 7, 15] as const;
const MS_PER_DAY = 86_400_000;
export const REVIEW_REPS = 10;
const DAILY_DIFFICULTIES: readonly Difficulty[] = [1, 2, 2, 3, 3];
export const DAILY_REPS = DAILY_DIFFICULTIES.length;
const SEED_STRIDE = 101;
const MAX_REDRAWS = 24;
const REDRAW_STRIDE = 7919;

/** How many days a skill in this box is left alone. */
export const restDays = (box: Mastery['box']): number => REST_DAYS[box];

function restedMs(mastery: Mastery, now: string): number {
  return Date.parse(now) - Date.parse(mastery.lastPracticed) - REST_DAYS[mastery.box] * MS_PER_DAY;
}

/** True when a skill should be asked again: never practised, or rested as long as its box allows. */
export function isDue(mastery: Mastery | undefined, now: string): boolean {
  return mastery === undefined || restedMs(mastery, now) >= 0;
}

/** The skills to ask again: the ones practised before come first, weakest and longest overdue; then the new ones, as given. */
export function dueSkills(skills: readonly SkillId[], book: MasteryBook, now: string): readonly SkillId[] {
  const due = skills.filter(skill => isDue(book[skill], now));
  const known = due.flatMap(skill => book[skill] ?? []);
  known.sort((left, right) => effectiveBox(left, now) - effectiveBox(right, now) || restedMs(right, now) - restedMs(left, now));
  return [...known.map(mastery => mastery.skill), ...due.filter(skill => book[skill] === undefined)];
}

/** One exercise for each skill given, never the same exercise twice. */
function mixedSet(id: SkillId, seed: number, asked: readonly { readonly skill: SkillId; readonly difficulty: Difficulty }[]): DrillSet {
  const shown = new Set<string>();
  const reps = asked.map(({ skill, difficulty }, index): DrillRep => {
    const draw = (attempt: number): DrillRep => generateRep(skill, seed * SEED_STRIDE + index + attempt * REDRAW_STRIDE, difficulty);
    let rep = draw(0);
    for (let attempt = 1; attempt <= MAX_REDRAWS && shown.has(exerciseOf(rep)); attempt += 1) rep = draw(attempt);
    shown.add(exerciseOf(rep));
    return rep;
  });
  return { skill: id, seed, reps };
}

export function buildReviewSet(skills: readonly SkillId[], seed: number): DrillSet {
  return mixedSet(REVIEW_SET, seed, skills.slice(0, REVIEW_REPS).map(skill => ({ skill, difficulty: 2 })));
}

/** Whole days since 1970 for a calendar date such as '2026-12-29'. */
export function dayNumber(date: string): number {
  const time = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(time)) throw new Error(`Not a calendar date: ${date}`);
  return Math.floor(time / MS_PER_DAY);
}

/** The page of a day: the same five exercises for everybody who knows the same skills. */
export function buildDailySet(skills: readonly SkillId[], date: string): DrillSet {
  if (skills.length === 0) throw new Error('A page needs a skill to ask');
  const seed = dayNumber(date);
  const rng = createRng(seed);
  const rest: SkillId[] = [];
  const asked = DAILY_DIFFICULTIES.map(difficulty => {
    if (rest.length === 0) rest.push(...skills);
    return { skill: rest.splice(int(rng, 0, rest.length - 1), 1)[0]!, difficulty };
  });
  return mixedSet(DAILY_SET, seed, asked);
}

/**
 * Exercises mixed in from other skills count for the skill they ask. Solved the shortest way, a skill that was due
 * moves up; missed, it moves down; solved a longer way, it stays where it is and is asked again.
 */
export function applyMixedResults(book: MasteryBook, reps: readonly DrillRep[], results: readonly RepResult[], now: string, except?: SkillId): MasteryBook {
  return reps.reduce<MasteryBook>((next, rep, index) => {
    const result = results[index];
    const known = next[rep.skill];
    if (result === undefined || result === 'done' || rep.skill === except) return next;
    if (result === 'clean' && !isDue(known, now)) return next;
    return { ...next, [rep.skill]: applySetResult(known, rep.skill, result === 'clean', now) };
  }, book);
}
