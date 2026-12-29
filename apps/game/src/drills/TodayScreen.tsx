import { useCallback, useEffect, useMemo, useState } from 'react';
import { applyMixedResults, buildDailySet, type DrillSet, type RepResult } from '@escape/curriculum';
import { clock, daysInARow, pageOfWorld, shareText, type DailyPage, type DailyRecord, type DailyResult } from './daily.js';
import { DrillScreen, RESULT_MARK } from './DrillScreen.js';
import { focusedButton } from './focusedButton.js';
import type { DrillProgress } from './store.js';
import './drills.css';

interface TodayScreenProps {
  readonly page: DailyPage;
  readonly date: string;
  readonly record: DailyRecord;
  readonly onRecord: (record: DailyRecord) => void;
  readonly progress: DrillProgress;
  readonly onProgress: (progress: DrillProgress) => void;
  readonly now: () => string;
  /** Where a friend finds the game. */
  readonly link: string;
  readonly onExit: () => void;
}

/** Five exercises a day, the same for everybody who has come as far. The first try is the one that counts. */
export function TodayScreen({ page: current, date: today, record, onRecord, progress, onProgress, now, link, onExit }: TodayScreenProps) {
  // The day it was opened: midnight does not take a page away from under the player.
  const [date] = useState(today);
  const [again, setAgain] = useState(false);
  const result = record[date];
  const page = useMemo(() => (result && pageOfWorld(result.world)) ?? current, [result, current]);
  const build = useCallback((): DrillSet => buildDailySet(page.skills, date), [page.skills, date]);
  const finish = useCallback((results: readonly RepResult[], set: DrillSet, seconds: number) => {
    setAgain(false);
    if (record[date]) return;
    onRecord({ ...record, [date]: { world: page.world, results, seconds } });
    onProgress({ ...progress, mastery: applyMixedResults(progress.mastery, set.reps, results, now()) });
  }, [record, date, page.world, progress, onRecord, onProgress, now]);
  if (result && !again) return <DayDone date={date} name={page.name} result={result} row={daysInARow(record, date)} link={link} onAgain={() => setAgain(true)} onExit={onExit} />;
  return <DrillScreen skills={[]} mixed={{ name: "Today's page", kicker: `Everybody who knows ${page.name} gets these five today`, build, onFinish: finish }}
    progress={progress} onProgress={onProgress} now={now} onExit={onExit} exitLabel="Back to title" />;
}

interface DayDoneProps {
  readonly date: string; readonly name: string; readonly result: DailyResult; readonly row: number; readonly link: string;
  readonly onAgain: () => void; readonly onExit: () => void;
}

function DayDone({ date, name, result, row, link, onAgain, onExit }: DayDoneProps) {
  const [copied, setCopied] = useState<'no' | 'yes' | 'refused'>('no');
  const text = shareText(date, name, result, row, link);
  const copy = useCallback(() => {
    // Without a clipboard the text stands on the page, to be selected by hand.
    if (!navigator.clipboard) { setCopied('refused'); return; }
    navigator.clipboard.writeText(text).then(() => setCopied('yes'), () => setCopied('refused'));
  }, [text]);
  useEffect(() => {
    const listen = (event: KeyboardEvent): void => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Escape' || event.key === 'q') { event.preventDefault(); onExit(); }
      else if (event.key === 'y') { event.preventDefault(); copy(); }
      else if (event.key === 'r') { event.preventDefault(); onAgain(); }
      else if (event.key === 'Enter' && !focusedButton(event)) { event.preventDefault(); onExit(); }
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, [copy, onAgain, onExit]);
  const clean = result.results.filter(mark => mark === 'clean').length;
  return <main className="script-panel drill copybook-desk" aria-label="Today's page">
    <article className="copybook-page day-done">
      <p className="copybook-kicker">Today's page · {name}</p>
      <h1>{clean === result.results.length ? 'Every one the shortest way.' : 'Done for today.'}</h1>
      <ol className="drill-results day-done__marks" aria-label="Exercises">{result.results.map((mark, index) =>
        <li key={index} data-result={mark} aria-label={`Exercise ${index + 1}: ${RESULT_MARK[mark]}`} />)}</ol>
      <p>{clean} of {result.results.length} the shortest way, in {clock(result.seconds)}.{row > 1 ? ` ${row} days in a row.` : ''} A new page comes at midnight.</p>
      <pre aria-label="Your result as text">{text}</pre>
      <div className="drill-actions">
        <button autoFocus onClick={copy}><kbd>y</kbd> {copied === 'yes' ? 'copied: paste it to a friend' : copied === 'refused' ? 'select the text above to copy it' : 'copy it for a friend'}</button>
        <button onClick={onAgain}><kbd>r</kbd> practise it again</button>
        <button onClick={onExit}><kbd>Esc</kbd> Back to title</button>
      </div>
    </article>
  </main>;
}
