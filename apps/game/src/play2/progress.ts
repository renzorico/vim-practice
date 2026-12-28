import { z } from 'zod';
import { stages } from './content.js';
import { isScoredStage } from './stageScoring.js';
import type { StoryState } from '@escape/story';
import type { Stage } from '@escape/world';

export const PROGRESS_KEY = 'unsaved.progress.v1';
export interface BestResult { readonly turns: number; readonly stars: 1 | 2 | 3 }
export type StageBests = Readonly<Record<string, BestResult>>;
export type StageEntries = Readonly<Record<string, StoryState>>;
export interface Progress { readonly entries?: StageEntries; readonly best?: StageBests; readonly stage: string; readonly story: StoryState; readonly previous?: Progress }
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
const bestSchema = z.record(z.object({ turns: z.number().int().nonnegative(), stars: z.union([z.literal(1), z.literal(2), z.literal(3)]) }).strict());
const entrySchema = z.object({ stage: z.string(), story: storySchema, best: bestSchema.optional() }).strict();
const progressSchema = entrySchema.extend({ previous: entrySchema.optional(), entries: z.record(storySchema).optional() }).strict();

// Resolve storage inside the guard: even reading window.localStorage can throw.
export function readProgress(storage: () => ProgressStorage, stageIds: readonly string[]): Progress | null {
  try {
    const value = storage().getItem(PROGRESS_KEY);
    if (value === null) return null;
    const parsed = progressSchema.safeParse(JSON.parse(value));
    if (!parsed.success || !stageIds.includes(parsed.data.stage)
      || (parsed.data.previous && !stageIds.includes(parsed.data.previous.stage))) return null;
    return withLampLog(withLateStages({ stage: parsed.data.stage, story: parsed.data.story,
      ...(parsed.data.best ? { best: parsed.data.best } : {}),
      ...(parsed.data.entries ? { entries: Object.fromEntries(Object.entries(parsed.data.entries).filter(([id]) => stageIds.includes(id))) } : {}),
      ...(parsed.data.previous ? { previous: { stage: parsed.data.previous.stage, story: parsed.data.previous.story,
        ...(parsed.data.previous.best ? { best: parsed.data.previous.best } : {}) } } : {}) }, stageIds), stageIds);
  } catch { return null; } // Storage is optional; blocked or corrupt saves mean a fresh game.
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
/** The stage right before the Last Page. */
const LAST_LESSON = 'roll';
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
export function saveProgress(storage: () => ProgressStorage, progress: Progress): boolean {
  try { storage().setItem(PROGRESS_KEY, JSON.stringify(progress)); return true; }
  catch { return false; }
}
export function clearProgress(storage: () => ProgressStorage): boolean {
  try { storage().removeItem(PROGRESS_KEY); return true; }
  catch { return false; }
}

/** Endings update storage only after their final cutscene beat is dismissed. */
export function endingProgress(progress: Progress, story: StoryState): Progress {
  if (story.ending === 'recover') return { ...progress, story };
  if (story.ending === 'delete') return { ...(progress.previous ?? { stage: LAST_LESSON, story: withoutFinale({
    ...progress.story, ending: null,
    flags: { ...progress.story.flags, [`${LAST_LESSON}.intro-seen`]: false },
  }, LAST_LESSON) }), ...(progress.best ? { best: progress.best } : {}),
    ...(progress.entries ? { entries: progress.entries } : {}) };
  return progress;
}

/** A delete with no stored save from before it must not carry the finale's flags, quest or reactions back. `replayed` is the stage to stand in. */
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
  if (saved?.stage === entry.stage && saved.story === entry.story && saved.best === entry.best) return storeStageEntry(saved, entry.stage, entry.story);
  // An entry saved from a clear card waits with its introduction unseen; once shown, the entry says so.
  const seen = `${entry.stage}.intro-seen`;
  const entries = saved?.entries?.[entry.stage]?.flags[seen] === false && entry.story.flags[seen]
    ? { ...saved.entries, [entry.stage]: entry.story } : saved?.entries;
  return storeStageEntry({ ...entry, ...(entries ? { entries } : {}) }, entry.stage, entry.story);
}
