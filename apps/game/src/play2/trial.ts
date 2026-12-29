import type { StoryState } from '@escape/story';
import { createEngine } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim } from '@escape/world';
import { content, stages } from './content.js';
import { PROGRESS_KEY, type ProgressStorage } from './progress.js';
import { createSession, type Session } from './session.js';

const MAX_LINES = 200;

/** In development, `?try=<stage>` opens a stage from its start, in a save of its own that lasts until the page closes. */
export function trialStorage(search: string, story: (stage: string) => StoryState | null): ProgressStorage | null {
  const stage = new URLSearchParams(search).get('try');
  const start = stage === null ? null : story(stage);
  if (stage === null || start === null) return null;
  const values = new Map([[PROGRESS_KEY, JSON.stringify({ stage, story: start, entries: { [stage]: start } })]]);
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); }, removeItem: key => { values.delete(key); } };
}

/** The story as somebody has it who has just reached a stage: every one before it is played, with its stored route. */
export function stageStart(stage: string): StoryState | null {
  const index = stages.findIndex(entry => entry.stage.id === stage);
  const first = stages[0];
  if (index < 0 || !first) return null;
  const game = createSession({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(), content, stages, ...first });
  /** What is said and shown between two keys, up to the clear card. */
  const settle = (from: Session): Session => {
    let next = from;
    for (let line = 0; next.queue.length > 0 && !next.clearCard && line < MAX_LINES; line += 1) next = game.reduce(next, '<CR>');
    return next;
  };
  let session = game.init(true);
  for (const entry of stages.slice(0, index)) {
    session = settle(session);
    const route = entry.stage.type === 'text' ? entry.stage.scripts[0]?.solution ?? [] : entry.stage.solution;
    for (const key of route) {
      session = settle(game.reduce(session, key));
      if (session.clearCard) break;
    }
    if (!session.clearCard) return null;
    session = game.reduce(session, '<CR>');
  }
  // It has not been opened yet: the stage begins with what is said there.
  const story = session.stageEntry.story;
  return { ...story, flags: { ...story.flags, [`${stage}.intro-seen`]: false } };
}
