import type { StoryContent } from '@escape/story';
import type { WorldEvent } from '@escape/world';
import { currentQuest } from '../play2/currentQuest.js';
import { heartsLost, starsFor } from '../play2/progress.js';
import type { Session, SessionStage } from '../play2/session.js';
import { isScoredStage, stagePar } from '../play2/stageScoring.js';
import type { Facts } from './track.js';

/** A longer silence is a break, not play. */
const MAX_PAUSE_MS = 60_000;

/** One stay in a stage, from its first screen until it is cleared or left. */
interface Stay {
  readonly stage: string; readonly replay: boolean; readonly playedMs: number; readonly lastAt: number;
  readonly refused: number; readonly deaths: number; readonly restarts: number; readonly hints: number;
  readonly step: string | null; readonly cleared: boolean;
}
export interface PlayLog { readonly stay: Stay | null; readonly session: Session | null; readonly hintRequests: number }
export interface Now { readonly session: Session; readonly started: boolean; readonly replay: boolean; readonly hintRequests: number; readonly at: number }
export interface PlayEvent { readonly name: string; readonly facts: Facts }
const played = (stay: Stay, at: number): number => stay.playedMs + Math.max(0, Math.min(MAX_PAUSE_MS, at - stay.lastAt));
/** `r`, "Restart stage" or `:e!`. On a written page `:e!` says nothing about itself, but its count of keys starts over. */
function begunAgain(before: Session | null, now: Session, restored: boolean): boolean {
  if (!before) return false;
  const emptied = now.world.script?.keys === 0 && (before.world.script?.keys ?? 0) > 0;
  return now.keys < before.keys || emptied || (restored && before.world.status === 'playing');
}
export const EMPTY_LOG: PlayLog = { stay: null, session: null, hintRequests: 0 };

/** Turns what the game does into the few events worth counting. The keys themselves are never among them. */
export function createPlayLog(stages: readonly SessionStage[], content: StoryContent) {
  function where(stage: string): Facts {
    const index = stages.findIndex(item => item.stage.id === stage);
    return { stage, world: stages[index]?.stage.world ?? null, number: index + 1 };
  }
  const totals = (stay: Stay): Facts => ({ ...where(stay.stage), replay: stay.replay, step: stay.step, seconds: Math.round(stay.playedMs / 1000),
    refused: stay.refused, deaths: stay.deaths, restarts: stay.restarts, hints: stay.hints });
  const left = (stay: Stay, how: 'menu' | 'page closed', at: number): PlayEvent => ({ name: 'stage_left', facts: { ...totals({ ...stay, playedMs: played(stay, at) }), how } });

  function clearedFacts(session: Session): Facts {
    const stage = stages.find(item => item.stage.id === session.world.stage)?.stage;
    if (!stage || !isScoredStage(stage)) return {};
    const score = stage.type === 'text' ? session.clearedKeys ?? 0 : session.world.turn;
    const lost = heartsLost(stage, session.world.hearts);
    return { score, best: stagePar(stage), hearts_lost: lost, stars: starsFor(score, stagePar(stage), lost) };
  }
  function stepOf(session: Session): string | null {
    const current = currentQuest(content, session.story);
    return current ? `${current.quest.id}/${current.step.id}` : null;
  }

  function follow(log: PlayLog, now: Now): { readonly log: PlayLog; readonly events: readonly PlayEvent[] } {
    const { session, started, at } = now;
    if (!started) {
      const events = log.stay && !log.stay.cleared ? [left(log.stay, 'menu', at)] : [];
      return { log: { ...EMPTY_LOG, hintRequests: now.hintRequests }, events };
    }
    const events: PlayEvent[] = [];
    const cleared = session.world.status === 'cleared';
    const before = log.session;
    let stay = log.stay;
    if (!stay || stay.stage !== session.world.stage || (stay.cleared && !cleared)) {
      stay = { stage: session.world.stage, replay: now.replay, playedMs: 0, lastAt: at, refused: 0, deaths: 0, restarts: 0, hints: 0, step: stepOf(session), cleared: false };
      events.push({ name: 'stage_started', facts: { ...where(stay.stage), replay: stay.replay, step: stay.step } });
    } else {
      // The same list of events stays on the session while the player reads: count it once.
      const fresh: readonly WorldEvent[] = before && before.lastEvents !== session.lastEvents ? session.lastEvents : [];
      const count = (type: WorldEvent['type']): number => fresh.filter(event => event.type === type).length;
      const again = begunAgain(before, session, count('checkpoint-restored') > 0);
      const step = stepOf(session);
      stay = { ...stay, step: step ?? stay.step, lastAt: at, playedMs: played(stay, at),
        refused: stay.refused + count('engine-error'), deaths: stay.deaths + count('player-died'),
        restarts: stay.restarts + (again ? 1 : 0), hints: stay.hints + Math.max(0, now.hintRequests - log.hintRequests) };
      if (step !== null && step !== log.stay?.step) events.push({ name: 'step_reached', facts: { ...where(stay.stage), step } });
    }
    if (cleared && !stay.cleared) {
      stay = { ...stay, cleared: true };
      events.push({ name: 'stage_cleared', facts: { ...totals(stay), ...clearedFacts(session) } });
      if (stages.at(-1)?.stage.id === stay.stage) events.push({ name: 'game_finished', facts: {} });
    }
    return { log: { stay, session, hintRequests: now.hintRequests }, events };
  }
  /** The page is closing: where the player was, unless the stage was already done. */
  const closing = (log: PlayLog, at: number): PlayEvent | null => log.stay && !log.stay.cleared ? left(log.stay, 'page closed', at) : null;
  return { follow, closing };
}
