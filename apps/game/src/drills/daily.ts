import { z } from 'zod';
import { DRILL_SKILLS, dayNumber, type RepResult, type SkillId } from '@escape/curriculum';
import { content } from '../play2/content.js';
import type { ProgressStorage } from '../play2/progress.js';

export const DAILY_KEY = 'unsaved.daily.v1';

export interface DailyResult {
  /** The world the page was made for. */
  readonly world: string;
  readonly results: readonly RepResult[];
  readonly seconds: number;
}
/** The first try of each day, by calendar date. */
export type DailyRecord = Readonly<Record<string, DailyResult>>;

export interface DailyPage { readonly world: string; readonly name: string; readonly skills: readonly SkillId[] }

export const recordSchema = z.record(z.object({
  world: z.string(),
  results: z.array(z.enum(['clean', 'done', 'missed'])),
  seconds: z.number().int().nonnegative(),
}).strict());

/** Missing, blocked or corrupt storage means no pages done yet, never a crash. */
export function readDaily(storage: () => ProgressStorage): DailyRecord {
  try {
    const parsed = recordSchema.safeParse(JSON.parse(storage().getItem(DAILY_KEY) ?? '{}'));
    return parsed.success ? parsed.data : {};
  } catch { return {}; }
}

/** Adds to what is stored and gives back all of it. A day that another tab wrote first stays as it was: the first try counts. */
export function saveDaily(storage: () => ProgressStorage, record: DailyRecord): DailyRecord {
  const all = { ...record, ...readDaily(storage) };
  try { storage().setItem(DAILY_KEY, JSON.stringify(all)); }
  catch { /* Storage is optional: a full or blocked store only means the day is not remembered. */ }
  return all;
}

/** The page of the last world that is cleared whole, so that friends who stand in the same place get the same one. */
export function dailyPage(clearedStages: readonly string[]): DailyPage | null {
  const worlds = content.worlds.slice().sort((left, right) => left.order - right.order);
  const skills: SkillId[] = [];
  let page: DailyPage | null = null;
  for (const world of worlds) {
    const taught = DRILL_SKILLS.filter(skill => world.stages.includes(skill.stage));
    if (taught.length === 0) continue;
    if (!taught.every(skill => clearedStages.includes(skill.stage))) break;
    skills.push(...taught.map(skill => skill.id));
    page = { world: world.id, name: world.name, skills: skills.slice() };
  }
  return page;
}

/** The page as it was for somebody who stood at this world: a day that is done keeps its page when the player goes on. */
export function pageOfWorld(world: string): DailyPage | null {
  const last = content.worlds.find(item => item.id === world);
  return last ? dailyPage(content.worlds.filter(item => item.order <= last.order).flatMap(item => item.stages)) : null;
}

/** The player's own calendar day: a page changes at their midnight. */
export function localDate(time: Date): string {
  const two = (value: number): string => String(value).padStart(2, '0');
  return `${time.getFullYear()}-${two(time.getMonth() + 1)}-${two(time.getDate())}`;
}

/** Days in a row with a page done, up to today. A page not done yet today does not break the row. */
export function daysInARow(record: DailyRecord, today: string): number {
  const done = new Set(Object.keys(record).flatMap(date => { try { return [dayNumber(date)]; } catch { return []; } }));
  const now = dayNumber(today);
  let day = done.has(now) ? now : now - 1;
  let count = 0;
  while (done.has(day)) { count += 1; day -= 1; }
  return count;
}

export function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

const MARK: Readonly<Record<RepResult, string>> = { clean: '\u25A0', done: '\u25E7', missed: '\u25A1' };

/** What a player can paste to a friend: how it went, and never what the exercises were. */
export function shareText(date: string, name: string, result: DailyResult, row: number, link: string): string {
  const clean = result.results.filter(mark => mark === 'clean').length;
  return [
    `UNSAVED, the Vim page of ${date} (${name})`,
    `${result.results.map(mark => MARK[mark]).join(' ')}  ${clean} of ${result.results.length} the shortest way, in ${clock(result.seconds)}`,
    ...(row > 1 ? [`${row} days in a row`] : []),
    link,
  ].join('\n');
}
