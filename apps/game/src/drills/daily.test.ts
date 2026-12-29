import { expect, it } from 'vitest';
import { stages } from '../play2/content.js';
import { DAILY_KEY, dailyPage, daysInARow, localDate, pageOfWorld, readDaily, saveDaily, shareText, type DailyResult } from './daily.js';

const done: DailyResult = { world: 'jetty', results: ['clean', 'clean', 'done', 'missed', 'clean'], seconds: 72 };
const upTo = (id: string): string[] => stages.slice(0, stages.findIndex(({ stage }) => stage.id === id) + 1).map(({ stage }) => stage.id);

it('makes the page from the worlds that are cleared whole', () => {
  expect(dailyPage([])).toBeNull();
  const margin = dailyPage(['margin']);
  expect(margin?.skills).toEqual(['motion.hjkl', 'motion.count']);
  expect(dailyPage(upTo('lowlands'))).toEqual(margin); // One stage into the Lowlands is still the page of The Margin.
  expect(dailyPage(upTo('log'))?.skills).toContain('mode.insert');
  expect(dailyPage(stages.map(({ stage }) => stage.id))?.skills).toContain('macro.run');
});

it('knows the page of a day that was done some worlds ago', () => {
  const page = dailyPage(['margin'])!;
  expect(pageOfWorld(page.world)).toEqual(page);
  expect(pageOfWorld('nowhere')).toBeNull();
});

it('counts the days in a row, over a new year and while today is still open', () => {
  const record = { '2026-12-30': done, '2026-12-31': done, '2027-01-01': done, '2026-12-28': done };
  expect(daysInARow(record, '2027-01-01')).toBe(3);
  expect(daysInARow(record, '2027-01-02')).toBe(3);
  expect(daysInARow(record, '2027-01-03')).toBe(0);
  expect(localDate(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
});

it('shares how it went without giving the exercises away', () => {
  expect(shareText('2026-12-29', 'Copper Port', done, 4, 'https://example.test/')).toBe(
    'UNSAVED, the Vim page of 2026-12-29 (Copper Port)\n\u25A0 \u25A0 \u25E7 \u25A1 \u25A0  3 of 5 the shortest way, in 1:12\n4 days in a row\nhttps://example.test/');
});

it('keeps the days, and starts again from a record that is broken', () => {
  const values = new Map<string, string>();
  const storage = () => ({ getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); }, removeItem: (key: string) => { values.delete(key); } });
  saveDaily(storage, { '2026-12-29': done });
  expect(readDaily(storage)).toEqual({ '2026-12-29': done });
  // A second tab that was opened before: the first try of a day stays, and no other day is lost.
  expect(saveDaily(storage, { '2026-12-29': { ...done, seconds: 9 }, '2026-12-30': done })).toEqual({ '2026-12-29': done, '2026-12-30': done });
  expect(readDaily(storage)).toEqual({ '2026-12-29': done, '2026-12-30': done });
  values.set(DAILY_KEY, '{"2026-12-29":{"results":["perfect"]}}');
  expect(readDaily(storage)).toEqual({});
});
