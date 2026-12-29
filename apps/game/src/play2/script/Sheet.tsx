import type { EngineState, Position } from '@escape/engine';
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Buffer } from '../../ui/Buffer.js';
import { alignRows, differentParts, nearMiss } from './diff.js';
import { HowText } from './HowText.js';

const SHOWN_MODES: ReadonlySet<string> = new Set(['insert', 'visual', 'visual-line', 'visual-block']);
const SIDESCROLL_CELLS = 8;
const NO_LINES: readonly string[] = [];
const FROM_MEMORY = 'You know the keys for this one. Any way that works is right; `:hint` shows one.';

/**
 * Scroll this buffer only; never move the page or wrap a Vim buffer line. Like Vim's `nowrap`:
 * the view sits at the first column whenever the cursor fits there, and otherwise scrolls in
 * steps to keep the cursor clear of the (sticky) number column and the right edge.
 */
export function keepCursorVisible(viewport: HTMLDivElement): void {
  const cursor = viewport.querySelector('.cell--cursor-block, .cell--cursor-bar');
  if (cursor === null || viewport.clientWidth === 0) return;
  const cell = cursor.getBoundingClientRect();
  const box = viewport.getBoundingClientRect();
  const gutter = viewport.querySelector('.buffer__gutter')?.getBoundingClientRect().width ?? 0;
  const contentRight = cell.right - box.left - viewport.clientLeft + viewport.scrollLeft;
  if (contentRight <= viewport.clientWidth) { viewport.scrollLeft = 0; return; }
  const left = box.left + viewport.clientLeft + gutter;
  const right = box.left + viewport.clientLeft + viewport.clientWidth;
  const step = cell.width * SIDESCROLL_CELLS;
  if (cell.left < left) viewport.scrollLeft -= Math.max(left - cell.left, step);
  else if (cell.right > right) viewport.scrollLeft += Math.max(cell.right - right, step);
}

/** Like Vim's last line: the mode, and the letter keys are being recorded under. */
export function modeLine(engine: EngineState): string {
  const mode = SHOWN_MODES.has(engine.mode) ? `-- ${engine.mode.replaceAll('-', ' ').toUpperCase()} --` : '';
  return `${mode}${engine.recording === null ? '' : `recording @${engine.recording.register}`}`;
}

/** `how` is empty when the player has to find the way alone. */
export interface SheetTask { readonly task: string; readonly how: string; readonly done: boolean; /** The way is told only when it is asked for. */ readonly alone?: true }
interface SheetProps {
  readonly id: string;
  readonly title: string;
  readonly className?: string;
  /** Shown instead of the checklist when there are no tasks. */
  readonly goal?: string;
  readonly tasks: readonly SheetTask[];
  readonly engine: EngineState;
  /** The text to reach; left out when the tasks are only about moving. */
  readonly target?: { readonly name: string; readonly lines: readonly string[] };
  /** The text as it came. Its rows are not called a slip while there is a task to do. */
  readonly given?: readonly string[];
  /** The file being edited, shown on the page as an editor would. */
  readonly file?: string;
  /** The cell to go to. */
  readonly goTo?: Position;
  /** Replaces the instructions once everything is done. */
  readonly finished?: ReactNode;
  /** A line under the title. */
  readonly aside?: ReactNode;
  readonly children?: ReactNode;
}

/** Letters side by side on the desk: the longest row, twice when the text to reach lies beside it. */
function textColumns(lines: readonly string[], target: readonly string[] | undefined): number {
  const longest = Math.max(0, ...[...lines, ...(target ?? [])].map(line => line.length));
  return target ? longest * 2 : longest;
}

/** A text to work on: what to do, how, the text itself and, if there is one, the text it should become. */
export function Sheet({ id, title, className = '', goal, tasks, engine, target, given = NO_LINES, file, goTo, finished, aside, children }: SheetProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  // Layout effect: scroll before paint, so the cursor never shows a frame off-screen.
  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (viewport === null) return;
    const followCursor = () => keepCursorVisible(viewport);
    followCursor();
    const observer = new ResizeObserver(followCursor);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [engine, id]);
  const targetLines = target?.lines ?? NO_LINES;
  // Measured once: the desk must not grow and shrink while the player types.
  const [columns] = useState(() => textColumns(engine.lines, target?.lines));
  const current = tasks.find(task => !task.done);
  const pairs = useMemo(() => alignRows(engine.lines, targetLines), [engine.lines, targetLines]);
  const partner = new Map(pairs.flatMap(pair => pair.target === null || pair.buffer === null ? [] : [[pair.target, engine.lines[pair.buffer] ?? ''] as const]));
  const extraRows = new Set(target ? pairs.flatMap(pair => pair.target === null && pair.buffer !== null ? [pair.buffer] : []) : []);
  const wrongCells = new Map(target ? pairs.flatMap(({ buffer, target: row }) => {
    const mine = buffer === null ? undefined : engine.lines[buffer]; const wanted = row === null ? undefined : targetLines[row];
    return buffer === null || mine === undefined || wanted === undefined || mine === wanted ? [] : [[buffer, differentParts(mine, wanted)] as const];
  }) : []);
  const rightRows = targetLines.filter((line, index) => partner.get(index) === line).length;
  const textIsRight = target !== undefined && rightRows === targetLines.length && extraRows.size === 0;
  // While a word is being typed every row is briefly "nearly right": the note waits for Normal mode.
  const note = target === undefined || engine.mode === 'insert' ? null : nearMiss(engine.lines, targetLines, pairs, current ? given : NO_LINES);
  const instructions = <>
    {current && current.how !== '' && <p key={current.how}><b>How</b><span><HowText text={current.alone ? FROM_MEMORY : current.how} /></span></p>}
    {!current && tasks.length > 0 && target && !textIsRight && note === null
      && <p key="else"><b>Look</b><span><HowText text="Something else changed too: see what is underlined. `u` takes back your last change." /></span></p>}
    {note !== null && <p key={note}><b>Look</b><span><HowText text={note} /></span></p>}
  </>;
  return <section className={`script-panel${className}`} style={{ '--text-columns': columns, '--tasks': tasks.length } as CSSProperties} aria-label={title}>
    <header className="script-heading">
      <h2>{title}</h2>
      {aside}
      {tasks.length > 0 ? <ol className="script-tasks" aria-label="What to do">
        {tasks.map(task => <li key={task.task} data-state={task.done ? 'done' : task === current ? 'now' : 'later'}
          {...(task === current ? { 'aria-current': 'step' as const } : {})}>
          {task.done && <Tick />}{task.task}{task.done && <span className="frame-accessible"> (done)</span>}</li>)}
      </ol> : goal && <p className="script-goal">{goal}</p>}
      {/* In the sticky heading: below a long sheet it would be out of sight. */}
      <div className="script-how" aria-live="polite">
        {finished ? <p key="finished"><b>Done</b><span>{finished}</span></p>
          : textIsRight && (!current || engine.mode === 'insert')
            ? <p key="right"><b>Done</b><span>Every row is right. {engine.mode === 'normal' ? null : <>Press <kbd>Esc</kbd>{current ? '.' : ' to finish.'}</>}</span></p> : instructions}
      </div>
    </header>
    <div className="script-columns">
      <div className="script-editor">
        {file && <p className="file-name">{file}</p>}
        <div className="script-buffer-viewport" ref={viewportRef}>
          <Buffer state={engine} showTrailing extraRows={extraRows} wrongCells={wrongCells} {...(goTo ? { target: goTo } : {})} />
        </div>
        {/* Like Vim: the mode line names insert and visual modes and a recording; normal mode shows nothing. */}
        <output className="script-mode" aria-label="Vim mode">
          {modeLine(engine)}
        </output>
      </div>
      {target && <aside className="script-target" aria-label="Target text">
        <h3>The {target.name} should read:</h3>
        <p className="script-count">{rightRows} of {targetLines.length} rows right{engine.lines.length > targetLines.length && `, ${engine.lines.length - targetLines.length} too many`}</p>
        <ol>{targetLines.map((line, index) => {
          const mine = partner.get(index);
          const matches = mine === line;
          return <li key={index} data-matched={matches}>
            <span className="script-tick" role="img" aria-label={matches ? 'Line matches' : 'Line needs editing'}>{matches && <Tick />}</span>
            <span><TargetRow line={line} mine={mine} /></span>
          </li>;
        })}</ol>
      </aside>}
    </div>
    {children}
  </section>;
}

const Tick = () => <svg className="script-tick__mark" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8 3 3 7-7" /></svg>;

/** The target row, with the part the player's row does not have yet marked. */
function TargetRow({ line, mine }: { readonly line: string; readonly mine: string | undefined }) {
  if (mine === line) return <>{line}</>;
  const parts = mine === undefined ? [{ from: 0, to: line.length }] : differentParts(line, mine);
  return <>{parts.map(({ from, to }, index) => <span key={from}>{line.slice(parts[index - 1]?.to ?? 0, from)}<mark>{line.slice(from, to)}</mark></span>)}{line.slice(parts.at(-1)?.to ?? 0)}</>;
}
