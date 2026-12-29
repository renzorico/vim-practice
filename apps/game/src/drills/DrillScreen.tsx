import { KeyFace } from '../ui/KeyFace.js';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createEngine, type EngineState, type Key } from '@escape/engine';
import {
  applyMixedResults, applySetResult, buildDrillSet, continueDrill, drillSkill, dueSkills, earlierSkills, giveUpRep, repStartState, restartRep, restartSet, scoreSet, startDrill, stepDrill,
  type DrillRep, type DrillSet, type DrillState, type RepResult, type SkillId,
} from '@escape/curriculum';
import { Buffer } from '../ui/Buffer.js';
import { useReplay } from '../ui/useReplay.js';
import { useKeyCapture } from '../input/useKeyCapture.js';
import { nextSeed, type DrillProgress } from './store.js';
import { focusedButton } from './focusedButton.js';
import { keyLabel as printedKey } from '../play2/keyLabel.js';
import { KeyText } from '../play2/KeyText.js';
import { keepCursorVisible, modeLine } from '../play2/script/Sheet.js';
import './drills.css';

const engine = createEngine();
export const RESULT_MARK: Readonly<Record<RepResult, string>> = { clean: 'clean', done: 'solved', missed: 'missed' };
const MAX_BOX = 5;
/** So many keys, the player's and the shortest way's together, stand on one line. */
const FEEDBACK_KEYS = 18;

/** How a key reads on screen: as it is printed on the keyboard, with a space made visible. */
export function keyLabel(key: Key): string {
  return key === ' ' ? '␣' : printedKey(key);
}

function solutionFrames(rep: DrillRep): EngineState[] {
  let state = repStartState(rep);
  const frames = [state];
  const options = rep.level.allowedCommands === undefined ? undefined : { allowedCommands: rep.level.allowedCommands };
  for (const key of rep.level.solution) {
    state = engine.step(state, key, options).state;
    frames.push(state);
  }
  return frames;
}

function KeyRow({ keys, label, pressed = keys.length }: { readonly keys: readonly Key[]; readonly label: string; readonly pressed?: number }) {
  return <span className="drill-keys" aria-label={`${label}: ${keys.join(' ')}`}>
    {keys.map((key, index) => <KeyFace className="learned-key" key={index} name={key} data-pressed={index < pressed} />)}
  </span>;
}

/** One box for each key of the shortest way, filled as the player types; keys past it stand outside in red. */
export function KeySlots({ keys, par }: { readonly keys: readonly Key[]; readonly par: number }) {
  const over = keys.length - par;
  return <p className="key-slots" aria-label={`${keys.length} keys typed. The shortest way takes ${par}.`}>
    <span className="key-slots__row" aria-hidden="true">{Array.from({ length: Math.max(par, keys.length) }, (_, index) => {
      const key = keys[index];
      return <KeyFace key={index} name={key ?? ''} data-state={key === undefined ? 'empty' : index < par ? 'typed' : 'over'} />;
    })}</span>
    <span aria-hidden="true">{over > 0 ? `${over} more than you need` : `It takes ${par} ${par === 1 ? 'key' : 'keys'}`}</span>
  </p>;
}

/** The last exercise beside its shortest way: key by key while that is one line, in numbers when much was typed. */
function Feedback({ keys, par }: { readonly keys: readonly Key[]; readonly par: readonly Key[] }) {
  if (keys.length === par.length) return null;
  return <p className="drill-feedback" aria-live="polite">{keys.length + par.length > FEEDBACK_KEYS
    ? <span>Last one, you typed {keys.length} keys. The shortest way takes {par.length}.</span>
    : <><span>Last one, you typed:</span> <KeyRow keys={keys} label="Your keys" /><span>shortest:</span> <KeyRow keys={par} label="Shortest keys" /></>}
  </p>;
}

export function BoxDots({ box }: { readonly box: number }) {
  return <span className="drill-box" aria-label={`Box ${box} of ${MAX_BOX}`}>
    {Array.from({ length: MAX_BOX }, (_, index) => <span key={index} data-filled={index < box} />)}
  </span>;
}

/** From this many rows on, the keys stand beside the text and not under it. */
const TALL_ROWS = 12;
const LARGEST_LETTER = 24;
const SMALLEST_LETTER = 12;
const FIT_ROUNDS = 6;

/** Shrinks the letters until the page fits the window. It never lets them grow again while the player types. */
function fitWindow(desk: HTMLElement, rows: number, from: number): number {
  const page = desk.closest('main');
  let letter = from;
  for (let round = 0; page !== null && round < FIT_ROUNDS; round += 1) {
    desk.style.setProperty('--tallest', `${letter}px`);
    const over = page.scrollHeight - page.clientHeight;
    if (over <= 0 || letter <= SMALLEST_LETTER) break;
    const shown = parseFloat(getComputedStyle(desk.querySelector('.buffer') ?? desk).fontSize);
    letter = Math.max(SMALLEST_LETTER, Math.min(letter, shown) - Math.max(0.25, over / (rows * 2)));
  }
  return letter;
}

/** The desk of one rep. Its letters are as large as lets the longest row, and all the rows, fit the screen. */
function Desk({ rep, engineState, children }: { readonly rep: DrillRep; readonly engineState: EngineState; readonly children: ReactNode }) {
  const viewport = useRef<HTMLDivElement>(null);
  // A row that grows past its end while it is typed scrolls inside its own box.
  useLayoutEffect(() => { if (viewport.current) keepCursorVisible(viewport.current); }, [engineState]);
  const goal = rep.level.goals[0];
  const lines = [...repStartState(rep).lines, ...(goal?.type === 'transform' ? goal.targetLines : [])];
  const rows = Math.max(rep.level.startLines.length, goal?.type === 'transform' ? goal.targetLines.length : 0);
  const desk = useRef<HTMLDivElement>(null);
  const letter = useRef({ rep, size: LARGEST_LETTER });
  useLayoutEffect(() => {
    const fit = (from: number): void => { if (desk.current) letter.current = { rep, size: fitWindow(desk.current, rows, from) }; };
    fit(letter.current.rep === rep ? letter.current.size : LARGEST_LETTER);
    const refit = (): void => fit(LARGEST_LETTER);
    window.addEventListener('resize', refit);
    return () => window.removeEventListener('resize', refit);
  }, [rep, rows, engineState]);
  const size = { '--letters': Math.max(...lines.map(line => line.length)) + 1, '--rows': rows };
  return <div className="script-columns" ref={desk} style={size as CSSProperties} data-tall={rows >= TALL_ROWS || undefined}>
    <div className="script-editor">
      {rep.level.intro !== '' && <p className="file-name">{rep.level.intro}</p>}
      <div className="script-buffer-viewport" ref={viewport}>
        <Buffer state={engineState} {...(goal?.type === 'reach' ? { target: goal.target } : {})} />
      </div>
      <div className="drill-under">{children}</div>
    </div>
    <Target rep={rep} engineState={engineState} />
  </div>;
}

function Target({ rep, engineState }: { readonly rep: DrillRep; readonly engineState: EngineState }) {
  const goal = rep.level.goals[0];
  if (goal?.type !== 'transform') return null;
  return <aside className="script-target" aria-label="Target text">
    <h3>Make it read:</h3>
    <ol>{goal.targetLines.map((line, index) => {
      const matches = engineState.lines[index] === line;
      return <li key={index} data-matched={matches}>
        <span className="script-tick" aria-label={matches ? 'Row matches' : 'Row needs editing'}>
          {matches && <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8 3 3 7-7" /></svg>}
        </span><span>{line === '' ? ' ' : line}</span>
      </li>;
    })}</ol>
  </aside>;
}

interface ReplayProps {
  readonly rep: DrillRep;
  readonly onContinue: () => void;
  readonly onPause: () => void;
  /** Stands in for the buttons while the player decides whether to leave. */
  readonly pause: ReactNode;
}

function Replay({ rep, onContinue, onPause, pause }: ReplayProps) {
  const frames = useMemo(() => solutionFrames(rep), [rep]);
  const { index, playing, reduced, replay } = useReplay(frames.length, frames);
  const paused = pause !== null;
  useEffect(() => {
    if (paused) return undefined;
    const listen = (event: KeyboardEvent): void => {
      if (event.key !== 'r' || event.repeat || playing || event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault(); replay();
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, [paused, playing, replay]);
  const frame = frames[index] ?? frames[0];
  if (frame === undefined) return null;
  return <>
    <p className="script-goal">Watch how it is done, then try once more.</p>
    <Desk rep={rep} engineState={frame}>
      <p className="drill-replay-key"><span>The keys, {index} of {rep.level.solution.length}:</span> <KeyRow keys={rep.level.solution} label="The keys" pressed={index} /></p>
    </Desk>
    {pause ?? <div className="drill-actions">
      <button onClick={replay} disabled={playing}><kbd>r</kbd> {reduced ? 'next key' : 'watch again'}</button>
      <button autoFocus onClick={onContinue}><kbd>Enter</kbd> try it</button>
      <button onClick={onPause}><kbd>Esc</kbd> leave or start over</button>
    </div>}
  </>;
}

interface PauseProps {
  /** "the page" or "the ten": what starts again. */
  readonly whole: string;
  readonly exitLabel: string;
  readonly onResume: () => void;
  readonly onRestart: () => void;
  readonly onExit: () => void;
}

/** What Esc offers at rest, in place of the buttons under the exercise. */
function Pause({ whole, exitLabel, onResume, onRestart, onExit }: PauseProps) {
  useEffect(() => {
    const listen = (event: KeyboardEvent): void => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const act = event.key === 'Escape' ? onResume : event.key === 'r' ? onRestart : event.key === 'q' ? onExit : null;
      if (act === null) return;
      event.preventDefault(); act();
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, [onResume, onRestart, onExit]);
  return <div className="drill-actions" role="group" aria-label="Stopped">
    <button autoFocus onClick={onResume}><kbd>Esc</kbd> keep going</button>
    <button onClick={onRestart}><kbd>r</kbd> start {whole} again</button>
    <button onClick={onExit}><kbd>q</kbd> {exitLabel}</button>
  </div>;
}

/** A set made of many skills. It has no keys to show and no squares of its own. */
export interface MixedSet {
  readonly name: string;
  readonly kicker: string;
  readonly build: () => DrillSet;
  readonly onFinish: (results: readonly RepResult[], set: DrillSet, seconds: number) => void;
}

interface DrillScreenProps {
  /** Skills to drill, one set each, in order. Empty for a mixed set. */
  readonly skills: readonly SkillId[];
  readonly mixed?: MixedSet;
  readonly progress: DrillProgress;
  readonly onProgress: (progress: DrillProgress) => void;
  readonly onExit: () => void;
  /** Where Leave goes: "Back to the stage" or "Back to the Copybook". */
  readonly exitLabel: string;
  /** The app's clock, injected so the drill logic stays pure. */
  readonly now: () => string;
}

export function DrillScreen({ skills, mixed, progress, onProgress, onExit, exitLabel, now }: DrillScreenProps) {
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const begin = useCallback((skill: SkillId): DrillState => {
    const seed = nextSeed(progressRef.current, skill);
    const next = { ...progressRef.current, seeds: { ...progressRef.current.seeds, [skill]: seed + 1 } };
    progressRef.current = next;
    onProgress(next);
    // What was practised before and is fading comes back first; a skill never practised has its own ten waiting.
    const practised = earlierSkills(skill).map(entry => entry.id).filter(id => next.mastery[id] !== undefined);
    return startDrill(buildDrillSet(skill, seed, dueSkills(practised, next.mastery, now())));
  }, [onProgress, now]);
  const [position, setPosition] = useState(0);
  const [drill, setDrillState] = useState<DrillState | null>(null);
  // The latest drill, read by key handlers; side effects (saving mastery) never run inside a state updater.
  const drillRef = useRef<DrillState | null>(null);
  const setDrill = useCallback((next: DrillState) => { drillRef.current = next; setDrillState(next); }, []);
  const firstSkill = skills[0];
  // StrictMode runs effects twice in development; one opened set must reserve one seed.
  const begunFor = useRef<SkillId | null>(null);
  const mixedRef = useRef(mixed);
  mixedRef.current = mixed;
  const startedAt = useRef<number | null>(null);
  useEffect(() => {
    if (mixedRef.current && drillRef.current === null) setDrill(startDrill(mixedRef.current.build()));
  }, [setDrill]);
  useEffect(() => {
    if (firstSkill === undefined || begunFor.current === firstSkill) return;
    begunFor.current = firstSkill;
    setDrill(begin(firstSkill));
  }, [firstSkill, begin, setDrill]);

  const finish = useCallback((state: DrillState) => {
    if (mixedRef.current) {
      const seconds = startedAt.current === null ? 0 : Math.round((Date.now() - startedAt.current) / 1000);
      mixedRef.current.onFinish(state.results, state.set, seconds);
      return;
    }
    const { passed } = scoreSet(state.results);
    const skill = state.set.skill;
    const mastery = applySetResult(progressRef.current.mastery[skill], skill, passed, now());
    const others = applyMixedResults(progressRef.current.mastery, state.set.reps, state.results, now(), skill);
    const next = { ...progressRef.current, mastery: { ...others, [skill]: mastery } };
    progressRef.current = next;
    onProgress(next);
  }, [now, onProgress]);

  /** Every change to the drill goes through here, so any path into 'finished' saves mastery exactly once. */
  const transition = useCallback((step: (state: DrillState) => DrillState) => {
    const current = drillRef.current;
    if (current === null) return;
    const next = step(current);
    if (next.phase === 'finished' && current.phase !== 'finished') finish(next);
    setDrill(next);
  }, [finish, setDrill]);
  const [paused, setPaused] = useState(false);
  const pause = useCallback(() => setPaused(true), []);
  const resume = useCallback(() => setPaused(false), []);
  const startOver = useCallback(() => {
    if (drillRef.current === null) return;
    startedAt.current = null;
    setPaused(false);
    setDrill(restartSet(drillRef.current));
  }, [setDrill]);
  const restart = useCallback(() => transition(restartRep), [transition]);
  const onKey = useCallback((key: Key) => {
    const engineState = drillRef.current?.run.state;
    // At rest Esc and Backspace do nothing in a taught Vim, so here they stop and start again.
    const resting = engineState?.mode === 'normal' && engineState.pendingKeys.length === 0;
    if (resting && key === '<Esc>') { pause(); return; }
    if (resting && key === '<BS>') { restart(); return; }
    startedAt.current ??= Date.now();
    transition(state => stepDrill(state, key));
  }, [transition, pause, restart]);
  const giveUp = useCallback(() => transition(giveUpRep), [transition]);
  const retry = useCallback(() => transition(continueDrill), [transition]);
  const again = useCallback(() => { if (drillRef.current && !mixedRef.current) setDrill(begin(drillRef.current.set.skill)); }, [begin, setDrill]);
  // Take focus from whatever was under the drill (the clear card's Continue), so Enter cannot press it.
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => { mainRef.current?.focus(); }, []);
  const nextSkill = skills[position + 1];
  const advance = useCallback(() => {
    if (nextSkill === undefined) { onExit(); return; }
    setPosition(value => value + 1);
    setDrill(begin(nextSkill));
  }, [nextSkill, begin, onExit, setDrill]);

  const playing = drill?.phase === 'playing';
  useKeyCapture({ onKey, onHint: giveUp, captureTab: true, enabled: playing && !paused });
  useEffect(() => {
    if (playing || paused) return undefined;
    const listen = (event: KeyboardEvent): void => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Escape' && drill?.phase === 'replay') { event.preventDefault(); pause(); }
      else if (event.key === 'Escape' || event.key === 'q') { event.preventDefault(); onExit(); }
      else if (event.key === 'Enter') { if (focusedButton(event)) return; event.preventDefault(); if (drill?.phase === 'replay') retry(); else advance(); }
      else if (event.key === 'r' && drill?.phase === 'finished') { event.preventDefault(); again(); }
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, [playing, paused, drill?.phase, pause, onExit, retry, advance, again]);

  if (drill === null) return null;
  const skill = drillSkill(drill.set.skill);
  const rep = drill.set.reps[drill.index];
  if ((skill === undefined && !mixed) || rep === undefined) return null;
  const name = mixed?.name ?? skill?.name ?? '';
  const pauseRow = paused ? <Pause whole={mixed ? 'the page' : 'the ten'} exitLabel={exitLabel} onResume={resume} onRestart={startOver} onExit={onExit} /> : null;
  const repSkill = drillSkill(rep.skill);
  const score = scoreSet(drill.results);
  const box = progress.mastery[drill.set.skill]?.box ?? 0;

  return <main ref={mainRef} tabIndex={-1} className="script-panel drill copybook-desk" aria-label={mixed ? name : `Copybook: ${name}`}>
    <article className="copybook-page copybook-page--drill">
    <header className="copybook-head drill-heading">
      <div>
        <p className="copybook-kicker">{mixed?.kicker ?? 'The Copybook'}</p>
        <h1>{name}</h1>
      </div>
      {skill && <span className="copybook-keys copybook-keys--large" aria-label={`Keys: ${skill.keys.join(' ')}`}>
        {skill.keys.map(key => <KeyFace key={key} name={key} />)}
      </span>}
      <div className="drill-progress">
        <span>{drill.phase === 'finished' ? 'All done' : `${drill.index + 1} of ${drill.set.reps.length}`}</span>
        <ol className="drill-results" aria-label="Exercises">
          {drill.set.reps.map((_, index) => {
            const result = drill.results[index];
            return <li key={index} data-result={result ?? (index === drill.index ? 'current' : 'todo')}
              aria-label={result === undefined ? `Exercise ${index + 1}` : `Exercise ${index + 1}: ${RESULT_MARK[result]}`} />;
          })}
        </ol>
      </div>
    </header>

    {drill.phase === 'finished' && mixed ? <section className="drill-summary" role="status">
      <h2>{score.clean === drill.results.length ? 'Nothing is lost.' : 'Reviewed.'}</h2>
      <p>{score.clean} of {drill.results.length} the shortest way first time. Those will rest for some days. {score.clean < drill.results.length && 'The others come back in the next review.'}</p>
      <div className="drill-actions"><button autoFocus onClick={onExit}><kbd>Enter</kbd> {exitLabel}</button></div>
    </section> : drill.phase === 'finished' ? <section className="drill-summary" role="status">
      <h2>{score.passed ? 'You know this one.' : 'Not yet.'}</h2>
      <p>{score.clean + score.done} solved, {score.clean} of them the shortest way first time · {score.missed} missed. To pass, solve 8, with 6 the shortest way first time.</p>
      <p>Mastery: <BoxDots box={box} /></p>
      <div className="drill-actions">
        <button autoFocus onClick={advance}><kbd>Enter</kbd> {nextSkill === undefined ? 'done' : `next: ${drillSkill(nextSkill)?.name ?? nextSkill}`}</button>
        <button onClick={again}><kbd>r</kbd> ten more</button>
        <button onClick={onExit}><kbd>Esc</kbd> {exitLabel}</button>
      </div>
    </section> : drill.phase === 'replay' ? <Replay rep={rep} onContinue={retry} onPause={pause} pause={pauseRow} /> : <>
      <p className="script-goal">
        {skill && rep.skill !== skill.id && repSkill && <span className="drill-recall">From before: {repSkill.name}. </span>}
        <KeyText text={rep.level.goalText ?? ''} />
        {drill.retry && <span className="drill-recall"> One more try.</span>}
      </p>
      <Desk rep={rep} engineState={drill.run.state}>
        <output className="script-mode" aria-label="Vim mode">
          {modeLine(drill.run.state)}
        </output>
        <KeySlots keys={drill.keys} par={rep.level.par} />
      </Desk>
      {pauseRow ?? <div className="drill-actions">
        <button onClick={giveUp}><kbd>F1</kbd> show me</button>
        <button onClick={restart}><kbd>Backspace</kbd> start this one again</button>
        <button onClick={pause}><kbd>Esc</kbd> leave or start over</button>
      </div>}
    </>}

    {/* A missed one has just been shown key by key. */}
    {drill.feedback?.result === 'done' && drill.phase !== 'replay' && <Feedback keys={drill.feedback.keys} par={drill.feedback.par} />}
    </article>
  </main>;
}
