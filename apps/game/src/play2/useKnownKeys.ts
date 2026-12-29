import { useState } from 'react';
import { stages } from './content.js';
import type { Guide } from './guides.js';
import { introducedAt } from './introducedAt.js';
import type { Session } from './session.js';

/** After the note has been followed this often, it stops naming the keys: remembering them is what makes them stick. */
export const KNOWN_AFTER = 2;
/** From here on the note names only what the stage itself teaches, and only until it was used once. Which key fits is the puzzle. */
const LATE_WORLDS: ReadonlySet<string> = new Set(['copper-port', 'library', 'echo-caves']);
/** Not a puzzle: how to talk to somebody, and the way back from a slip. These are always named. */
const ALWAYS_NAMED = /^(<CR>|\d*u|:e!<CR>)$/;

export interface KeysTracked {
  readonly events: Session['lastEvents'];
  /** What the note says now: the keys, and where to stand. */
  readonly told: string;
  readonly keys: string;
  readonly followed: Readonly<Record<string, number>>;
  /** Every piece of a command that did its work, whether the note named it or not. */
  readonly used: ReadonlySet<string>;
}
const toldBy = (guide: Guide | null): string => guide ? `${guide.keys.join('')} ${JSON.stringify(guide.standAt ?? [])}` : '';
export const startTracking = (events: Session['lastEvents'], guide: Guide | null): KeysTracked =>
  ({ events, told: toldBy(guide), keys: guide?.keys.join('') ?? '', followed: {}, used: new Set() });

const TEXT_OBJECT = /^([dcy])\d*([ia])(.)$/;
const PIECES = /"0|"[a-z]|[m`'][a-z]|[fFtT].|[/?].*<CR>|<[^>]+>|gg|./g;
/**
 * What there is to know in a command, without its counts and names: `2daw` is `d`, `a` and `w`; `"a8p` is `"` and `p`.
 * So whoever knows `daw` and `di(` has all of `da(`.
 */
export function piecesOf(keys: string): readonly string[] {
  const object = TEXT_OBJECT.exec(keys.replace(/^\d+/, ''));
  if (object) return [object[1] ?? '', `object ${object[2]}`, `object ${object[3]}`];
  return (keys.match(PIECES) ?? []).filter(piece => !/^\d$/.test(piece) || keys === '0').map(piece => /^["m`'fFtT/?]./.test(piece) && piece !== '"0' ? piece.charAt(0) : piece);
}
/** The stage that teaches a piece. The caps list whole objects (`aw`), so their halves are named here. */
const OBJECT_TAUGHT: Readonly<Record<string, string>> = {
  'object a': 'stacks', 'object i': 'stacks', 'object w': 'stacks', 'object (': 'reading', 'object p': 'archive',
  'object [': 'notary', 'object {': 'notary', 'object t': 'notary', '"0': 'customs',
};
const orderOf = (stageId: string | undefined): number => stages.findIndex(entry => entry.stage.id === stageId);

/** Whether every piece of these keys was taught in an earlier stage, or used here already. */
export function isOldNews(keys: string, stageId: string, used: ReadonlySet<string>): boolean {
  if (keys === '' || ALWAYS_NAMED.test(keys)) return false;
  const here = orderOf(stageId);
  return piecesOf(keys).every(piece => {
    const taught = orderOf(OBJECT_TAUGHT[piece] ?? introducedAt[piece]);
    return used.has(piece) || taught >= 0 && taught < here;
  });
}

/** A note was followed when its own keys were typed, they did their work, and it now says something else. */
export function trackKeys(tracked: KeysTracked, events: Session['lastEvents'], guide: Guide | null): KeysTracked {
  if (events === tracked.events) return tracked;
  const told = toldBy(guide);
  const worked = !events.some(event => event.type === 'bump' || event.type === 'player-hit');
  const typed = worked ? events.flatMap(event => event.type === 'command' ? [event.command.keys.join('')] : []) : [];
  const moved = tracked.keys !== '' && told !== tracked.told && typed.includes(tracked.keys);
  const fresh = typed.flatMap(piecesOf).filter(piece => !tracked.used.has(piece));
  return { events, told, keys: guide?.keys.join('') ?? '',
    followed: moved ? { ...tracked.followed, [tracked.keys]: (tracked.followed[tracked.keys] ?? 0) + 1 } : tracked.followed,
    used: fresh.length > 0 ? new Set([...tracked.used, ...fresh]) : tracked.used };
}

export interface KnownKeys {
  /** The player has these keys: ask for them instead of naming them. */
  readonly known: boolean;
  /** A late world: with known keys, the choice of key and place is the player's too, so nothing marks the tile. */
  readonly late: boolean;
}
export function useKnownKeys(session: Session, guide: Guide | null, world: string): KnownKeys {
  const [tracked, setTracked] = useState<KeysTracked>(() => startTracking(session.lastEvents, guide));
  const next = trackKeys(tracked, session.lastEvents, guide);
  if (next !== tracked) setTracked(next);
  const keys = guide?.keys.join('') ?? '';
  const late = LATE_WORLDS.has(world);
  return { late, known: late ? isOldNews(keys, session.world.stage, next.used)
    : keys !== '' && keys !== '<CR>' && (next.followed[keys] ?? 0) >= KNOWN_AFTER };
}
