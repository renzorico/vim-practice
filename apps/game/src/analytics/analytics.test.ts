import { describe, expect, it, vi } from 'vitest';
import { createEngine, type Key } from '@escape/engine';
import { createStoryEngine } from '@escape/story';
import { createWorldSim } from '@escape/world';
import { content, legend, stage, stages } from '../play2/content.js';
import { createSession, type Session } from '../play2/session.js';
import { createPlayLog, EMPTY_LOG, type PlayEvent, type PlayLog } from './playLog.js';
import { COUNTING_KEY, readCounting, saveCounting } from './setting.js';

const controller = createSession({ sim: createWorldSim(createEngine()), storyEngine: createStoryEngine(), stage, legend, content, stages });
const playLog = createPlayLog(stages, content);

function player(start: Session) {
  let session = start;
  let log: PlayLog = EMPTY_LOG;
  let at = 0;
  const events: PlayEvent[] = [];
  const look = (started = true, hintRequests = 0): void => {
    const next = playLog.follow(log, { session, started, replay: false, hintRequests, at });
    log = next.log; events.push(...next.events);
  };
  look();
  return { events, look, wait: (ms: number) => { at += ms; }, closing: () => playLog.closing(log, at),
    set: (next: Session) => { session = next; look(); },
    get session() { return session; },
    press: (key: Key) => { session = controller.reduce(session, key); look(); } };
}
const readOn = (play: ReturnType<typeof player>): void => { for (let i = 0; i < 50 && play.session.queue.length > 0; i++) play.press('<CR>'); };

describe('the play log', () => {
  it('counts a stage as begun once, and as left with what happened in it', () => {
    const play = player(controller.init());
    readOn(play);
    play.wait(5_000); play.press('Z');
    play.wait(3_600_000); play.press('l');
    play.look(true, 1);
    play.look(false, 1);
    expect(play.events.filter(event => event.name === 'stage_started')).toHaveLength(1);
    const left = play.events.at(-1);
    expect(left).toMatchObject({ name: 'stage_left', facts: { stage: stage.id, number: 1, how: 'menu', hints: 1 } });
    // An hour away counts as one minute of play at most.
    expect(left?.facts.seconds).toBe(65);
  });

  it('says where the player was when the page closes, but not after a clear', () => {
    const play = player(controller.init());
    play.wait(30_000);
    expect(play.closing()).toMatchObject({ name: 'stage_left', facts: { how: 'page closed', seconds: 30 } });
    play.set({ ...play.session, world: { ...play.session.world, status: 'cleared' } });
    expect(play.events.at(-1)?.name).toBe('stage_cleared');
    expect(play.closing()).toBeNull();
    play.look(false);
    expect(play.events.some(event => event.name === 'stage_left')).toBe(false);
  });

  it('counts a refused command, a death and a restart once each', () => {
    const play = player(controller.init());
    const { session } = play;
    const refused: Session = { ...session, keys: 5, lastEvents: [{ type: 'engine-error', error: { code: 'not-allowed', message: 'no' } }, { type: 'player-died' }] };
    play.set(refused);
    play.set({ ...refused, queue: [] });
    play.set({ ...session, keys: 0, lastEvents: [] });
    play.look(false);
    expect(play.events.at(-1)?.facts).toMatchObject({ refused: 1, deaths: 1, restarts: 1 });
  });

  it('counts :e! on a written page as a restart, and leaving the command line as none', () => {
    const written = stages.find(item => item.stage.type === 'text');
    if (!written) throw new Error('No written stage');
    const play = player(controller.startAt(written.stage.id, controller.init().story));
    readOn(play);
    for (const key of ['j', ':', 'e', '!', '<Esc>', 'j', ':', 'e', '!', '<CR>']) play.press(key);
    play.look(false);
    expect(play.events.at(-1)?.facts).toMatchObject({ restarts: 1 });
  });

  it('never carries a key or a line of text', () => {
    const play = player(controller.init());
    readOn(play);
    for (const key of ['j', 'l', ':', 's', 'e', 'c', 'r', 'e', 't', '<CR>']) play.press(key);
    play.look(false);
    expect(JSON.stringify(play.events)).not.toMatch(/secret/);
    const known = new Set(['stage', 'world', 'number', 'replay', 'step', 'seconds', 'refused', 'deaths', 'restarts', 'hints', 'how']);
    for (const event of play.events) for (const fact of Object.keys(event.facts)) expect(known).toContain(fact);
  });

  it('marks the end of the game', () => {
    const last = stages.at(-1);
    if (!last) throw new Error('No stages');
    const play = player(controller.startAt(last.stage.id, controller.init().story));
    play.set({ ...play.session, world: { ...play.session.world, status: 'cleared' } });
    expect(play.events.slice(-2).map(event => event.name)).toEqual(['stage_cleared', 'game_finished']);
  });
});

describe('the choice to be counted', () => {
  const box = (start?: string) => {
    const values = new Map(start === undefined ? [] : [[COUNTING_KEY, start]]);
    return () => ({ getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } });
  };
  it('follows the browser until the player chooses, then the player', () => {
    expect(readCounting(box(), {})).toBe(true);
    expect(readCounting(box(), { doNotTrack: '1' })).toBe(false);
    expect(readCounting(box(), { globalPrivacyControl: true })).toBe(false);
    expect(readCounting(box('on'), { doNotTrack: '1' })).toBe(true);
    const storage = box();
    saveCounting(false, storage);
    expect(readCounting(storage, {})).toBe(false);
  });
  it('without a project key nothing is loaded, whatever is asked', async () => {
    const init = vi.fn();
    vi.doMock('posthog-js/dist/module.slim.no-external', () => ({ default: { init, capture: init } }));
    const { canCount, isCounting, startCounting, track } = await import('./track.js');
    startCounting(); track('anything');
    await Promise.resolve();
    expect([canCount, isCounting(), init.mock.calls.length]).toEqual([false, false, 0]);
  });
});
