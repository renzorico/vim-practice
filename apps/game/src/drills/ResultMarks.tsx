import type { RepResult } from '@escape/curriculum';

/** What each result is called, wherever it is named. */
export const RESULT_MARK: Readonly<Record<RepResult, string>> = { clean: 'clean', done: 'solved', missed: 'missed' };

/** A star for the shortest way, a tick for solved, a cross for missed: told apart without their colours. */
const SIGNS: Readonly<Record<RepResult, JSX.Element>> = {
  clean: <path d="m12 2 3 6.5 7 .9-5.1 5 1.3 7.1L12 18l-6.2 3.5 1.3-7.1-5.1-5 7-.9Z" fill="currentColor" />,
  done: <path d="m4 12.5 5.5 5.5L20 6.5" fill="none" stroke="currentColor" strokeWidth="4" />,
  missed: <path d="m5 5 14 14M19 5 5 19" fill="none" stroke="currentColor" strokeWidth="4" />,
};
export function ResultSign({ result }: { readonly result: RepResult }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true">{SIGNS[result]}</svg>;
}

/** One large mark for each exercise, in the order they were done. */
export function ResultMarks({ results }: { readonly results: readonly RepResult[] }) {
  return <ol className="result-marks" aria-label="Exercises">{results.map((result, index) =>
    <li key={index} className="result-mark" data-result={result} aria-label={`Exercise ${index + 1}: ${RESULT_MARK[result]}`}><ResultSign result={result} /></li>)}</ol>;
}
