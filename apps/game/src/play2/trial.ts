import type { StoryState } from '@escape/story';
import { createStoryEngine } from '@escape/story';
import { content } from './content.js';
import { PROGRESS_KEY, type ProgressStorage } from './progress.js';

/** In development, `?try=<stage>` opens a stage from its start, in a save of its own that lasts until the page closes. */
export function trialStorage(search: string, story: (stage: string) => StoryState | null): ProgressStorage | null {
  const stage = new URLSearchParams(search).get('try');
  const start = stage === null ? null : story(stage);
  if (stage === null || start === null) return null;
  const values = new Map([[PROGRESS_KEY, JSON.stringify({ stage, story: start, entries: { [stage]: start } })]]);
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); }, removeItem: key => { values.delete(key); } };
}

/** The story as somebody has it who has just reached the last stage. */
export function stageStart(stage: string): StoryState | null {
  if (stage !== 'last-page') return null;
  const story = createStoryEngine().init(content);
  return { ...story, quests: { 'last.page': { step: 0, done: false } }, unlockedStages: [stage], firedReactions: ['last.start'] };
}
