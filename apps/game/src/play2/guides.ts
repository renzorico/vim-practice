import { currentQuest } from './currentQuest.js';
import type { Position } from '@escape/engine';
import type { StoryContent, StoryState } from '@escape/story';
import type { WorldState } from '@escape/world';
import { caveGuide } from './caveGuides.js';
import { stageGuide } from './stageGuides.js';

export interface Guide {
  /** One keycap each: a key to press, or a whole command (`dap`) where the player already knows its parts. */
  readonly keys: readonly string[];
  /** Press these here, in order; or just the tools for a puzzle whose steps the player works out. */
  readonly kind: 'do' | 'use';
  readonly standAt?: readonly Position[];
}

const cell = (line: number, col: number): Position => ({ line, col });
const guide = (keys: readonly string[], standAt?: readonly Position[]): Guide =>
  standAt ? { kind: 'do', keys, standAt } : { kind: 'do', keys };
const use = (...keys: readonly string[]): Guide => ({ kind: 'use', keys });
/** The single keys a keycap stands for. */
export const keysOf = (cap: string): readonly string[] => cap.startsWith('<') ? [cap] : [...cap];

/** Authored instructions only. Puzzle objectives without a named command have no guide. */
export const GUIDES: Readonly<Record<string, Readonly<Record<string, Guide>>>> = {
  'margin.warning': {
    'meet-elder': guide(['<CR>'], [cell(3, 4), cell(3, 6), cell(4, 5)]),
    'see-mira': guide(['<CR>'], [cell(10, 10), cell(10, 12), cell(11, 11)]),
  },
  'quarry.mason': { mason: guide(['<CR>']), door: guide(['<CR>']) },
  'port.jetty': { ream: guide(['<CR>']) },
  'port.warehouse': { ream: guide(['<CR>']) },
  'port.customs': { tare: guide(['<CR>']) },
  'library.stacks': { quire: guide(['<CR>']) },
  'library.reading': { folio: guide(['<CR>']) },
  'library.contract': { contract: use('ci"', 'ci(', 'da"', 'dap', 'cit') },
  'caves.study': { index: use('<C-v>', 'V', 'v') },
  'last.page': { write: guide([':w', '<CR>']) },
};

export function guideFor(questId: string, stepId: string): Guide | null {
  return GUIDES[questId]?.[stepId] ?? null;
}

/** Match the HUD's main quest. Derived; never stored on a session. */
export function activeGuide(content: StoryContent, story: StoryState, world: WorldState): Guide | null {
  const current = currentQuest(content, story);
  if (!current) return null;
  const staged = stageGuide(current.quest.id, current.step.id, world);
  const live = staged === undefined ? caveGuide(current.quest.id, current.step.id, world) : staged;
  return live === undefined ? guideFor(current.quest.id, current.step.id) : live;
}
