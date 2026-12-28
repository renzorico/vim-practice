import type { ReactNode } from 'react';
import type { Stage } from '@escape/world';
import { goalLine } from '../../prologue/data.js';
import { StarRules } from '../StarRules.js';
import { isScoredStage } from '../stageScoring.js';
import { helpKeyFor } from './helpKey.js';

/** Where the player is and what the game itself answers to: what used to fill the bars of the play screen. */
export function HelpHere({ stage, restartTaught, sound }: {
  readonly stage: Stage; readonly restartTaught: boolean; readonly sound?: ReactNode;
}) {
  return <section className="help-here" aria-label="This stage">
    <h2>{stage.title}</h2>
    <p>{goalLine(stage.world)}</p>
    {isScoredStage(stage) && <><h3>Stars</h3><StarRules stage={stage} /></>}
    {stage.type !== 'text' && <p>With no hearts left, you go back to where the game last saved.</p>}
    <h3>If you are stuck</h3>
    <dl>
      <div><dt><kbd>:hint</kbd> <kbd>Enter</kbd></dt><dd>what to do now</dd></div>
      {stage.type !== 'text' && <div><dt>Hold <kbd>Tab</kbd></dt><dd>see the stage as text</dd></div>}
      {restartTaught && <div><dt><kbd>:e!</kbd> <kbd>Enter</kbd></dt><dd>start the stage over</dd></div>}
      <div><dt><kbd>:menu</kbd> <kbd>Enter</kbd></dt><dd>restart, settings, main menu</dd></div>
      <div><dt>{helpKeyFor(stage) === '?' ? <kbd>?</kbd> : <><kbd>:h</kbd> <kbd>Enter</kbd></>}</dt><dd>this page</dd></div>
    </dl>
    {sound}
  </section>;
}
