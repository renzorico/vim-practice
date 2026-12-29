import { applySetResult, countKey, faultMended, jobRoute, jobTarget, NO_KEYS, type Job } from '@escape/curriculum';
import { createEngine, type EngineState, type Key } from '@escape/engine';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useKeyCapture } from '../input/useKeyCapture.js';
import { Sheet } from '../play2/script/Sheet.js';
import { KeyFace } from '../ui/KeyFace.js';
import { useReplay } from '../ui/useReplay.js';
import { focusedButton } from './focusedButton.js';
import { jobCommands, jobDone, openJobs, WHOLE_JOBS } from './jobs.js';
import { nextSeed, type DrillProgress } from './store.js';
import './drills.css';

const engine = createEngine();
const HOME = { line: 0, col: 0 };
const open = (job: Job): EngineState => engine.init(job.lines, HOME);

function framesOf(job: Job): readonly EngineState[] {
  const frames = [open(job)];
  for (const key of jobRoute(job)) frames.push(engine.step(frames[frames.length - 1]!, key).state);
  return frames;
}

interface JobScreenProps {
  readonly clearedStages: readonly string[];
  readonly progress: DrillProgress;
  readonly onProgress: (progress: DrillProgress) => void;
  readonly now: () => string;
  readonly onExit: () => void;
}

/** One real file after another, each with several things wrong. The list says what is wrong and never how to mend it. */
export function JobScreen({ clearedStages, progress, onProgress, now, onExit }: JobScreenProps) {
  const jobs = useMemo(() => openJobs(clearedStages), [clearedStages]);
  const commands = useMemo(() => jobCommands(clearedStages), [clearedStages]);
  const [seed, setSeed] = useState(() => nextSeed(progress, WHOLE_JOBS.id));
  const job = jobs[(seed - 1) % jobs.length];
  if (!job) return null;
  const finish = (alone: boolean): void => onProgress({
    // A job done after watching it moves on to the next one, but fills no square.
    mastery: alone ? { ...progress.mastery, [WHOLE_JOBS.id]: applySetResult(progress.mastery[WHOLE_JOBS.id], WHOLE_JOBS.id, true, now()) } : progress.mastery,
    seeds: { ...progress.seeds, [WHOLE_JOBS.id]: seed + 1 },
  });
  return <JobSheet key={`${job.id}.${seed}`} job={job} number={(seed - 1) % jobs.length + 1} count={jobs.length} commands={commands}
    onDone={finish} onNext={() => setSeed(value => value + 1)} onExit={onExit} />;
}

interface JobSheetProps {
  readonly job: Job;
  readonly number: number;
  readonly count: number;
  readonly commands: readonly string[];
  /** Called once, with false when the player watched the short way first. */
  readonly onDone: (alone: boolean) => void;
  readonly onNext: () => void;
  readonly onExit: () => void;
}

function JobSheet({ job, number, count, commands, onDone, onNext, onExit }: JobSheetProps) {
  const [state, setState] = useState(() => ({ engine: open(job), count: NO_KEYS, note: '' }));
  const [watching, setWatching] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // Keys can come faster than renders: the ref holds what the last key left behind.
  const latest = useRef(state);
  const watched = useRef(false);
  const reported = useRef(false);
  const page = useRef<HTMLElement>(null);
  useEffect(() => { page.current?.focus(); }, [watching]);
  const update = (next: typeof state): void => { latest.current = next; setState(next); };
  const done = jobDone(job, state.engine);

  const again = useCallback(() => { update({ engine: open(job), count: NO_KEYS, note: '' }); setLeaving(false); setWatching(false); }, [job]);
  const onKey = (key: Key): void => {
    const { engine: before, count } = latest.current;
    if (jobDone(job, before)) return;
    // At rest Esc and Backspace do nothing in a taught Vim, so here they leave and start again, as on paper.
    const resting = before.mode === 'normal' && before.pendingKeys.length === 0;
    if (key === '<Esc>' && resting) { if (leaving) onExit(); else setLeaving(true); return; }
    setLeaving(false);
    if (key === '<BS>' && resting) { again(); return; }
    const step = engine.step(before, key, { allowedCommands: commands });
    update({ engine: step.state, count: countKey(count, before, key), note: step.error?.message ?? '' });
    if (jobDone(job, step.state) && !reported.current) { reported.current = true; onDone(!watched.current); }
  };
  useKeyCapture({ onKey, onHint: () => {}, captureTab: true, enabled: !done && !watching });
  useEffect(() => {
    if (!done || watching) return undefined;
    const listen = (event: KeyboardEvent): void => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Enter' && !focusedButton(event)) { event.preventDefault(); onNext(); }
      else if (event.key === 'Escape') { event.preventDefault(); onExit(); }
      else if (event.key === 'r') { event.preventDefault(); again(); }
      else if (event.key === 'w') { event.preventDefault(); setWatching(true); }
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, [done, watching, onNext, onExit, again]);

  const target = { name: 'file', lines: jobTarget(job) };
  const faults = (lines: readonly string[]) => job.faults.map(fault => ({ task: fault.fault, how: '', done: faultMended(fault, lines) }));
  const short = jobRoute(job).length;
  if (watching) return <main ref={page} tabIndex={-1} className="draft-sheet job-sheet" aria-label={`A short way: ${job.title}`}>
    <Watch job={job} target={target} faults={faults} onBack={() => { if (jobDone(job, latest.current.engine)) setWatching(false); else again(); }} />
  </main>;
  return <main ref={page} tabIndex={-1} className="draft-sheet job-sheet" aria-label={`Whole job: ${job.title}`}>
    <Sheet id={`job.${job.id}`} title={job.title} file={job.file} tasks={faults(state.engine.lines)} engine={state.engine} target={target} given={job.lines}
      {...(done ? { finished: <>You took {state.count.keys} keys. {state.count.keys <= short ? 'We know no shorter way.' : `A short way takes ${short}.`}</> } : {})}
      aside={<p className="draft-sheet__aside"><span>{job.why} <span className="job-sheet__count">Job {number} of {count}</span></span>
        {done ? <span className="draft-sheet__buttons">
          <button type="button" onClick={onNext}><kbd>Enter</kbd> next job</button>
          <button type="button" onClick={() => setWatching(true)}><kbd>w</kbd> watch a short way</button>
          <button type="button" onClick={again}><kbd>r</kbd> again</button>
          <button type="button" onClick={onExit}><kbd>Esc</kbd> leave</button></span>
          : <span className="draft-sheet__buttons">
            <button type="button" onClick={() => { watched.current = true; setWatching(true); }}>Show me</button>
            <button type="button" onClick={again}><kbd>Backspace</kbd> start again</button>
            <button type="button" onClick={onExit}><kbd>Esc</kbd> {leaving ? 'again to leave' : 'leave'}</button></span>}</p>}>
      <p className="draft-sheet__note" role="status">{state.note}</p>
    </Sheet>
  </main>;
}

interface WatchProps {
  readonly job: Job;
  readonly target: { readonly name: string; readonly lines: readonly string[] };
  readonly faults: (lines: readonly string[]) => readonly { readonly task: string; readonly how: string; readonly done: boolean }[];
  readonly onBack: () => void;
}

/** The short way, key by key. */
function Watch({ job, target, faults, onBack }: WatchProps) {
  const frames = useMemo(() => framesOf(job), [job]);
  const keys = jobRoute(job);
  const { index, playing, reduced, replay } = useReplay(frames.length, frames);
  useEffect(() => {
    const listen = (event: KeyboardEvent): void => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if ((event.key === 'Enter' && !focusedButton(event)) || event.key === 'Escape') { event.preventDefault(); onBack(); }
      else if (event.key === 'r' && !playing) { event.preventDefault(); replay(); }
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, [playing, replay, onBack]);
  const shown = frames[index] ?? frames[0]!;
  return <Sheet id={`job.${job.id}.watch`} title={job.title} file={job.file} tasks={faults(shown.lines)} engine={shown} target={target} given={job.lines}
    {...(index === keys.length ? { finished: 'One short way. There are others.' } : {})}
    aside={<p className="draft-sheet__aside"><span>Key {index} of {keys.length}</span>
      <span className="draft-sheet__buttons">
        <button type="button" onClick={replay} disabled={playing}><kbd>r</kbd> {reduced ? 'next key' : 'watch again'}</button>
        <button type="button" onClick={onBack}><kbd>Enter</kbd> back</button></span></p>}>
    <p className="job-sheet__keys" aria-label={`The keys: ${keys.join(' ')}`}>{keys.map((key, at) => <KeyFace key={at} name={key} data-pressed={at < index} />)}</p>
  </Sheet>;
}
