import type { ReactNode } from 'react';
import { PASS_CLEAN, PASS_COMPLETED, restDays, scoreSet, type Mastery, type RepResult } from '@escape/curriculum';
import { StageVignette } from '../scene/StageVignette.js';
import { ResultMarks, ResultSign } from './ResultMarks.js';

const MASTERY_STEPS = 5;
const NUMBERS: readonly (readonly [RepResult, string])[] = [['clean', 'shortest way, first time'], ['done', 'also solved'], ['missed', 'missed']];

interface DrillResultProps {
  readonly results: readonly RepResult[];
  /** Where the key was learned: its picture stands beside the verdict. */
  readonly stage: string | undefined;
  /** The skill's box after this set; none for a page of many skills. */
  readonly box: Mastery['box'] | undefined;
  /** The buttons. */
  readonly children: ReactNode;
}

/** The one line under the verdict: what was good, or what was missing to pass. */
export function verdict(results: readonly RepResult[], single: boolean): { readonly title: string; readonly why: string; readonly passed: boolean } {
  const { clean, done, passed } = scoreSet(results); const solved = clean + done;
  if (clean === results.length) return { title: single ? 'Perfect.' : 'Nothing is lost.', why: 'Every one the shortest way, first time.', passed: true };
  if (!single) return { title: 'Reviewed.', why: clean === 0 ? 'All of these come back in the next review.' : 'The starred ones rest for some days. The others come back in the next review.', passed: true };
  if (passed) return { title: 'You know this one.', why: `You solved ${solved} of ${results.length}.`, passed };
  if (solved < PASS_COMPLETED && clean < PASS_CLEAN) return { title: 'Not yet.', why: `You solved ${solved} of ${results.length}, ${clean} of them with a star. It takes ${PASS_COMPLETED} solved and ${PASS_CLEAN} stars to pass.`, passed };
  if (solved < PASS_COMPLETED) return { title: 'Not yet.', why: `You solved ${solved} of ${results.length}. It takes ${PASS_COMPLETED} to pass.`, passed };
  return { title: 'Not yet.', why: `You solved ${solved}, but it takes ${PASS_CLEAN} stars to pass. You have ${clean}.`, passed };
}

function nextTime(box: Mastery['box'], passed: boolean): string {
  if (!passed) return box === 0 ? 'Pass a set of ten to go up a step.' : 'One step down. Pass a set of ten to win it back.';
  const days = restDays(box);
  return `${box === MASTERY_STEPS ? 'All five steps.' : 'One step up.'} It comes back in ${days === 1 ? 'a day' : `${days} days`}.`;
}

export function DrillResult({ results, stage, box, children }: DrillResultProps) {
  const score = scoreSet(results);
  const { title, why, passed } = verdict(results, box !== undefined);
  return <section className="drill-result" role="status" data-passed={passed}>
    <div className="drill-result__top">
      <div>
        <h2>{title}</h2>
        <p className="drill-result__why">{why}</p>
        <ResultMarks results={results} />
      </div>
      {stage !== undefined && <StageVignette stageId={stage} className="drill-result__picture" />}
    </div>
    <div className="drill-result__numbers">
      {NUMBERS.map(([result, label]) => <div key={result} data-none={score[result] === 0 || undefined}>
        <i className="result-mark" data-result={result} aria-hidden="true"><ResultSign result={result} /></i> <strong>{score[result]}</strong> <span>{label}</span>
      </div>)}
      {box !== undefined && <div className="drill-result__mastery">
        <p><b>Mastery {box} of {MASTERY_STEPS}</b> <span>{nextTime(box, passed)}</span></p>
        <ol className="drill-result__steps" aria-hidden="true">{Array.from({ length: MASTERY_STEPS }, (_, step) =>
          <li key={step} data-filled={step < box} data-new={passed && step === box - 1} />)}</ol>
      </div>}
    </div>
    <div className="drill-actions">{children}</div>
  </section>;
}
