import { z } from 'zod';
import { DAILY_KEY } from '../../drills/daily.js';
import { DRILLS_KEY } from '../../drills/store.js';
import { PRACTISED_KEY } from '../draft/practised.js';
import { KEYS_SEEN_KEY } from '../notebook/seen.js';
import { PROGRESS_KEY, parseProgress, type Progress, type ProgressStorage } from '../progress.js';

/** Everything that is the player's game. How this computer sounds and looks stays with the computer. */
const GAME_KEYS = [PROGRESS_KEY, DRILLS_KEY, DAILY_KEY, KEYS_SEEN_KEY, PRACTISED_KEY] as const;
export const MAX_SAVE_BYTES = 2_000_000;

const fileSchema = z.object({ game: z.literal('unsaved'), version: z.literal(1), data: z.record(z.string()) });

export interface SaveFile { readonly progress: Progress; readonly data: Readonly<Record<string, string>> }

/** The whole game as text, or null when there is none or this browser will not show it. */
export function writeSaveFile(storage: () => ProgressStorage): string | null {
  try {
    const data = Object.fromEntries(GAME_KEYS.flatMap(key => {
      const value = storage().getItem(key);
      return value === null ? [] : [[key, value] as const];
    }));
    return PROGRESS_KEY in data ? JSON.stringify({ game: 'unsaved', version: 1, data }, null, 1) : null;
  } catch { return null; }
}

/** A file that can be loaded, or null. Only the game's own keys are taken from it. */
export function readSaveFile(text: string, stageIds: readonly string[]): SaveFile | null {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  const parsed = fileSchema.safeParse(raw);
  const story = parsed.success ? parsed.data.data[PROGRESS_KEY] : undefined;
  if (!parsed.success || story === undefined) return null;
  const progress = parseProgress(story, stageIds);
  if (progress === null) return null;
  return { progress, data: Object.fromEntries(GAME_KEYS.flatMap(key => {
    const value = parsed.data.data[key];
    return value === undefined ? [] : [[key, value] as const];
  })) };
}

/** Puts a file's game in place of the one here: all of it, or none of it when the browser refuses a part. */
export function loadSaveFile(storage: () => ProgressStorage, file: SaveFile): boolean {
  const put = (values: ReadonlyMap<string, string | null>): void => values.forEach((value, key) => {
    if (value === null) storage().removeItem(key); else storage().setItem(key, value);
  });
  let before: ReadonlyMap<string, string | null>;
  try { before = new Map(GAME_KEYS.map(key => [key, storage().getItem(key)])); } catch { return false; }
  try { put(new Map(GAME_KEYS.map(key => [key, file.data[key] ?? null]))); return true; }
  catch {
    try { put(before); } catch { /* The browser refuses even what it held: nothing more can be done here. */ }
    return false;
  }
}
