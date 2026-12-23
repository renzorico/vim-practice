import { useEffect, useState } from 'react';
import type { Stage, WorldState } from '@escape/world';
import { markKeysSeen, readSeenKeys } from '../notebook/seen.js';
import type { Session } from '../session.js';
import { HEART_STAR_RULE } from '../scoreText.js';
import { isScoredStage } from '../stageScoring.js';

/** Kept with the notebook pages already seen, so a new game explains hearts again. */
const HEARTS_PAGE = 'hearts';
/** Moves the note stays for: long enough to read the first time, short after that. */
const FIRST_MOVES = 6;
const LATER_MOVES = 2;

interface Hit { readonly lost: number; readonly byBlot: boolean; readonly turn: number; readonly first: boolean }

/** What the hit was and, the first time, what hearts are for. */
export function heartLines(hit: Pick<Hit, 'lost' | 'byBlot' | 'first'>, world: Pick<WorldState, 'hearts'>, stage: Stage): readonly string[] {
  const loss = hit.lost === 1 ? 'a heart' : `${hit.lost} hearts`;
  const what = `${hit.byBlot ? 'A Blot hit you: you' : 'You'} lost ${loss}. ${world.hearts} left.`;
  if (!hit.first) return [what];
  return [what, 'With none left, you go back to where the game last saved.',
    ...(isScoredStage(stage) ? [`${HEART_STAR_RULE}.`] : [])];
}

/** The lines to show under the hearts, or null. `quiet` is true while somebody speaks or a card is open. */
export function useHeartNote(session: Session, stage: Stage, quiet: boolean): readonly string[] | null {
  const { world, lastEvents: events } = session;
  const [tracked, setTracked] = useState<{ stage: string; events: Session['lastEvents']; hearts: number; hit: Hit | null }>(
    () => ({ stage: world.stage, events, hearts: world.hearts, hit: null }));
  let hit = tracked.hit;
  if (tracked.events !== events || tracked.stage !== world.stage) {
    const lost = tracked.hearts - world.hearts;
    const blow = events.find(event => event.type === 'player-hit');
    if (tracked.stage !== world.stage || events.some(event => event.type === 'checkpoint-restored')) hit = null;
    else if (blow && lost > 0) hit = { lost, turn: world.turn, first: !readSeenKeys().has(HEARTS_PAGE),
      byBlot: blow.by !== 'tile' && blow.by !== 'effect' };
    // Adjust during render so the note never lags a frame behind the hearts.
    setTracked({ stage: world.stage, events, hearts: world.hearts, hit });
  }
  const visible = !quiet && hit !== null && world.turn - hit.turn < (hit.first ? FIRST_MOVES : LATER_MOVES);
  const explained = visible && hit?.first === true;
  useEffect(() => { if (explained) markKeysSeen([HEARTS_PAGE]); }, [explained]);
  return visible && hit ? heartLines(hit, world, stage) : null;
}
