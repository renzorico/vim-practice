import { useEffect, useRef } from 'react';
import { content, stages } from '../play2/content.js';
import type { Session } from '../play2/session.js';
import { createPlayLog, EMPTY_LOG } from './playLog.js';
import { setPlace, track, trackLeaving } from './track.js';

const playLog = createPlayLog(stages, content);
const nothing = (): void => {};

/** Counts the stages as they are begun, cleared and left, and the screens as they open. */
export function usePlayLog({ session, started, replay, hintRequests, screen }: {
  readonly session: Session; readonly started: boolean; readonly replay: boolean; readonly hintRequests: number; readonly screen: string | null;
}): void {
  const log = useRef(EMPTY_LOG);
  useEffect(() => {
    const next = playLog.follow(log.current, { session, started, replay, hintRequests, at: Date.now() });
    log.current = next.log;
    setPlace(started ? session.world.stage : null);
    for (const { name, facts } of next.events) track(name, facts);
  }, [session, started, replay, hintRequests]);
  useEffect(() => { if (screen) track('screen_opened', { screen, stage: log.current.stay?.stage ?? null }); }, [screen]);
  useEffect(() => {
    const leave = (): void => {
      const event = playLog.closing(log.current, Date.now());
      if (event) trackLeaving(event.name, event.facts);
    };
    // Firefox under test cuts off the first of these listeners when its tab is closed from outside, so the first does nothing.
    window.addEventListener('pagehide', nothing);
    window.addEventListener('pagehide', leave);
    return () => { window.removeEventListener('pagehide', nothing); window.removeEventListener('pagehide', leave); };
  }, []);
}
