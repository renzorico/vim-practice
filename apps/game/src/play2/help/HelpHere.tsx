import type { ReactNode } from 'react';
import type { Stage } from '@escape/world';
import { goalLine } from '../../prologue/data.js';
import { HEART_STAR_RULE, threeStarRule } from '../scoreText.js';
import { isScoredStage } from '../stageScoring.js';
import { helpKeyFor } from './helpKey.js';

/** Where the player is and what the game itself answers to: what used to fill the bars of the play screen. */
export function HelpHere({ stage, restartTaught, sound }: {
  readonly stage: Stage; readonly restartTaught: boolean; readonly sound?: ReactNode;
}) {
  return <section className="help-here" aria-label="This stage">
    <h2>{stage.title}</h2>
    <p>{goalLine(stage.world)}</p>
    <ul>
      {helpKeyFor(stage) === '?' && <li><kbd>?</kbd> this help</li>}
      <li><kbd>:h</kbd> <kbd>Enter</kbd> this help, in every stage</li>
      <li><kbd>:hint</kbd> <kbd>Enter</kbd> a hint for what to do now</li>
      <li><kbd>:menu</kbd> <kbd>Enter</kbd> restart, settings and the main menu</li>
      {stage.type !== 'text' && <li>Hold <kbd>Tab</kbd> to see the stage as a text file</li>}
      {isScoredStage(stage) && <li>{threeStarRule(stage)}. Stars unlock nothing: they show how well you did</li>}
      {stage.type !== 'text' && <li>{isScoredStage(stage) && `${HEART_STAR_RULE}. `}With no hearts left, you go back to where the game last saved</li>}
      {restartTaught && <li><kbd>:e!</kbd> <kbd>Enter</kbd> start the stage over</li>}
    </ul>
    {sound}
  </section>;
}
