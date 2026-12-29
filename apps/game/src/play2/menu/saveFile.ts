import { z } from 'zod';
import { DAILY_KEY, recordSchema } from '../../drills/daily.js';
import { DRILLS_KEY, drillsSchema } from '../../drills/store.js';
import { PRACTISED_KEY } from '../draft/practised.js';
import { KEYS_SEEN_KEY } from '../notebook/seen.js';
import { PROGRESS_KEY, parseProgress, type Progress, type ProgressStorage } from '../progress.js';

/** Everything that is the player's game. How this computer sounds and looks stays with the computer. */
const GAME_KEYS = [PROGRESS_KEY, DRILLS_KEY, DAILY_KEY, KEYS_SEEN_KEY, PRACTISED_KEY] as const;
/** What each part must be; the story has a reader of its own. A part that cannot be read would be lost without a word. */
const PART_SCHEMAS: Readonly<Partial<Record<typeof GAME_KEYS[number], z.ZodTypeAny>>> = {
  [DRILLS_KEY]: drillsSchema, [DAILY_KEY]: recordSchema, [KEYS_SEEN_KEY]: z.array(z.string()), [PRACTISED_KEY]: z.array(z.string()),
};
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

function readablePart(key: typeof GAME_KEYS[number], value: string | undefined): boolean {
  const schema = PART_SCHEMAS[key];
  if (value === undefined || !schema) return true;
  try { return schema.safeParse(JSON.parse(value)).success; } catch { return false; }
}

/** A file that can be loaded, or null. Only the game's own keys are taken from it. */
export function readSaveFile(text: string, stageIds: readonly string[]): SaveFile | null {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  const parsed = fileSchema.safeParse(raw);
  const story = parsed.success ? parsed.data.data[PROGRESS_KEY] : undefined;
  if (!parsed.success || story === undefined) return null;
  const progress = parseProgress(story, stageIds);
  if (progress === null || !GAME_KEYS.every(key => readablePart(key, parsed.data.data[key]))) return null;
  return { progress, data: Object.fromEntries(GAME_KEYS.flatMap(key => {
    const value = parsed.data.data[key];
    return value === undefined ? [] : [[key, value] as const];
  })) };
}

/** Puts a file's game in place of the one here: all of it, or none of it when the browser refuses a part. */
export function loadSaveFile(storage: () => ProgressStorage, file: SaveFile): boolean {
  // Everything goes out before anything comes in: in a store that is nearly full, what comes back first may need that room.
  const put = (values: ReadonlyMap<string, string | null>): void => {
    values.forEach((_, key) => storage().removeItem(key));
    values.forEach((value, key) => { if (value !== null) storage().setItem(key, value); });
  };
  let before: ReadonlyMap<string, string | null>;
  try { before = new Map(GAME_KEYS.map(key => [key, storage().getItem(key)])); } catch { return false; }
  try { put(new Map(GAME_KEYS.map(key => [key, file.data[key] ?? null]))); return true; }
  catch {
    try { put(before); } catch { /* The browser refuses even what it held: nothing more can be done here. */ }
    return false;
  }
}
