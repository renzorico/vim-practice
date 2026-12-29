import { z } from 'zod';
import { stages } from './content.js';
import { isScoredStage } from './stageScoring.js';
import type { StoryState } from '@escape/story';
import type { Stage } from '@escape/world';

export const PROGRESS_KEY = 'unsaved.progress.v1';
/** A save that could not be read is kept here, so that a new game does not write over the only copy. */
export const DAMAGED_KEY = 'unsaved.progress.damaged';
export interface BestResult { readonly turns: number; readonly stars: 1 | 2 | 3 }
export type StageBests = Readonly<Record<string, BestResult>>;
export type StageEntries = Readonly<Record<string, StoryState>>;
export interface Progress { readonly entries?: StageEntries; readonly best?: StageBests; readonly stage: string; readonly story: StoryState }
export interface ProgressStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
const storySchema = z.object({
  flags: z.record(z.boolean()), learnedSkills: z.array(z.string()),
  quests: z.record(z.object({ step: z.number().int().nonnegative(), done: z.boolean() }).strict()),
  unlockedStages: z.array(z.string()), clearedStages: z.array(z.string()), firedReactions: z.array(z.string()),
  statues: z.array(z.enum(['O', 'E', 'R', 'D', 'Q', 'A'])),
  ending: z.enum(['recover', 'delete', 'quit']).nullable(),
}).strict();
const bestSchema = z.object({ turns: z.number().int().nonnegative(), stars: z.union([z.literal(1), z.literal(2), z.literal(3)]) }).strict();
// Only where the story stands is needed to go on; the rest is read piece by piece, and older saves may hold more.
const progressSchema = z.object({ stage: z.string(), story: storySchema, best: z.unknown(), entries: z.unknown() });

/** The pieces of a record that can still be read. */
function readable<Value>(record: unknown, schema: z.ZodType<Value>, keep: (id: string) => boolean = () => true): Record<string, Value> | undefined {
  if (typeof record !== 'object' || record === null) return undefined;
  return Object.fromEntries(Object.entries(record).flatMap(([id, value]) => {
    const parsed = schema.safeParse(value);
    return parsed.success && keep(id) ? [[id, parsed.data] as const] : [];
  }));
}

// Resolve storage inside the guard: even reading window.localStorage can throw.
export function readProgress(storage: () => ProgressStorage, stageIds: readonly string[]): Progress | null {
  let value: string | null;
  try { value = storage().getItem(PROGRESS_KEY); }
  catch { return null; } // Storage is optional: a blocked one means a fresh game.
  if (value === null) return null;
  const progress = parseProgress(value, stageIds);
  if (progress === null) {
    try { storage().setItem(DAMAGED_KEY, value); } catch { /* Nowhere to keep it. */ }
  }
  return progress;
}
/** A save as text, or null when it does not say where the story stands. */
export function parseProgress(value: string, stageIds: readonly string[]): Progress | null {
  let raw: unknown;
  try { raw = JSON.parse(value); } catch { return null; }
  const parsed = progressSchema.safeParse(raw);
  if (!parsed.success || !stageIds.includes(parsed.data.stage)) return null;
  const { stage, story } = parsed.data;
  const best = readable(parsed.data.best, bestSchema);
  const entries = readable(parsed.data.entries, storySchema, id => stageIds.includes(id));
  return withLastPageStart(withLampLog(withLateStages({ stage, story, ...(best ? { best } : {}), ...(entries ? { entries } : {}) }, stageIds), stageIds));
}
/** Saves that had left World 1 before the Lamp Log existed: it opens there, and Continue stays where it was. */
function withLampLog(progress: Progress, stageIds: readonly string[]): Progress {
  const arrival = progress.entries?.['quarry-road'];
  if (!arrival || progress.entries?.log || arrival.clearedStages.includes('log') || !stageIds.includes('log')) return progress;
  const { 'quarry.road': _road, ...quests } = arrival.quests;
  const { 'quarry-road.intro-seen': _seen, ...flags } = arrival.flags;
  return storeStageEntry(progress, 'log', {
    ...arrival,
    flags: { ...flags, 'log.intro-seen': false },
    quests: { ...quests, 'lowlands.log': { step: 0, done: false } },
    unlockedStages: [...arrival.unlockedStages.filter(stage => stage !== 'quarry-road'), 'log'],
    firedReactions: [...arrival.firedReactions.filter(reaction => reaction !== 'quarry.start'), 'log.start'],
  });
}
/** Stages added before the Last Page after players had already reached it, each with the stage it follows. */
const LATE_STAGES = [{ id: 'program', after: 'study' }, { id: 'roll', after: 'program' }] as const;
/** Saves that reached the Last Page before one of these stages existed: it opens, as if just arrived at. */
function withLateStages(progress: Progress, stageIds: readonly string[]): Progress {
  const arrival = progress.entries?.['last-page'];
  const missing = LATE_STAGES.find(({ id, after }) => !progress.entries?.[id] && arrival?.clearedStages.includes(after));
  if (!arrival || !missing || !stageIds.includes(missing.id)) return progress;
  const { id } = missing;
  const story = withoutFinale(arrival, id);
  return storeStageEntry(progress, id, {
    ...story, ending: null,
    flags: { ...story.flags, [`${id}.intro-seen`]: false },
    quests: { ...story.quests, [`caves.${id}`]: { step: 0, done: false } },
    unlockedStages: [...story.unlockedStages.filter(stage => stage !== 'last-page'), id],
    firedReactions: [...story.firedReactions, `${id}.start`],
  });
}
/** Finishing the game used to overwrite the start of the Last Page with the finished story; played again, nothing on it would happen. */
function withLastPageStart(progress: Progress): Progress {
  const start = progress.entries?.['last-page'];
  if (!start || (start.ending === null && !start.clearedStages.includes('last-page'))) return progress;
  const story = withoutFinale(start, 'last-page');
  return { ...progress, entries: { ...progress.entries, 'last-page': {
    ...story, ending: null,
    flags: { ...story.flags, 'last-page.intro-seen': false },
    quests: { ...story.quests, 'last.page': { step: 0, done: false } },
    firedReactions: [...story.firedReactions, 'last.start'],
  } } };
}
export function saveProgress(storage: () => ProgressStorage, progress: Progress): boolean {
  try { storage().setItem(PROGRESS_KEY, JSON.stringify(progress)); return true; }
  catch { return false; }
}
export function clearProgress(storage: () => ProgressStorage): boolean {
  try { storage().removeItem(PROGRESS_KEY); return true; }
  catch { return false; }
}

/** The ending updates storage only after its final beat is dismissed. */
export function endingProgress(progress: Progress, story: StoryState): Progress {
  return story.ending === 'recover' ? { ...progress, story } : progress;
}

/** The story as it was before the finale, for a stage added before it. `replayed` is the stage to stand in. */
function withoutFinale(story: StoryState, replayed: string): StoryState {
  const finale = (id: string): boolean => id.startsWith('last.') || id.startsWith('last-page');
  return {
    ...story,
    flags: Object.fromEntries(Object.entries(story.flags).filter(([flag]) => !finale(flag))),
    quests: Object.fromEntries(Object.entries(story.quests).filter(([quest]) => !finale(quest))),
    firedReactions: story.firedReactions.filter(reaction => !finale(reaction)),
    clearedStages: story.clearedStages.filter(stage => stage !== replayed && stage !== 'last-page'),
  };
}

/** Two stars up to this many times par, rounded up (Renzo, 2026-12-04: 1.5 let a 20-turn Customs earn two). */
export const TWO_STAR_PAR_MULTIPLIER = 1.25;
/** The most turns (or keys) that still earn two stars. */
export function twoStarLimit(par: number): number { return Math.ceil(par * TWO_STAR_PAR_MULTIPLIER); }
/** Stars from turns against par, then one off for each heart lost (never below one). Text stages lose none. */
export function starsFor(turns: number, par: number, heartsLost = 0): 1 | 2 | 3 {
  const byTurns = turns <= par ? 3 : turns <= twoStarLimit(par) ? 2 : 1;
  return Math.max(1, byTurns - Math.max(0, heartsLost)) as 1 | 2 | 3;
}
/** Hearts a field or castle clear has lost; a text stage has none to lose. */
export function heartsLost(stage: Stage, hearts: number): number {
  return stage.type === 'text' ? 0 : Math.max(0, stage.hearts - hearts);
}
/** The best run has the most stars; between equal stars, the fewest turns. */
export function recordBest(best: StageBests = {}, stage: string, turns: number, par: number, lost = 0): StageBests {
  const definition = stages.find(entry => entry.stage.id === stage)?.stage;
  if (definition && !isScoredStage(definition)) return best;
  const stars = starsFor(turns, par, lost);
  const previous = best[stage];
  if (previous && (previous.stars > stars || (previous.stars === stars && previous.turns <= turns))) return best;
  return { ...best, [stage]: { turns, stars } };
}

/** Canonical starts belong to the save, never the solver's Session graph. */
export function storeStageEntry(progress: Progress, stageId: string, story: StoryState): Progress {
  if (progress.entries?.[stageId]) return progress;
  return { ...progress, entries: { ...progress.entries, [stageId]: story } };
}

/** Saves a clear: the next stage opens at once, and Continue moves to it unless this was a replay. */
export function clearProgressTo(saved: Progress | null, entry: Progress, next: Progress, replay: boolean): Progress {
  if (replay) {
    const progress = updateProgress(saved, entry, true);
    // The stage Continue points at is open already; its own story is the canonical one.
    return progress.stage === next.stage ? progress : storeStageEntry(progress, next.stage, next.story);
  }
  if (saved?.stage === next.stage && saved.best === next.best) return saved;
  return updateProgress(updateProgress(saved, entry, false), next, false);
}

/** Replays can improve records without moving Continue away from the story. */
export function updateProgress(saved: Progress | null, entry: Progress, replay: boolean): Progress {
  if (replay && saved) {
    return !entry.best || saved.best === entry.best ? saved : { ...saved, best: entry.best };
  }
  // An entry saved from a clear card waits with its introduction unseen; once shown, the entry says so. A finished story is never a start.
  const seen = `${entry.stage}.intro-seen`;
  const entries = saved?.entries?.[entry.stage]?.flags[seen] === false && entry.story.flags[seen] && entry.story.ending === null
    ? { ...saved.entries, [entry.stage]: entry.story } : saved?.entries;
  if (saved && saved.stage === entry.stage && saved.story === entry.story && saved.best === entry.best && saved.entries === entries) return storeStageEntry(saved, entry.stage, entry.story);
  return storeStageEntry({ ...entry, ...(entries ? { entries } : {}) }, entry.stage, entry.story);
}
