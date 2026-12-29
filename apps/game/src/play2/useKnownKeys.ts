import { useState } from 'react';
import type { Guide } from './guides.js';
import type { Session } from './session.js';

/** After the note has been followed this often, it stops naming the keys: remembering them is what makes them stick. */
export const KNOWN_AFTER = 2;

export interface KeysTracked {
  readonly events: Session['lastEvents'];
  /** What the note says now: the keys, and where to stand. */
  readonly told: string;
  readonly keys: string;
  readonly followed: Readonly<Record<string, number>>;
}
const toldBy = (guide: Guide | null): string => guide ? `${guide.keys.join('')} ${JSON.stringify(guide.standAt ?? [])}` : '';

/** A note was followed when its own keys were typed, they did their work, and it now says something else. */
export function trackKeys(tracked: KeysTracked, events: Session['lastEvents'], guide: Guide | null): KeysTracked {
  if (events === tracked.events) return tracked;
  const told = toldBy(guide);
  const moved = tracked.keys !== '' && told !== tracked.told && events.some(event => event.type === 'command' && event.command.keys.join('') === tracked.keys)
    && !events.some(event => event.type === 'bump' || event.type === 'player-hit');
  return { events, told, keys: guide?.keys.join('') ?? '',
    followed: moved ? { ...tracked.followed, [tracked.keys]: (tracked.followed[tracked.keys] ?? 0) + 1 } : tracked.followed };
}

/** Whether the player has followed this note's keys often enough to be asked for them instead. Enter is always named: it is how people are talked to. */
export function useKnownKeys(session: Session, guide: Guide | null): boolean {
  const [tracked, setTracked] = useState<KeysTracked>(() => ({ events: session.lastEvents, told: toldBy(guide), keys: guide?.keys.join('') ?? '', followed: {} }));
  const next = trackKeys(tracked, session.lastEvents, guide);
  if (next !== tracked) setTracked(next);
  const keys = guide?.keys.join('') ?? '';
  return keys !== '' && keys !== '<CR>' && (next.followed[keys] ?? 0) >= KNOWN_AFTER;
}
