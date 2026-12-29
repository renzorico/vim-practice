import { expect, it } from 'vitest';
import type { Mastery } from '../types.js';
import { DAILY_REPS, applyMixedResults, buildDailySet, buildReviewSet, dayNumber, dueSkills } from './practice.js';
import { buildDrillSet } from './session.js';
import { DRILL_SKILLS } from './skills.js';

const NOW = '2026-12-29T10:00:00.000Z';
const ALL = DRILL_SKILLS.map(skill => skill.id);
const at = (skill: string, box: Mastery['box'], lastPracticed: string): Mastery => ({ skill, box, lastPracticed, successes: 1, failures: 0 });

it('asks what was forgotten first, then what is new, and leaves alone what still rests', () => {
  const book = {
    'edit.x': at('edit.x', 3, '2026-12-28T10:00:00.000Z'), // rests four days
    'edit.dd': at('edit.dd', 2, '2026-12-27T09:00:00.000Z'), // two days are over
    'edit.r': at('edit.r', 1, '2026-12-20T10:00:00.000Z'),
  };
  expect(dueSkills(['motion.word', 'edit.x', 'edit.r', 'edit.dd'], book, NOW)).toEqual(['edit.r', 'edit.dd', 'motion.word']);
});

it('gives everybody the same page on a day, and another one the day after', () => {
  const today = buildDailySet(ALL, '2026-12-29');
  expect(buildDailySet(ALL, '2026-12-29')).toEqual(today);
  expect(buildDailySet(ALL, '2026-12-30').reps.map(rep => rep.level.startLines)).not.toEqual(today.reps.map(rep => rep.level.startLines));
  expect(new Set(today.reps.map(rep => rep.skill)).size).toBe(DAILY_REPS);
  // The first world teaches two skills, and still fills a page.
  expect(buildDailySet(['motion.hjkl', 'motion.count'], '2026-12-29').reps).toHaveLength(DAILY_REPS);
  expect(dayNumber('2026-12-30') - dayNumber('2026-12-29')).toBe(1);
  expect(() => dayNumber('today')).toThrow('Not a calendar date');
});

it('makes a page for every day of a year at every point of the game', () => {
  const first = dayNumber('2027-01-01');
  for (let day = 0; day < 365; day += 1) {
    const date = new Date((first + day) * 86_400_000).toISOString().slice(0, 10);
    expect(buildDailySet(ALL.slice(0, 2 + day % (ALL.length - 1)), date).reps).toHaveLength(DAILY_REPS);
  }
});

it('counts each mixed exercise for the skill it asks', () => {
  const { reps } = buildReviewSet(['edit.r', 'edit.dd', 'edit.x', 'motion.word'], 1);
  const book = { 'edit.r': at('edit.r', 1, '2026-12-20T10:00:00.000Z'), 'edit.dd': at('edit.dd', 3, NOW), 'edit.x': at('edit.x', 3, NOW) };
  const after = applyMixedResults(book, reps, ['clean', 'clean', 'missed', 'done'], NOW);
  expect(after['edit.r']).toMatchObject({ box: 2, lastPracticed: NOW });
  expect(after['edit.dd']).toBe(book['edit.dd']); // Not due: solving it once more proves nothing new.
  expect(after['edit.x']).toMatchObject({ box: 2, failures: 1 });
  expect(after['motion.word']).toBeUndefined();
});

it('brings the weakest earlier skills back inside a set of ten', () => {
  const asked = buildDrillSet('edit.dot', 5, ['macro.run', 'motion.line', 'edit.x']).reps.map(rep => rep.skill).filter(skill => skill !== 'edit.dot');
  expect(asked).toEqual(['motion.line', 'edit.x']); // Never one that is taught later.
});
